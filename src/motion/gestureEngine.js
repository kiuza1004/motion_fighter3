/**
 * Translates real-time Pose landmarks (or Optical Flow fallback) into:
 * 1. Natural body movement:
 *    - Step-in-place rhythmic bounce -> Smooth forward locomotion
 *    - Upper-body / head lean left/right -> Progressive steering with center deadzone
 * 2. Expressive magic gestures:
 *    - Cross arms in X -> Arcane Shield (hold)
 *    - Raise both hands overhead -> Chain Lightning
 *    - Spread both arms wide outward -> Frost Wave
 *    - Single-hand sharp punch / cast thrust -> Fireball
 */

export class GestureEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.calibrated = false;
    this.calibSamples = [];
    this.baseX = 0.5;
    this.baseShoulderY = 0.55;
    this.baseShoulderW = 0.24;

    // Rolling vertical baseline for step-in-place cadence detection
    this.rollingY = null;
    this.rollingTilt = 0;
    this.stepPhaseState = 0; // -1 | 0 | 1
    this.stepMomentum = 0;
    this.stepCooldown = 0;
    this.lastStepAt = 0;

    // Gesture state trackers
    this.prevTime = 0;
    this.prevLeftWrist = null;
    this.prevRightWrist = null;
    this.spanHistory = [];
    this.bothHandsUpDuration = 0;
    this.spellSuppressStepTimer = 0;

    // Cooldowns to prevent accidental double-triggers
    this.gestureCooldowns = {
      fireballLeft: 0,
      fireballRight: 0,
      frost: 0,
      lightning: 0
    };

    // Telemetry exposed to HUD
    this.lastLabel = '자세 대기 중';
    this.lastLabelTimer = 0;
    this.leanRatio = 0;
    this.forwardSpeed = 0;
    this.shieldHeld = false;
  }

  requestRecalibrate() {
    this.calibrated = false;
    this.calibSamples = [];
    this.rollingY = null;
    this.lastLabel = '🎯 중심 자세 보정 중...';
    this.lastLabelTimer = 1.4;
  }

  update(sample, dt, nowSec) {
    const out = {
      forward: 0,
      turn: 0,
      shieldHeld: false,
      spellEvents: [],
      meta: {
        baseX: this.baseX,
        deadzonePxRatio: Math.max(0.05, this.baseShoulderW * 0.22),
        shieldHeld: false,
        leanRatio: 0,
        stepActive: false,
        label: this.lastLabelTimer > 0 ? this.lastLabel : '대기 중'
      }
    };

    // Decay gesture timers
    this.gestureCooldowns.fireballLeft = Math.max(0, this.gestureCooldowns.fireballLeft - dt);
    this.gestureCooldowns.fireballRight = Math.max(0, this.gestureCooldowns.fireballRight - dt);
    this.gestureCooldowns.frost = Math.max(0, this.gestureCooldowns.frost - dt);
    this.gestureCooldowns.lightning = Math.max(0, this.gestureCooldowns.lightning - dt);
    this.spellSuppressStepTimer = Math.max(0, this.spellSuppressStepTimer - dt);
    this.stepCooldown = Math.max(0, this.stepCooldown - dt);
    this.lastLabelTimer = Math.max(0, this.lastLabelTimer - dt);
    this.stepMomentum = Math.max(0, this.stepMomentum - dt * 1.15);

    if (!sample) return out;

    if (sample.mode === 'mediapipe' && sample.landmarks) {
      return this._processPose(sample.landmarks, dt, nowSec, out);
    }

    if (sample.mode === 'optical' && sample.optical) {
      return this._processOptical(sample.optical, dt, out);
    }

    return out;
  }

  _processPose(lms, dt, nowSec, out) {
    const nose = lms[0];
    const ls = lms[11]; // person's left shoulder
    const rs = lms[12]; // person's right shoulder
    const le = lms[13];
    const re = lms[14];
    const lw = lms[15]; // person's left wrist
    const rw = lms[16]; // person's right wrist

    if (!ls || !rs || (ls.visibility ?? 1) < 0.35 || (rs.visibility ?? 1) < 0.35) {
      this.prevLeftWrist = null;
      this.prevRightWrist = null;
      return out;
    }

    // Mirror X coordinates so screen-left = 0 and screen-right = 1 (matches user's perspective)
    const mx = (pt) => 1 - pt.x;
    const lsX = mx(ls);
    const rsX = mx(rs);
    const shoulderMidX = (lsX + rsX) * 0.5;
    const shoulderMidY = (ls.y + rs.y) * 0.5;
    const sw = Math.max(0.11, Math.hypot(lsX - rsX, ls.y - rs.y));
    const headX = nose && (nose.visibility ?? 1) > 0.35 ? mx(nose) : shoulderMidX;
    const headY = nose && (nose.visibility ?? 1) > 0.35 ? nose.y : shoulderMidY - sw * 0.65;

    // 1. Auto-calibration for first ~18 samples
    if (!this.calibrated) {
      this.calibSamples.push({ x: (shoulderMidX + headX) * 0.5, y: shoulderMidY, sw });
      if (this.calibSamples.length >= 16) {
        const sortedX = this.calibSamples.map((s) => s.x).sort((a, b) => a - b);
        const sortedY = this.calibSamples.map((s) => s.y).sort((a, b) => a - b);
        const sortedW = this.calibSamples.map((s) => s.sw).sort((a, b) => a - b);
        const mid = Math.floor(sortedX.length / 2);
        this.baseX = sortedX[mid];
        this.baseShoulderY = sortedY[mid];
        this.baseShoulderW = Math.max(0.12, sortedW[mid]);
        this.rollingY = this.baseShoulderY;
        this.calibrated = true;
        this._setLabel('✅ 중심 자세 보정 완료!', 1.6);
      }
    }

    // 2. Torso / Head Lean Steering (Smooth deadzone + progressive turn curve)
    const bodyCenterX = shoulderMidX * 0.6 + headX * 0.4;
    const leanNorm = (bodyCenterX - this.baseX) / Math.max(0.12, this.baseShoulderW);
    const deadzone = 0.22;
    let turn = 0;
    if (Math.abs(leanNorm) > deadzone) {
      const excess = Math.min(1, (Math.abs(leanNorm) - deadzone) / 0.55);
      turn = Math.sign(leanNorm) * Math.pow(excess, 1.35);
    }
    this.leanRatio = Math.max(-1, Math.min(1, leanNorm / 0.7));
    out.turn = turn;

    // 3. Natural Step-in-Place Forward Walking Detector
    // Combines vertical shoulder/nose bounce AND alternating shoulder sway (works standing or seated!)
    const trackY = (shoulderMidY + headY) * 0.5;
    if (this.rollingY === null) this.rollingY = trackY;
    this.rollingY += (trackY - this.rollingY) * Math.min(1, dt * 3.0);

    const verticalDelta = (this.rollingY - trackY) / sw;
    const shoulderTilt = (ls.y - rs.y) / sw;
    const tiltDelta = shoulderTilt - this.rollingTilt;
    this.rollingTilt += tiltDelta * Math.min(1, dt * 4.5);

    if (this.spellSuppressStepTimer <= 0 && !this.shieldHeld) {
      // Detect upward bounce peak OR alternating marching shoulder cadence
      const bounceThreshold = 0.048;
      const swayThreshold = 0.065;
      const stepped =
        (verticalDelta > bounceThreshold && this.stepPhaseState <= 0) ||
        (Math.abs(tiltDelta) > swayThreshold && this.stepCooldown <= 0);

      if (stepped && this.stepCooldown <= 0) {
        this.stepPhaseState = 1;
        this.stepCooldown = 0.24;
        this.stepMomentum = 1.0;
        this.lastStepAt = nowSec;
      } else if (verticalDelta < -bounceThreshold * 0.45) {
        this.stepPhaseState = -1;
      }
    }

    // Smooth forward velocity driven by marching cadence
    const smoothForward = this.stepMomentum > 0.14 ? Math.min(1, this.stepMomentum * 1.15) : 0;
    this.forwardSpeed = smoothForward;
    out.forward = smoothForward;

    // 4. Magic Spell Recognition (using wrist landmarks)
    const lwVis = lw && (lw.visibility ?? 1) > 0.35;
    const rwVis = rw && (rw.visibility ?? 1) > 0.35;

    const lwCur = lwVis ? { x: mx(lw), y: lw.y, z: lw.z ?? 0 } : null;
    const rwCur = rwVis ? { x: mx(rw), y: rw.y, z: rw.z ?? 0 } : null;

    // 4A. ARCANE SHIELD: Both arms crossed in X in front of chest
    let shieldDetected = false;
    if (lwCur && rwCur) {
      const bothInTorso =
        lwCur.y > headY + sw * 0.05 &&
        rwCur.y > headY + sw * 0.05 &&
        lwCur.y < shoulderMidY + sw * 1.35 &&
        rwCur.y < shoulderMidY + sw * 1.35;

      // Mirror-invariant cross check: wrists are crossed when (lw.x - rw.x) flips sign relative to (ls.x - rs.x),
      // OR when both wrists guard tightly together at chest center while elbows stay wide.
      const shoulderSign = Math.sign(lsX - rsX) || -1;
      const wristCrossed = (lwCur.x - rwCur.x) * shoulderSign < -sw * 0.08;
      const wristDist = Math.hypot(lwCur.x - rwCur.x, lwCur.y - rwCur.y);
      const elbowsWide =
        le && re ? Math.abs(mx(le) - mx(re)) > sw * 0.85 : true;
      const chestGuard = wristDist < sw * 0.36 && elbowsWide && Math.abs((lwCur.x + rwCur.x) * 0.5 - shoulderMidX) < sw * 0.45;

      if (bothInTorso && (wristCrossed || chestGuard)) {
        shieldDetected = true;
      }
    }

    this.shieldHeld = shieldDetected;
    out.shieldHeld = shieldDetected;
    if (shieldDetected) {
      this._setLabel('🛡️ 아케인 실드 방어 중', 0.35);
      this.spellSuppressStepTimer = 0.25;
      this.bothHandsUpDuration = 0;
    }

    // 4B. CHAIN LIGHTNING: Both hands raised high above head
    if (!shieldDetected && lwCur && rwCur) {
      const bothHigh = lwCur.y < headY - sw * 0.08 && rwCur.y < headY - sw * 0.08;
      if (bothHigh) {
        this.bothHandsUpDuration += dt;
        if (this.bothHandsUpDuration >= 0.14 && this.gestureCooldowns.lightning <= 0) {
          out.spellEvents.push({ spell: 'lightning', hand: 'both', aimOffset: 0 });
          this.gestureCooldowns.lightning = 2.4;
          this.spellSuppressStepTimer = 0.45;
          this.bothHandsUpDuration = 0;
          this._setLabel('⚡ 체인 라이트닝 시전!', 1.2);
        }
      } else {
        this.bothHandsUpDuration = Math.max(0, this.bothHandsUpDuration - dt * 2.5);
      }

      // 4C. FROST WAVE: Rapidly spread both arms wide apart at chest/shoulder height
      const span = Math.abs(lwCur.x - rwCur.x) / sw;
      this.spanHistory.push({ t: nowSec, span });
      while (this.spanHistory.length > 0 && nowSec - this.spanHistory[0].t > 0.42) {
        this.spanHistory.shift();
      }

      const wristsAtChest =
        lwCur.y > headY - sw * 0.1 &&
        rwCur.y > headY - sw * 0.1 &&
        lwCur.y < shoulderMidY + sw * 1.15 &&
        rwCur.y < shoulderMidY + sw * 1.15;

      if (wristsAtChest && this.gestureCooldowns.frost <= 0 && this.spanHistory.length >= 3) {
        const minSpan = Math.min(...this.spanHistory.map((h) => h.span));
        if (minSpan < 1.1 && span > 1.95 && span - minSpan > 0.95) {
          out.spellEvents.push({ spell: 'frost', hand: 'both', aimOffset: 0 });
          this.gestureCooldowns.frost = 1.9;
          this.gestureCooldowns.fireballLeft = 0.55;
          this.gestureCooldowns.fireballRight = 0.55;
          this.spellSuppressStepTimer = 0.4;
          this.spanHistory = [];
          this._setLabel('❄️ 프로스트 웨이브!', 1.2);
        }
      }
    } else {
      this.bothHandsUpDuration = 0;
    }

    // 4D. FIREBALL: Crisp single-hand punch / forward thrust or strike flick
    if (!shieldDetected && out.spellEvents.length === 0 && dt > 0.004) {
      const checkPunch = (cur, prev, elbow, sideName, cdKey) => {
        if (!cur || !prev || this.gestureCooldowns[cdKey] > 0) return false;

        // Hand must be raised at least to lower-chest strike height
        if (cur.y > shoulderMidY + sw * 0.72) return false;

        const vx = (cur.x - prev.x) / dt;
        const vy = (cur.y - prev.y) / dt;
        const vz = (cur.z - prev.z) / dt; // negative z = punching toward camera!
        const speed2D = Math.hypot(vx, vy) / sw;
        const forwardThrust = -vz / sw;

        // Arm extension cue (wrist moves away from elbow or shoots forward in Z)
        const armSpan = elbow ? Math.hypot(cur.x - mx(elbow), cur.y - elbow.y) / sw : 0.6;
        const isPunchImpulse =
          (forwardThrust > 2.2 && speed2D > 1.1) ||
          (speed2D > 3.6 && armSpan > 0.42);

        if (isPunchImpulse) {
          const aimOffset = Math.max(-1, Math.min(1, (cur.x - shoulderMidX) / (sw * 1.2)));
          out.spellEvents.push({ spell: 'fireball', hand: sideName, aimOffset });
          this.gestureCooldowns[cdKey] = 0.44;
          this.spellSuppressStepTimer = 0.28;
          this._setLabel('🔥 파이어볼 발사!', 0.75);
          return true;
        }
        return false;
      };

      const firedRight = checkPunch(rwCur, this.prevRightWrist, re, 'right', 'fireballRight');
      if (!firedRight) {
        checkPunch(lwCur, this.prevLeftWrist, le, 'left', 'fireballLeft');
      }
    }

    this.prevLeftWrist = lwCur;
    this.prevRightWrist = rwCur;

    out.meta = {
      baseX: this.baseX,
      deadzonePxRatio: Math.max(0.05, this.baseShoulderW * deadzone),
      shieldHeld: this.shieldHeld,
      leanRatio: this.leanRatio,
      stepActive: smoothForward > 0.2,
      label:
        this.lastLabelTimer > 0
          ? this.lastLabel
          : smoothForward > 0.2
          ? '🚶 제자리 걸음 전진 중'
          : Math.abs(turn) > 0.15
          ? turn > 0
            ? '↪️ 오른쪽 회전'
            : '↩️ 왼쪽 회전'
          : '✨ 마법 준비 완료'
    };

    return out;
  }

  /**
   * Zero-dependency Optical Flow fallback when offline or WASM is unsupported.
   */
  _processOptical(opt, dt, out) {
    // Steer gently based on motion centroid bias
    const dx = opt.centroidX - 0.5;
    if (Math.abs(dx) > 0.16 && opt.total > 0.08) {
      out.turn = Math.sign(dx) * Math.min(1, (Math.abs(dx) - 0.16) * 2.5);
    }

    // Top burst -> Lightning
    if (opt.top > 0.14 && this.gestureCooldowns.lightning <= 0) {
      out.spellEvents.push({ spell: 'lightning', hand: 'both', aimOffset: 0 });
      this.gestureCooldowns.lightning = 2.6;
      this._setLabel('⚡ 라이트닝 (모션 에너지)', 1.0);
    } else if (opt.left > 0.12 && opt.right > 0.12 && this.gestureCooldowns.frost <= 0) {
      out.spellEvents.push({ spell: 'frost', hand: 'both', aimOffset: 0 });
      this.gestureCooldowns.frost = 2.2;
      this._setLabel('❄️ 프로스트 웨이브', 1.0);
    } else if (opt.center > 0.11 && this.gestureCooldowns.fireballRight <= 0) {
      out.spellEvents.push({ spell: 'fireball', hand: 'right', aimOffset: 0 });
      this.gestureCooldowns.fireballRight = 0.55;
      this._setLabel('🔥 파이어볼', 0.7);
    } else if (opt.total > 0.06 && opt.total < 0.16) {
      this.stepMomentum = Math.min(1, this.stepMomentum + dt * 2.0);
      out.forward = this.stepMomentum > 0.25 ? 0.85 : 0;
    }

    out.meta = {
      baseX: 0.5,
      deadzonePxRatio: 0.12,
      shieldHeld: false,
      leanRatio: Math.max(-1, Math.min(1, dx * 2)),
      stepActive: out.forward > 0.2,
      label: this.lastLabelTimer > 0 ? this.lastLabel : '📷 경량 모션 감지 중'
    };
    return out;
  }

  _setLabel(text, duration) {
    this.lastLabel = text;
    this.lastLabelTimer = duration;
  }
}
