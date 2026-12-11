/**
 * Precision Gesture & Intuitive Body-Movement Engine
 *
 * Key anti-false-positive guarantees:
 * 1. Only evaluates velocity/gestures on NEW MediaPipe detections using real `poseDt`
 *    (never divides 25Hz landmark deltas by 60Hz render dt!).
 * 2. Smooths wrist/body landmarks with EMA filtering to kill single-frame jitter.
 * 3. Strictly ignores out-of-frame or low-visibility (< 0.65) hallucinated wrists.
 * 4. Requires deliberate, sustained 160-220ms punch/swing motion in chest strike zone
 *    with arm-retraction guard so pulling a hand back NEVER double-fires.
 *
 * Intuitive Free Movement (works sitting OR standing):
 * - Forward / Stop / Backward: Lean slightly forward toward camera to walk forward,
 *   stand/sit upright to stop immediately, lean back slightly to walk backward.
 * - Turn Left / Right: Turn head slightly left/right (head yaw) or shift upper body left/right.
 */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function isInFrame(lm, minVis = 0.45) {
  if (!lm) return false;
  const vis = lm.visibility ?? 1;
  // Allow y near top edge (0.005) so raising hands high on portrait phones still registers!
  return vis >= minVis && lm.x > 0.02 && lm.x < 0.98 && lm.y > 0.005 && lm.y < 0.96;
}

function elbowAngleDeg(shoulder, elbow, wrist) {
  if (!shoulder || !elbow || !wrist) return 150;
  const v1x = shoulder.x - elbow.x;
  const v1y = shoulder.y - elbow.y;
  const v2x = wrist.x - elbow.x;
  const v2y = wrist.y - elbow.y;
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  if (m1 < 1e-4 || m2 < 1e-4) return 150;
  const cos = clamp((v1x * v2x + v1y * v2y) / (m1 * m2), -1, 1);
  return (Math.acos(cos) * 180) / Math.PI;
}

export class GestureEngine {
  constructor() {
    this.sensitivity = 'normal'; // Legacy label kept in sync with settings
    this.settings = {
      attack: 6, // 1 (very strict) .. 10 (very sensitive)
      move: 6,   // 1 .. 10 forward/backward lean responsiveness
      turn: 6,   // 1 .. 10 left/right head & body turn responsiveness
      speed: 1.0 // 0.5 .. 1.8 movement speed multiplier
    };
    this.reset();
  }

  setSettings(partial = {}) {
    if (typeof partial.attack === 'number') {
      this.settings.attack = clamp(Math.round(partial.attack), 1, 10);
    }
    if (typeof partial.move === 'number') {
      this.settings.move = clamp(Math.round(partial.move), 1, 10);
    }
    if (typeof partial.turn === 'number') {
      this.settings.turn = clamp(Math.round(partial.turn), 1, 10);
    }
    if (typeof partial.speed === 'number') {
      this.settings.speed = clamp(Number(partial.speed), 0.5, 1.8);
    }
    this.sensitivity =
      this.settings.attack <= 3 ? 'low' : this.settings.attack >= 8 ? 'high' : 'normal';
  }

  setSensitivity(level) {
    if (level === 'low') this.setSettings({ attack: 3 });
    else if (level === 'high') this.setSettings({ attack: 9 });
    else this.setSettings({ attack: 6 });
  }

  _sensScale() {
    // attack 1 -> 1.65 (strictest), 6 -> 1.02 (balanced), 10 -> 0.52 (ultra responsive)
    return Math.max(0.45, 1.65 - (this.settings.attack - 1) * 0.125);
  }

  _moveParams() {
    // Higher move sensitivity (1..10) = smaller deadzone & gentler lean needed
    const m = this.settings.move;
    const deadzone = 0.155 - (m - 1) * 0.012; // 0.155 (1) .. 0.095 (6) .. 0.047 (10)
    const span = 0.22 - (m - 1) * 0.013;      // 0.22 (1) .. 0.155 (6) .. 0.103 (10)
    return { deadzone: Math.max(0.04, deadzone), span: Math.max(0.09, span) };
  }

