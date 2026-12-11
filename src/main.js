import { SoundEngine } from './audio/soundEngine.js';
import { DoomRaycaster } from './engine/raycaster.js';
import { Scene3DRenderer } from './engine/scene3d.js';
import { createAssetPack } from './engine/textures.js';
import { GameState } from './game/gameState.js';
import { GestureEngine } from './motion/gestureEngine.js';
import { MotionTracker } from './motion/motionTracker.js';

class MotionFighterApp {
  constructor() {
    this.dom = {
      canvas: document.getElementById('game-canvas'),
      hudCanvas: document.getElementById('hud-canvas'),
      video: document.getElementById('camera-video'),
      pipWrap: document.getElementById('camera-pip'),
      pipCanvas: document.getElementById('pip-canvas'),
      motionStatus: document.getElementById('motion-status-pill'),
      hudTop: document.getElementById('hud-top'),
      spellDock: document.getElementById('spell-dock'),
      steerMeter: document.getElementById('steer-meter'),
      steerNeedle: document.getElementById('steer-needle'),
      stepIndicator: document.getElementById('step-indicator'),
      touchDpad: document.getElementById('touch-dpad'),

      hpFill: document.getElementById('hp-fill'),
      hpVal: document.getElementById('hp-val'),
      mpFill: document.getElementById('mp-fill'),
      mpVal: document.getElementById('mp-val'),
      zoneLabel: document.getElementById('zone-label'),
      scoreLabel: document.getElementById('score-label'),
      comboLabel: document.getElementById('combo-label'),

      banner: document.getElementById('event-banner'),
      bannerTitle: document.getElementById('banner-title'),
      bannerSub: document.getElementById('banner-sub'),

      overlayStart: document.getElementById('overlay-start'),
      overlayHelp: document.getElementById('overlay-help'),
      overlayResult: document.getElementById('overlay-result'),
      initStatus: document.getElementById('init-status'),

      modeMotionBtn: document.getElementById('select-mode-motion'),
      modeAutoBtn: document.getElementById('select-mode-auto'),
      btnStartCamera: document.getElementById('btn-start-camera'),
      btnStartNoCam: document.getElementById('btn-start-nocam'),

      btnModeSwitch: document.getElementById('btn-mode-switch'),
      btnCalibrate: document.getElementById('btn-calibrate'),
      btnPadToggle: document.getElementById('btn-pad-toggle'),
      btnMute: document.getElementById('btn-mute'),
      btnHelp: document.getElementById('btn-help'),
      btnCloseHelp: document.getElementById('btn-close-help'),

      btnRestart: document.getElementById('btn-restart'),
      btnBackLobby: document.getElementById('btn-back-lobby'),
      resultBadge: document.getElementById('result-badge'),
      resultTitle: document.getElementById('result-title'),
      resultSub: document.getElementById('result-sub'),
      statScore: document.getElementById('stat-score'),
      statKills: document.getElementById('stat-kills'),
      statTime: document.getElementById('stat-time'),

      padLeft: document.getElementById('pad-left'),
      padFwd: document.getElementById('pad-fwd'),
      padRight: document.getElementById('pad-right'),
      spellBtns: Array.from(document.querySelectorAll('.spell-btn')),
      shieldBtn: document.getElementById('btn-spell-shield')
    };

    this.sound = new SoundEngine();
    // Primary: Ultra-lean Three.js r152 3D City + Photorealistic Monster Sprites
    // Fallback: Pure Canvas 2D DoomRaycaster if WebGL is unsupported on a legacy device
    try {
      this.renderer = new Scene3DRenderer(this.dom.canvas, this.dom.hudCanvas);
    } catch {
      this.dom.hudCanvas.classList.add('hidden');
      this.dom.canvas.style.imageRendering = 'pixelated';
      this.renderer = new DoomRaycaster(this.dom.canvas, createAssetPack());
    }
    this.tracker = new MotionTracker(this.dom.video, this.dom.pipCanvas, (msg) => {
      this.dom.initStatus.textContent = msg;
    });
    this.gestures = new GestureEngine();

    this.state = new GameState(this.sound, {
      onBanner: (title, sub) => this.showBanner(title, sub),
      onVictory: (stats) => this.showResult(true, stats),
      onGameOver: (stats) => this.showResult(false, stats)
    });

    this.selectedMode = 'motion';
    this.cameraEnabled = false;
    this.paused = false;
    this.dpadVisible = false;
    this.bannerTimer = 0;
    this.nextManualHand = 'right';

    // Keyboard & Touch manual controls
    this.keys = new Set();
    this.padState = { left: false, right: false, fwd: false };
    this.manualShieldHeld = false;
    this.queuedManualSpells = [];

    this._bindEvents();
    this._lastFrameMs = performance.now();

    // Render live atmospheric city preview behind lobby card
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.renderer.resize());

