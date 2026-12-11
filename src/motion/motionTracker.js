/**
 * Front-camera motion tracker using MediaPipe Tasks Vision 0.10.14 (PoseLandmarker Lite)
 * for broad backward compatibility (includes SIMD & non-SIMD WASM builds).
 * Falls back gracefully to a lightweight pure-JS Optical Flow motion detector if offline/unsupported.
 */

const MEDIAPIPE_BUNDLE_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
const MEDIAPIPE_WASM_DIR =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

// Upper-body landmark connections for crisp neon skeleton overlay
const UPPER_BODY_EDGES = [
  [11, 12], // shoulders
  [11, 13], [13, 15], // left arm
  [12, 14], [14, 16], // right arm
  [11, 23], [12, 24], // torso
  [15, 19], [16, 20]  // hands
];

export class MotionTracker {
  constructor(videoEl, previewCanvas, onStatus = () => {}) {
    this.video = videoEl;
    this.previewCanvas = previewCanvas;
    this.previewCtx = previewCanvas.getContext('2d');
    this.onStatus = onStatus;

    this.mode = 'idle'; // 'idle' | 'mediapipe' | 'optical' | 'error'
    this.stream = null;
    this.poseLandmarker = null;
    this.lastVideoTime = -1;
    this.lastLandmarks = null;
    this.lastOptical = null;
    this.lastSampleTimeMs = 0;
    this.detectIntervalMs = 40; // ~25 Hz pose tracking for smooth mobile thermal budget
    this.lastDetectAt = 0;

    // Offscreen low-res canvas for Optical Flow fallback
    this.flowCanvas = document.createElement('canvas');
    this.flowCanvas.width = 64;
    this.flowCanvas.height = 48;
    this.flowCtx = this.flowCanvas.getContext('2d', { willReadFrequently: true });
    this.prevFrameLuma = null;
  }