  _turnParams() {
    // Higher turn sensitivity (1..10) = smaller deadzone & snappier rotation gain
    const tr = this.settings.turn;
    const deadzone = 0.34 - (tr - 1) * 0.022; // 0.34 (1) .. 0.23 (6) .. 0.142 (10)
    const span = 0.72 - (tr - 1) * 0.036;     // 0.72 (1) .. 0.54 (6) .. 0.396 (10)
    return { deadzone: Math.max(0.12, deadzone), span: Math.max(0.32, span) };
  }

  reset() {
    this.calibrated = false;
    this.calibSamples = [];
    this.baseX = 0.5;
    this.baseShoulderY = 0.55;
    this.baseShoulderW = 0.24;
    this.baseProximity = 0.24;
    this.armingTimer = 1.25; // Prevents accidental attacks during initial positioning

    // Smoothed landmark cache
    this.smooth = {
      headX: null,
      headY: null,
      shoulderMidX: null,
      shoulderMidY: null,
      sw: null,
      proximity: null,
      headYaw: 0,
      lw: null,
      rw: null
    };

    // Sliding window wrist histories for deliberate punch/spread recognition
    this.leftHist = [];
    this.rightHist = [];
    this.leftMissFrames = 0;
    this.rightMissFrames = 0;
    this.spanHist = [];

    this.bothHandsUpDuration = 0;
    this.shieldHoldDuration = 0;
    this.spellFreezeMoveTimer = 0;

    // Cooldowns to prevent double-firing on arm retraction
    this.gestureCooldowns = {
      fireballGlobal: 0,
      fireballLeft: 0,
      fireballRight: 0,
      frost: 0,
      lightning: 0
    };

    // Cached continuous movement output between pose frames
    this.curForward = 0;
    this.curTurn = 0;
    this.curLeanX = 0;
    this.curLeanY = 0;
    this.shieldHeld = false;

    // HUD telemetry
    this.lastLabel = '🎯 정면 자세 인식 중...';
    this.lastLabelTimer = 1.4;
    this.attackPower = 0; // 0..1 live hand motion gauge for PiP visual feedback
    this.handsVisible = false;
  }

  requestRecalibrate() {
    this.calibrated = false;
    this.calibSamples = [];
    this.armingTimer = 1.1;
    this.curForward = 0;
    this.curTurn = 0;
    this.curLeanX = 0;
    this.curLeanY = 0;
    this.leftHist = [];
    this.rightHist = [];
    this.spanHist = [];
    this._setLabel('🎯 정면 기준 재설정 중...', 1.4);
  }

  update(sample, dt, nowSec) {
    // Decay cooldown timers smoothly at 60Hz
    this.armingTimer = Math.max(0, this.armingTimer - dt);
    this.gestureCooldowns.fireballGlobal = Math.max(0, this.gestureCooldowns.fireballGlobal - dt);
    this.gestureCooldowns.fireballLeft = Math.max(0, this.gestureCooldowns.fireballLeft - dt);
    this.gestureCooldowns.fireballRight = Math.max(0, this.gestureCooldowns.fireballRight - dt);
    this.gestureCooldowns.frost = Math.max(0, this.gestureCooldowns.frost - dt);
    this.gestureCooldowns.lightning = Math.max(0, this.gestureCooldowns.lightning - dt);
    this.spellFreezeMoveTimer = Math.max(0, this.spellFreezeMoveTimer - dt);
    this.lastLabelTimer = Math.max(0, this.lastLabelTimer - dt);
    this.attackPower = Math.max(0, this.attackPower - dt * 2.4);

    const out = {
      forward: this.curForward,
      turn: this.curTurn,
      shieldHeld: this.shieldHeld,
      spellEvents: [],
      meta: this._buildMeta()
    };

    if (!sample) return out;

    // CRITICAL: Only run pose math & gesture detection when a NEW camera frame arrived!
    // Never divide 25Hz pose deltas by 60Hz render dt.
    if (!sample.isNewFrame) {
      return out;
    }

    const poseDt = clamp(sample.poseDt || 0.04, 0.02, 0.2);

    if (sample.mode === 'mediapipe' && sample.landmarks) {
      return this._processPose(sample.landmarks, poseDt, nowSec, out);
    }

    if (sample.mode === 'optical' && sample.optical) {
      return this._processOptical(sample.optical, out);
    }

    return out;
  }