    // Lobby mode selector
    this.dom.modeMotionBtn.addEventListener('click', () => this._selectLobbyMode('motion'));
    this.dom.modeAutoBtn.addEventListener('click', () => this._selectLobbyMode('auto'));

    // Start buttons
    this.dom.btnStartCamera.addEventListener('click', () => this.startGame(true));
    this.dom.btnStartNoCam.addEventListener('click', () => this.startGame(false));

    // In-game HUD actions
    this.dom.btnModeSwitch.addEventListener('click', () => {
      const next = this.state.movementMode === 'motion' ? 'auto' : 'motion';
      this.state.setMovementMode(next);
      this._syncModeUi();
      this.showBanner(
        next === 'motion' ? '🚶 모션 자유 이동 전환' : '🧭 자동 순찰 이동 전환',
        next === 'motion'
          ? '제자리 걸음으로 전진, 상체 기울임으로 회전하세요'
          : '도시 루트를 자동 이동하며 마법 전투에 집중합니다'
      );
    });

    this.dom.btnCalibrate.addEventListener('click', () => {
      this.gestures.requestRecalibrate();
      this.showBanner('🎯 중심 자세 재보정', '1초간 정면을 바라보며 바르게 서세요');
    });

    this.dom.btnPadToggle.addEventListener('click', () => {
      this.dpadVisible = !this.dpadVisible;
      this.dom.touchDpad.classList.toggle('hidden', !this.dpadVisible);
    });

    this.dom.btnMute.addEventListener('click', () => {
      const nextMuted = !this.sound.muted;
      this.sound.setMuted(nextMuted);
      this.dom.btnMute.textContent = nextMuted ? '🔇' : '🔊';
    });

    this.dom.btnHelp.addEventListener('click', () => {
      this.paused = true;
      this.dom.overlayHelp.classList.remove('hidden');
    });

    this.dom.btnCloseHelp.addEventListener('click', () => {
      this.paused = false;
      this.dom.overlayHelp.classList.add('hidden');
    });

    // Result actions
    this.dom.btnRestart.addEventListener('click', () => {
      this.dom.overlayResult.classList.add('hidden');
      this.gestures.requestRecalibrate();
      this.state.start();
      this._syncModeUi();
    });

    this.dom.btnBackLobby.addEventListener('click', () => {
      this.dom.overlayResult.classList.add('hidden');
      this._showHud(false);
      this.dom.overlayStart.classList.remove('hidden');
      this.state.reset();
    });