  async init() {
    this.onStatus('카메라 권한 요청 중...');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.mode = 'error';
      this.onStatus('카메라 미지원 브라우저 (터치/키보드 모드 활성화)');
      return { ok: false, mode: 'error' };
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 320, max: 640 },
          height: { ideal: 240, max: 480 },
          frameRate: { ideal: 30, max: 30 }
        },
        audio: false
      });

      this.video.srcObject = this.stream;
      this.video.setAttribute('playsinline', 'true');
      this.video.muted = true;
      await this.video.play();
    } catch (err) {
      this.mode = 'error';
      this.onStatus('카메라 접근 거부됨 (터치/키보드 모드로 플레이 가능)');
      return { ok: false, mode: 'error', error: err };
    }

    // Reuse already-loaded PoseLandmarker if returning from Main Lobby (instant restart!)
    if (this.poseLandmarker) {
      this.mode = 'mediapipe';
      this.onStatus('AI 포즈 트래킹 활성화');
      return { ok: true, mode: 'mediapipe' };
    }

    this.onStatus('AI 모션 엔진 로딩 중...');

    // Load MediaPipe PoseLandmarker Lite on CPU(WASM) so Three.js WebGL owns the GPU cleanly
    // with zero WebGL context contention or mobile Safari crashes.
    try {
      const visionModule = await import(MEDIAPIPE_BUNDLE_URL);
      const { FilesetResolver, PoseLandmarker } = visionModule;
      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_DIR);

      const created = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: POSE_MODEL_URL,
          delegate: 'CPU'
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
        minTrackingConfidence: 0.45
      });

      this.poseLandmarker = created;
      this.mode = 'mediapipe';
      this.onStatus('AI 포즈 트래킹 활성화 (CPU 전용 · 3D GPU 분리)');
      return { ok: true, mode: 'mediapipe' };
    } catch {
      // Fallback to zero-dependency Optical Flow if offline or WASM unsupported
      this.mode = 'optical';
      this.onStatus('경량 모션 센서 모드 활성화 (오프라인 호환)');
      return { ok: true, mode: 'optical' };
    }
  }

  /**
   * Captures latest pose/motion frame and updates PiP preview canvas.
   */
  sample(nowMs, gestureMeta = null) {
    if (this.mode !== 'mediapipe' && this.mode !== 'optical') {
      return null;
    }
    if (!this.video || this.video.readyState < 2) {
      return null;
    }

    let isNewFrame = false;
    let poseDt = 0;

    if (nowMs - this.lastDetectAt >= this.detectIntervalMs && this.video.currentTime !== this.lastVideoTime) {
      poseDt = this.lastSampleTimeMs > 0 ? Math.min(0.2, Math.max(0.02, (nowMs - this.lastSampleTimeMs) / 1000)) : 0.04;
      this.lastSampleTimeMs = nowMs;
      this.lastDetectAt = nowMs;
      this.lastVideoTime = this.video.currentTime;
      isNewFrame = true;

      if (this.mode === 'mediapipe' && this.poseLandmarker) {
        try {
          const result = this.poseLandmarker.detectForVideo(this.video, nowMs);
          this.lastLandmarks =
            result && result.landmarks && result.landmarks.length > 0
              ? result.landmarks[0]
              : null;
        } catch {
          // Keep previous frame gracefully on transient decode hiccup
        }
      } else if (this.mode === 'optical') {
        this.lastOptical = this._computeOpticalMotion();
      }
    }

    this._renderPreview(gestureMeta);

    return {
      mode: this.mode,
      isNewFrame,
      poseDt,
      landmarks: this.lastLandmarks,
      optical: this.lastOptical
    };
  }

  _computeOpticalMotion() {
    const w = this.flowCanvas.width;
    const h = this.flowCanvas.height;
    const ctx = this.flowCtx;

    // Draw mirrored frame
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(this.video, -w, 0, w, h);
    ctx.restore();

    const frame = ctx.getImageData(0, 0, w, h).data;
    const luma = new Uint8Array(w * h);

    let topEnergy = 0;
    let leftEnergy = 0;
    let centerEnergy = 0;
    let rightEnergy = 0;
    let weightedX = 0;
    let totalMotion = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const p = idx * 4;
        const lum = (frame[p] * 3 + frame[p + 1] * 6 + frame[p + 2]) / 10;
        luma[idx] = lum;

        if (this.prevFrameLuma) {
          const diff = Math.abs(lum - this.prevFrameLuma[idx]);
          if (diff > 22) {
            totalMotion += diff;
            weightedX += (x / w) * diff;
            if (y < h * 0.34) topEnergy += diff;
            if (x < w * 0.33) leftEnergy += diff;
            else if (x > w * 0.67) rightEnergy += diff;
            else centerEnergy += diff;
          }
        }
      }
    }

    this.prevFrameLuma = luma;
    const norm = w * h * 8;
    return {
      top: topEnergy / norm,
      left: leftEnergy / norm,
      center: centerEnergy / norm,
      right: rightEnergy / norm,
      total: totalMotion / norm,
      centroidX: totalMotion > 400 ? weightedX / totalMotion : 0.5
    };
  }

  _renderPreview(gestureMeta) {
    const canvas = this.previewCanvas;
    if (!canvas || canvas.offsetParent === null) return;

    const ctx = this.previewCtx;
    const w = canvas.width;
    const h = canvas.height;

    ctx.save();
    // Mirror webcam preview so it behaves naturally like a mirror
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(this.video, 0, 0, w, h);
    ctx.restore();

    // Subtle dark tint for HUD legibility
    ctx.fillStyle = 'rgba(10, 8, 24, 0.25)';
    ctx.fillRect(0, 0, w, h);

    // Steering deadzone guide lines when in free motion mode
    if (gestureMeta && gestureMeta.baseX != null) {
      const cx = gestureMeta.baseX * w;
      const dz = (gestureMeta.deadzonePxRatio || 0.08) * w;
      ctx.strokeStyle = 'rgba(56, 242, 255, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cx - dz, 0);
      ctx.lineTo(cx - dz, h);
      ctx.moveTo(cx + dz, 0);
      ctx.lineTo(cx + dz, h);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Draw mirrored neon skeleton
    if (this.mode === 'mediapipe' && this.lastLandmarks) {
      const lms = this.lastLandmarks;
      ctx.strokeStyle = gestureMeta && gestureMeta.shieldHeld ? '#38f2ff' : '#c084fc';
      ctx.lineWidth = 2;

      for (const [a, b] of UPPER_BODY_EDGES) {
        const la = lms[a];
        const lb = lms[b];
        if (!la || !lb) continue;
        if ((la.visibility ?? 1) < 0.3 || (lb.visibility ?? 1) < 0.3) continue;
        ctx.beginPath();
        ctx.moveTo((1 - la.x) * w, la.y * h);
        ctx.lineTo((1 - lb.x) * w, lb.y * h);
        ctx.stroke();
      }

      // Highlight nose + wrists as bright glowing dots
      const keyPoints = [
        { idx: 0, color: '#ffe066', r: 3 },
        { idx: 15, color: '#ff7b29', r: 4.5 },
        { idx: 16, color: '#38f2ff', r: 4.5 }
      ];
      for (const kp of keyPoints) {
        const lm = lms[kp.idx];
        if (!lm || (lm.visibility ?? 1) < 0.3) continue;
        ctx.fillStyle = kp.color;
        ctx.beginPath();
        ctx.arc((1 - lm.x) * w, lm.y * h, kp.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  stop() {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
  }
}