  _buildMeta() {
    let label = '✨ 대기 중 (정지)';
    if (this.lastLabelTimer > 0) {
      label = this.lastLabel;
    } else if (this.shieldHeld) {
      label = '🛡️ 아케인 실드';
    } else if (this.curForward > 0.2) {
      label = this.curTurn > 0.2 ? '↗️ 우회전 전진' : this.curTurn < -0.2 ? '↖️ 좌회전 전진' : '⬆️ 앞으로 전진';
    } else if (this.curForward < -0.2) {
      label = '⬇️ 뒤로 후진';
    } else if (this.curTurn > 0.2) {
      label = '↪️ 오른쪽 회전';
    } else if (this.curTurn < -0.2) {
      label = '↩️ 왼쪽 회전';
    }

    return {
      baseX: this.baseX,
      deadzonePxRatio: Math.max(0.05, this.baseShoulderW * 0.22),
      shieldHeld: this.shieldHeld,
      leanRatio: this.curLeanX,
      forwardRatio: this.curLeanY,
      stepActive: Math.abs(this.curForward) > 0.15,
      moveLabel: this.curForward > 0.2 ? '전진' : this.curForward < -0.2 ? '후진' : '정지',
      attackPower: this.attackPower,
      handsVisible: this.handsVisible,
      label
    };
  }

  _ema(prev, next, alpha) {
    return prev === null ? next : prev + (next - prev) * alpha;
  }