    // Touch D-pad press/release handlers
    const bindHold = (el, key) => {
      const down = (e) => {
        e.preventDefault();
        this.sound.unlock();
        this.padState[key] = true;
        el.classList.add('pressed');
      };
      const up = () => {
        this.padState[key] = false;
        el.classList.remove('pressed');
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
    };
    bindHold(this.dom.padLeft, 'left');
    bindHold(this.dom.padFwd, 'fwd');
    bindHold(this.dom.padRight, 'right');

    // Bottom spell buttons (clickable/tappable fallback alongside motion gestures)
    for (const btn of this.dom.spellBtns) {
      const spell = btn.dataset.spell;
      if (spell === 'shield') {
        const down = (e) => {
          e.preventDefault();
          this.sound.unlock();
          this.manualShieldHeld = true;
        };
        const up = () => {
          this.manualShieldHeld = false;
        };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('pointerleave', up);
      } else {
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.sound.unlock();
          const hand = spell === 'fireball' ? this._takeManualHand() : 'both';
          this.queuedManualSpells.push({ spell, hand, aimOffset: 0 });
        });
      }
    }

    // Keyboard controls for desktop testing
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys.add(code);
      if (this.state.status !== 'playing' || this.paused) return;
      this.sound.unlock();
      if (code === 'Digit1' || code === 'Space') {
        e.preventDefault();
        this.queuedManualSpells.push({ spell: 'fireball', hand: this._takeManualHand(), aimOffset: 0 });
      } else if (code === 'Digit2') {
        this.queuedManualSpells.push({ spell: 'frost', hand: 'both', aimOffset: 0 });
      } else if (code === 'Digit3') {
        this.queuedManualSpells.push({ spell: 'lightning', hand: 'both', aimOffset: 0 });
      } else if (code === 'Digit4' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.manualShieldHeld = true;
      } else if (code === 'KeyC') {
        this.gestures.requestRecalibrate();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Digit4' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.manualShieldHeld = false;
      }
    });
  }

  _selectLobbyMode(mode) {
    this.selectedMode = mode;
    this.dom.modeMotionBtn.classList.toggle('active', mode === 'motion');
    this.dom.modeAutoBtn.classList.toggle('active', mode === 'auto');
  }

  async startGame(useCamera) {
    this.sound.unlock();
    this.state.setMovementMode(this.selectedMode);

    if (useCamera) {
      this.dom.btnStartCamera.disabled = true;
      this.dom.btnStartCamera.textContent = '⏳ 모션 엔진 초기화 중...';
      const res = await this.tracker.init();
      this.dom.btnStartCamera.disabled = false;
      this.dom.btnStartCamera.textContent = '📷 카메라 켜고 모션 게임 시작';
      this.cameraEnabled = res.ok;
      // Show touch pad automatically if camera failed
      this.dpadVisible = !res.ok;
    } else {
      this.cameraEnabled = false;
      this.dpadVisible = this.selectedMode === 'motion';
    }

    this.gestures.reset();
    this.dom.overlayStart.classList.add('hidden');
    this.dom.overlayResult.classList.add('hidden');
    this.state.start();
    this._showHud(true);
    this._syncModeUi();
  }

  _showHud(visible) {
    this.dom.hudTop.classList.toggle('hidden', !visible);
    this.dom.spellDock.classList.toggle('hidden', !visible);
    this.dom.cameraPip.classList.toggle('hidden', !(visible && this.cameraEnabled));
    this.dom.btnCalibrate.classList.toggle('hidden', !this.cameraEnabled);
    this.dom.touchDpad.classList.toggle('hidden', !(visible && this.dpadVisible));
    this.dom.steerMeter.classList.toggle(
      'hidden',
      !(visible && this.cameraEnabled && this.state.movementMode === 'motion')
    );
  }

  _syncModeUi() {
    const isAuto = this.state.movementMode === 'auto';
    this.dom.btnModeSwitch.textContent = isAuto ? '🧭 자동이동' : '🚶 자유이동';
    this.dom.btnModeSwitch.classList.toggle('auto-active', isAuto);
    this.dom.steerMeter.classList.toggle(
      'hidden',
      !(this.state.status === 'playing' && this.cameraEnabled && !isAuto)
    );
  }

  showBanner(title, sub = '') {
    this.dom.bannerTitle.textContent = title;
    this.dom.bannerSub.textContent = sub;
    this.dom.banner.classList.remove('hidden');
    this.bannerTimer = 2.6;
  }

  showResult(isVictory, stats) {
    this.dom.resultBadge.textContent = isVictory ? 'CITY LIBERATED' : 'DEFEATED';
    this.dom.resultTitle.textContent = isVictory ? '✨ 도시 정화 완료!' : '💀 전투 불능';
    this.dom.resultSub.textContent = isVictory
      ? '모션 마법으로 아크데몬과 도시의 모든 몬스터를 물리쳤습니다!'
      : '양팔을 X자로 교차하는 아케인 실드로 몬스터의 탄환을 방어해 보세요.';
    this.dom.statScore.textContent = stats.score.toLocaleString();
    this.dom.statKills.textContent = `${stats.kills}마리`;
    const mins = Math.floor(stats.time / 60);
    const secs = Math.floor(stats.time % 60);
    this.dom.statTime.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    this.dom.overlayResult.classList.remove('hidden');
  }

  _collectManualInput() {
    let manualForward = 0;
    let manualTurn = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.padState.fwd) {
      manualForward += 1;
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      manualForward -= 0.7;
    }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.padState.left) {
      manualTurn -= 1;
    }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.padState.right) {
      manualTurn += 1;
    }
    return { manualForward, manualTurn };
  }

  _updateHud(motionMeta) {
    const p = this.state.player;
    this.dom.hpFill.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
    this.dom.hpVal.textContent = Math.ceil(p.hp);
    this.dom.mpFill.style.width = `${Math.max(0, (p.mana / p.maxMana) * 100)}%`;
    this.dom.mpVal.textContent = Math.floor(p.mana);

    this.dom.zoneLabel.textContent = this.state.currentZoneName;
    this.dom.scoreLabel.textContent = `SCORE ${this.state.score}`;

    if (this.state.combo >= 2) {
      this.dom.comboLabel.textContent = `x${this.state.combo} COMBO`;
      this.dom.comboLabel.classList.remove('hidden');
    } else {
      this.dom.comboLabel.classList.add('hidden');
    }

    // Spell dock cooldown indicators
    for (const btn of this.dom.spellBtns) {
      const spell = btn.dataset.spell;
      if (spell === 'shield') {
        btn.classList.toggle('active-shield', p.shieldActive);
        continue;
      }
      const cd = p.cooldowns[spell] || 0;
      const cdEl = btn.querySelector('.spell-cd');
      if (cd > 0.05) {
        btn.classList.add('on-cooldown');
        cdEl.textContent = cd.toFixed(1);
      } else {
        btn.classList.remove('on-cooldown');
        cdEl.textContent = '';
      }
    }

    // Motion status & steering needle
    if (motionMeta) {
      this.dom.motionStatus.textContent = motionMeta.label;
      const pct = 50 + motionMeta.leanRatio * 42;
      this.dom.steerNeedle.style.left = `${Math.max(6, Math.min(94, pct))}%`;
      this.dom.stepIndicator.textContent = motionMeta.stepActive ? '보행 중' : '정지';
      this.dom.stepIndicator.classList.toggle('walking', motionMeta.stepActive);
    }
  }

  _loop(nowMs) {
    const dt = Math.min(0.05, (nowMs - this._lastFrameMs) / 1000);
    this._lastFrameMs = nowMs;

    // Gentle idle camera sway on start screen
    if (this.state.status === 'ready') {
      this.state.time += dt;
      this.state.player.angle = -Math.PI / 2 + Math.sin(this.state.time * 0.35) * 0.28;
    } else if (this.state.status === 'playing' && !this.paused) {
      // 1. Sample camera pose & compute gesture output
      let motionOut = null;
      if (this.cameraEnabled) {
        const sample = this.tracker.sample(nowMs, this._lastMotionMeta);
        motionOut = this.gestures.update(sample, dt, nowMs / 1000);
        this._lastMotionMeta = motionOut.meta;
      }

      // 2. Fuse camera motion + optional touch/keyboard controls
      const manual = this._collectManualInput();
      const spellEvents = [...this.queuedManualSpells];
      this.queuedManualSpells.length = 0;
      if (motionOut && motionOut.spellEvents.length > 0) {
        spellEvents.push(...motionOut.spellEvents);
      }

      this.state.update(dt, {
        forward: motionOut ? motionOut.forward : 0,
        turn: motionOut ? motionOut.turn : 0,
        manualForward: manual.manualForward,
        manualTurn: manual.manualTurn,
        shieldHeld: this.manualShieldHeld || Boolean(motionOut && motionOut.shieldHeld),
        spellEvents
      });

      this._updateHud(motionOut ? motionOut.meta : null);
    }

    // Banner auto-hide
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.dom.banner.classList.add('hidden');
      }
    }

    this.renderer.render(this.state);
    requestAnimationFrame(this._loop);
  }

  _takeManualHand() {
    const h = this.nextManualHand;
    this.nextManualHand = h === 'right' ? 'left' : 'right';
    return h;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new MotionFighterApp();
});