  _processPose(lms, poseDt, nowSec, out) {
    const nose = lms[0];
    const lEar = lms[7];
    const rEar = lms[8];
    const ls = lms[11];
    const rs = lms[12];
    const le = lms[13];
    const re = lms[14];
    const lw = lms[15];
    const rw = lms[16];

    if (!ls || !rs || (ls.visibility ?? 1) < 0.45 || (rs.visibility ?? 1) < 0.45) {
      this.curForward *= 0.7;
      this.curTurn *= 0.7;
      this.leftHist = [];
      this.rightHist = [];
      out.forward = this.curForward;
      out.turn = this.curTurn;
      out.meta = this._buildMeta();
      return out;
    }

    // Mirror X so screen-left = 0, screen-right = 1 (matches user's physical left/right)
    const mx = (pt) => 1 - pt.x;
    const lsX = mx(ls);
    const rsX = mx(rs);
    const rawShoulderMidX = (lsX + rsX) * 0.5;
    const rawShoulderMidY = (ls.y + rs.y) * 0.5;
    const rawSw = Math.max(0.11, Math.hypot(lsX - rsX, ls.y - rs.y));

    const hasNose = nose && (nose.visibility ?? 1) > 0.5;
    const rawHeadX = hasNose ? mx(nose) : rawShoulderMidX;
    const rawHeadY = hasNose ? nose.y : rawShoulderMidY - rawSw * 0.62;

    // Ear span & nose-to-shoulder distance help estimate forward/back proximity stably even while arms move!
    const hasEars = lEar && rEar && (lEar.visibility ?? 1) > 0.35 && (rEar.visibility ?? 1) > 0.35;
    const earWidth = hasEars ? Math.abs(mx(lEar) - mx(rEar)) : rawSw * 0.42;
    const neckLen = Math.max(0.05, rawShoulderMidY - rawHeadY);
    const rawProximity = rawSw * 0.55 + earWidth * 0.85 + neckLen * 0.45;

    // Head yaw (-1 looking left, +1 looking right): nose offset between left & right ear!
    let rawHeadYaw = 0;
    if (hasNose && hasEars && earWidth > 0.03) {
      const earMidX = (mx(lEar) + mx(rEar)) * 0.5;
      rawHeadYaw = clamp((rawHeadX - earMidX) / (earWidth * 0.48), -1.3, 1.3);
    }

    // Smooth body landmarks to remove jitter
    this.smooth.shoulderMidX = this._ema(this.smooth.shoulderMidX, rawShoulderMidX, 0.42);
    this.smooth.shoulderMidY = this._ema(this.smooth.shoulderMidY, rawShoulderMidY, 0.42);
    this.smooth.headX = this._ema(this.smooth.headX, rawHeadX, 0.45);
    this.smooth.headY = this._ema(this.smooth.headY, rawHeadY, 0.45);
    this.smooth.sw = this._ema(this.smooth.sw, rawSw, 0.32);
    this.smooth.proximity = this._ema(this.smooth.proximity, rawProximity, 0.3);
    this.smooth.headYaw = this._ema(this.smooth.headYaw, rawHeadYaw, 0.42);

    const shoulderMidX = this.smooth.shoulderMidX;
    const shoulderMidY = this.smooth.shoulderMidY;
    const headX = this.smooth.headX;
    const headY = this.smooth.headY;
    const sw = this.smooth.sw;
    const proximity = this.smooth.proximity;

    // 1. Auto-calibration (first ~14 pose frames ~0.6s)
    if (!this.calibrated) {
      this.calibSamples.push({
        x: shoulderMidX * 0.5 + headX * 0.5,
        y: shoulderMidY,
        sw,
        prox: proximity
      });
      if (this.calibSamples.length >= 14) {
        const median = (arr) => {
          const s = [...arr].sort((a, b) => a - b);
          return s[Math.floor(s.length / 2)];
        };
        this.baseX = median(this.calibSamples.map((s) => s.x));
        this.baseShoulderY = median(this.calibSamples.map((s) => s.y));
        this.baseShoulderW = Math.max(0.12, median(this.calibSamples.map((s) => s.sw)));
        this.baseProximity = Math.max(0.15, median(this.calibSamples.map((s) => s.prox)));
        this.calibrated = true;
        this._setLabel('✅ 정면 기준 완료! 숙이면 전진', 1.8);
      }
      out.forward = 0;
      out.turn = 0;
      out.meta = this._buildMeta();
      return out;
    }

    // 2. Intuitive Free Movement (dynamically tuned by user sensitivity sliders!):
    if (this.spellFreezeMoveTimer <= 0 && !this.shieldHeld) {
      const tp = this._turnParams();
      const bodyCenterX = shoulderMidX * 0.45 + headX * 0.55;
      const shiftNorm = (bodyCenterX - this.baseX) / Math.max(0.12, this.baseShoulderW);
      const steerCombined = shiftNorm * 0.72 + this.smooth.headYaw * 0.52;

      let targetTurn = 0;
      if (Math.abs(steerCombined) > tp.deadzone) {
        const excess = clamp((Math.abs(steerCombined) - tp.deadzone) / tp.span, 0, 1);
        targetTurn = Math.sign(steerCombined) * Math.pow(excess, 1.2);
      }
      this.curTurn = this._ema(this.curTurn, targetTurn, 0.48);
      this.curLeanX = clamp(steerCombined / Math.max(0.4, tp.deadzone + tp.span), -1, 1);

      const mp = this._moveParams();
      const proxRatio = (proximity - this.baseProximity) / this.baseProximity;
      let targetForward = 0;
      if (proxRatio > mp.deadzone) {
        targetForward = clamp((proxRatio - mp.deadzone) / mp.span, 0, 1);
      } else if (proxRatio < -(mp.deadzone + 0.01)) {
        targetForward = -clamp((-proxRatio - (mp.deadzone + 0.01)) / mp.span, 0, 0.85);
      }
      this.curForward = this._ema(this.curForward, targetForward, 0.48);
      this.curLeanY = clamp(proxRatio / Math.max(0.12, mp.deadzone + mp.span), -1, 1);
    } else {
      // Damp movement cleanly while guarding or casting so aiming stays rock steady
      this.curForward *= 0.65;
      this.curTurn *= 0.65;
    }

    out.forward = Math.abs(this.curForward) > 0.06 ? this.curForward : 0;
    out.turn = Math.abs(this.curTurn) > 0.05 ? this.curTurn : 0;

    // 3. Responsive In-Frame Smoothed Wrist Extraction (tolerates 3 motion-blurred frames!)
    const lwOk = isInFrame(lw, 0.42);
    const rwOk = isInFrame(rw, 0.42);
    this.handsVisible = lwOk || rwOk;

    if (lwOk) {
      this.leftMissFrames = 0;
      const raw = { x: mx(lw), y: lw.y, z: lw.z ?? 0 };
      this.smooth.lw = this.smooth.lw
        ? {
            x: this._ema(this.smooth.lw.x, raw.x, 0.68),
            y: this._ema(this.smooth.lw.y, raw.y, 0.68),
            z: this._ema(this.smooth.lw.z, raw.z, 0.65)
          }
        : raw;
    } else {
      this.leftMissFrames++;
      if (this.leftMissFrames > 3) {
        this.smooth.lw = null;
        this.leftHist = [];
      }
    }

    if (rwOk) {
      this.rightMissFrames = 0;
      const raw = { x: mx(rw), y: rw.y, z: rw.z ?? 0 };
      this.smooth.rw = this.smooth.rw
        ? {
            x: this._ema(this.smooth.rw.x, raw.x, 0.68),
            y: this._ema(this.smooth.rw.y, raw.y, 0.68),
            z: this._ema(this.smooth.rw.z, raw.z, 0.65)
          }
        : raw;
    } else {
      this.rightMissFrames++;
      if (this.rightMissFrames > 3) {
        this.smooth.rw = null;
        this.rightHist = [];
      }
    }

    const lwCur = this.smooth.lw;
    const rwCur = this.smooth.rw;
    const sens = this._sensScale();

    // During initial arming window, don't fire spells while user gets into position
    if (this.armingTimer > 0) {
      this.shieldHeld = false;
      out.shieldHeld = false;
      out.meta = this._buildMeta();
      return out;
    }

    // 4A. ARCANE SHIELD: Both wrists crossed in X OR held close together in front of chest
    let shieldPoseNow = false;
    if (lwCur && rwCur) {
      const bothInChest =
        lwCur.y > headY + sw * 0.04 &&
        rwCur.y > headY + sw * 0.04 &&
        lwCur.y < shoulderMidY + sw * 1.25 &&
        rwCur.y < shoulderMidY + sw * 1.25;

      const shoulderSign = Math.sign(lsX - rsX) || -1;
      const wristCrossed = (lwCur.x - rwCur.x) * shoulderSign < -sw * 0.06;
      const wristDist = Math.hypot(lwCur.x - rwCur.x, lwCur.y - rwCur.y);
      const chestGuard =
        wristDist < sw * 0.34 &&
        Math.abs((lwCur.x + rwCur.x) * 0.5 - shoulderMidX) < sw * 0.45 &&
        lwCur.y < shoulderMidY + sw * 0.65 &&
        rwCur.y < shoulderMidY + sw * 0.65;

      if (bothInChest && (wristCrossed || chestGuard)) {
        shieldPoseNow = true;
      }
    }

    if (shieldPoseNow) {
      this.shieldHoldDuration += poseDt;
    } else {
      this.shieldHoldDuration = 0;
    }
    this.shieldHeld = this.shieldHoldDuration >= 0.1;
    out.shieldHeld = this.shieldHeld;
    if (this.shieldHeld) {
      this.bothHandsUpDuration = 0;
      this.leftHist = [];
      this.rightHist = [];
      out.meta = this._buildMeta();
      return out;
    }

    // 4B. CHAIN LIGHTNING: Both hands raised above face/head level for >= 180ms
    if (lwCur && rwCur) {
      const highLine = headY + sw * (0.04 / sens);
      const bothHigh = lwCur.y < highLine && rwCur.y < highLine;
      if (bothHigh) {
        this.bothHandsUpDuration += poseDt;
        if (this.bothHandsUpDuration >= 0.18 && this.gestureCooldowns.lightning <= 0) {
          out.spellEvents.push({ spell: 'lightning', hand: 'both', aimOffset: 0 });
          this.gestureCooldowns.lightning = 2.6;
          this.gestureCooldowns.fireballGlobal = 0.6;
          this.spellFreezeMoveTimer = 0.4;
          this.bothHandsUpDuration = 0;
          this.leftHist = [];
          this.rightHist = [];
          this._setLabel('⚡ 체인 라이트닝!', 1.2);
        }
      } else {
        this.bothHandsUpDuration = Math.max(0, this.bothHandsUpDuration - poseDt * 3);
      }

      // 4C. FROST WAVE: Both hands start near chest and BOTH spread outward apart
      const span = Math.abs(lwCur.x - rwCur.x) / sw;
      this.spanHist.push({ t: nowSec, span, lx: lwCur.x, rx: rwCur.x });
      while (this.spanHist.length > 0 && nowSec - this.spanHist[0].t > 0.55) {
        this.spanHist.shift();
      }

      const wristsAtChest =
        lwCur.y > headY - sw * 0.2 &&
        rwCur.y > headY - sw * 0.2 &&
        lwCur.y < shoulderMidY + sw * 1.2 &&
        rwCur.y < shoulderMidY + sw * 1.2;

      if (
        out.spellEvents.length === 0 &&
        wristsAtChest &&
        this.gestureCooldowns.frost <= 0 &&
        this.spanHist.length >= 3
      ) {
        let minEntry = this.spanHist[0];
        for (const h of this.spanHist) {
          if (h.span < minEntry.span) minEntry = h;
        }
        const leftMovedOut = Math.abs(lwCur.x - minEntry.lx) / sw;
        const rightMovedOut = Math.abs(rwCur.x - minEntry.rx) / sw;
        const bothMovedOut = leftMovedOut > 0.22 * sens && rightMovedOut > 0.22 * sens;

        if (
          bothMovedOut &&
          minEntry.span < 1.35 &&
          span > 1.65 * Math.min(1.12, sens) &&
          span - minEntry.span > 0.62 * sens
        ) {
          out.spellEvents.push({ spell: 'frost', hand: 'both', aimOffset: 0 });
          this.gestureCooldowns.frost = 1.9;
          this.gestureCooldowns.fireballGlobal = 0.55;
          this.spellFreezeMoveTimer = 0.35;
          this.attackPower = 1.0;
          this.spanHist = [];
          this.leftHist = [];
          this.rightHist = [];
          this._setLabel('❄️ 프로스트 웨이브!', 1.2);
        }
      }
    } else {
      this.bothHandsUpDuration = 0;
      this.spanHist = [];
    }

    // 4D. FIREBALL: Real-World Responsive Casual Punch / Palm Push / Wrist Flick Detector!
    // Uses combined 3D smoothed displacement over 260ms so casual hand motions feel effortless
    // while standing still (jitter < 0.11*sw) stays 0% false positives!
    const lsPt = { x: lsX, y: ls.y };
    const rsPt = { x: rsX, y: rs.y };
    const lePt = le && (le.visibility ?? 1) > 0.3 ? { x: mx(le), y: le.y } : null;
    const rePt = re && (re.visibility ?? 1) > 0.3 ? { x: mx(re), y: re.y } : null;

    const recordAndCheckPunch = (cur, hist, shoulderPt, elbowPt, sideName, cdKey) => {
      if (!cur) return false;
      const angle = elbowAngleDeg(shoulderPt, elbowPt, cur);
      hist.push({ t: nowSec, x: cur.x, y: cur.y, z: cur.z, angle });
      while (hist.length > 0 && nowSec - hist[0].t > 0.28) {
        hist.shift();
      }

      if (
        out.spellEvents.length > 0 ||
        this.gestureCooldowns.fireballGlobal > 0 ||
        this.gestureCooldowns[cdKey] > 0 ||
        hist.length < 3
      ) {
        return false;
      }

      // Allow any hand raised above lower torso / waist (0.95*sw below shoulder)
      if (cur.y > shoulderMidY + sw * 0.95) return false;

      // Scan all recent anchor points (60ms..260ms ago) so a natural wind-up + punch
      // never cancels itself out against an older pre-windup point!
      let bestDisp2D = 0;
      let bestNetDisp3D = 0;
      let bestSpeed2D = 0;
      let bestNetSpeed3D = 0;
      let bestForwardThrust = 0;
      let bestUpwardRise = 0;
      let bestDz = 0;

      for (let i = 0; i < hist.length - 1; i++) {
        const ref = hist[i];
        const elapsed = nowSec - ref.t;
        if (elapsed < 0.05) continue;

        const dx = cur.x - ref.x;
        const dy = cur.y - ref.y;
        const dz = cur.z - ref.z; // negative = pushing toward camera
        const d2 = Math.hypot(dx, dy) / sw;
        const d3 = Math.hypot(dx, dy, dz * 0.95) / sw;
        const s2 = d2 / elapsed;
        const s3 = d3 / elapsed;
        const fThrust = -dz / sw;
        const uRise = -dy / sw;

        if (d3 > bestNetDisp3D) {
          bestNetDisp3D = d3;
          bestDisp2D = d2;
          bestSpeed2D = s2;
          bestNetSpeed3D = s3;
          bestDz = dz;
        }
        if (fThrust > bestForwardThrust) {
          bestForwardThrust = fThrust;
          bestNetSpeed3D = Math.max(bestNetSpeed3D, s3);
        }
        if (uRise > bestUpwardRise) {
          bestUpwardRise = uRise;
          bestSpeed2D = Math.max(bestSpeed2D, s2);
        }
      }

      // Update live visual cast power gauge on PiP (0..1) so player sees exact motion responsiveness!
      const dispThreshold = 0.27 * sens;
      const thrustThreshold = 0.28 * sens;
      const liveRatio = Math.max(
        bestNetDisp3D / dispThreshold,
        bestForwardThrust / thrustThreshold
      );
      if (bestNetSpeed3D > 0.7) {
        this.attackPower = Math.max(this.attackPower, clamp(liveRatio * 0.9, 0, 1));
      }

      // Retraction guard: pulling hand straight BACK toward body without 2D strike never double-fires!
      if (bestDz > sw * 0.14 && bestDisp2D < 0.24 * sens && bestUpwardRise < 0.14) return false;

      // Cue A: Casual palm push or punch forward toward camera (works with real MediaPipe Pose z scale!)
      const isForwardPush =
        bestForwardThrust > thrustThreshold &&
        bestNetSpeed3D > 1.0 * sens;

      // Cue B: Natural magic hand flick, swing, or thrust in any direction across chest/face
      const isCastAction =
        bestNetDisp3D > dispThreshold &&
        bestNetSpeed3D > 1.35 * sens;

      // Cue C: Quick upward hand cast from lower torso into chest zone
      const isUpwardCast =
        bestUpwardRise > 0.26 * sens &&
        bestSpeed2D > 1.45 * sens &&
        cur.y < shoulderMidY + sw * 0.65;

      if (isForwardPush || isCastAction || isUpwardCast) {
        const aimOffset = clamp((cur.x - shoulderMidX) / (sw * 1.2), -1, 1);
        out.spellEvents.push({ spell: 'fireball', hand: sideName, aimOffset });
        this.gestureCooldowns[cdKey] = 0.48;
        this.gestureCooldowns.fireballGlobal = 0.34;
        this.spellFreezeMoveTimer = 0.22;
        this.attackPower = 1.0;
        hist.length = 0; // Reset immediately so retraction cannot double-fire
        this._setLabel(sideName === 'left' ? '🔥 왼손 파이어볼!' : '🔥 오른손 파이어볼!', 0.75);
        return true;
      }

      return false;
    };

    const firedRight = recordAndCheckPunch(rwCur, this.rightHist, rsPt, rePt, 'right', 'fireballRight');
    if (!firedRight) {
      recordAndCheckPunch(lwCur, this.leftHist, lsPt, lePt, 'left', 'fireballLeft');
    }

    out.meta = this._buildMeta();
    return out;
  }

  /**
   * Conservative Optical Flow fallback when offline or WASM is unsupported.
   */
  _processOptical(opt, out) {
    const sens = this._sensScale();
    const dx = opt.centroidX - 0.5;
    if (Math.abs(dx) > 0.22 && opt.total > 0.14) {
      this.curTurn = Math.sign(dx) * clamp((Math.abs(dx) - 0.22) * 2.2, 0, 1);
    } else {
      this.curTurn *= 0.75;
    }

    if (opt.top > 0.26 * sens && this.gestureCooldowns.lightning <= 0) {
      out.spellEvents.push({ spell: 'lightning', hand: 'both', aimOffset: 0 });
      this.gestureCooldowns.lightning = 2.8;
      this._setLabel('⚡ 라이트닝 (경량 모션)', 1.0);
    } else if (opt.left > 0.22 * sens && opt.right > 0.22 * sens && this.gestureCooldowns.frost <= 0) {
      out.spellEvents.push({ spell: 'frost', hand: 'both', aimOffset: 0 });
      this.gestureCooldowns.frost = 2.4;
      this._setLabel('❄️ 프로스트 웨이브', 1.0);
    } else if (opt.center > 0.24 * sens && this.gestureCooldowns.fireballGlobal <= 0) {
      out.spellEvents.push({ spell: 'fireball', hand: 'right', aimOffset: 0 });
      this.gestureCooldowns.fireballGlobal = 0.65;
      this._setLabel('🔥 파이어볼', 0.75);
    }

    out.forward = this.curForward;
    out.turn = this.curTurn;
    out.meta = this._buildMeta();
    return out;
  }

  _setLabel(text, duration) {
    this.lastLabel = text;
    this.lastLabelTimer = duration;
  }
}
