import { SoundEngine } from './audio/soundEngine.js?v=1.7.0';
import { STAGES, getActiveStage } from './engine/cityMap.js?v=1.7.0';
import { DoomRaycaster } from './engine/raycaster.js?v=1.7.0';
import { Scene3DRenderer } from './engine/scene3d.js?v=1.7.0';
import { createAssetPack } from './engine/textures.js?v=1.7.0';
import { GameState } from './game/gameState.js?v=1.7.0';
import { GestureEngine } from './motion/gestureEngine.js?v=1.7.0';
import { MotionTracker } from './motion/motionTracker.js?v=1.7.0';
import { APP_VERSION, BUILD_DATE, RELEASE_NOTES } from './version.js?v=1.7.0';

const SETTINGS_STORAGE_KEY = 'mf3_motion_settings_v1';
const SENS_PRESETS = {
  calm: { attack: 3, move: 4, turn: 4, speed: 0.9 },
  balanced: { attack: 6, move: 6, turn: 6, speed: 1.0 },
  turbo: { attack: 9, move: 8, turn: 8, speed: 1.2 }
};

class MotionFighterApp {
  constructor() {
    this.dom = {
      canvas: document.getElementById('game-canvas'),
      hudCanvas: document.getElementById('hud-canvas'),
      video: document.getElementById('camera-video'),
      pipWrap: document.getElementById('camera-pip'),
      pipCanvas: document.getElementById('pip-canvas'),
      attackMeterFill: document.getElementById('attack-meter-fill'),
      motionStatus: document.getElementById('motion-status-pill'),
      hudTop: document.getElementById('hud-top'),
      hudVersion: document.getElementById('hud-version'),
      updateBar: document.getElementById('update-bar'),
      spellDock: document.getElementById('spell-dock'),
      steerMeter: document.getElementById('steer-meter'),
      steerDot: document.getElementById('steer-dot'),
      stepIndicator: document.getElementById('step-indicator'),
      touchDpad: document.getElementById('touch-dpad'),
      joystickBase: document.getElementById('joystick-base'),
      joystickKnob: document.getElementById('joystick-knob'),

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
      overlayStages: document.getElementById('overlay-stages'),
      overlayResult: document.getElementById('overlay-result'),
      lobbyStageGrid: document.getElementById('lobby-stage-grid'),
      lobbyStageDesc: document.getElementById('lobby-stage-desc'),
      modalStageList: document.getElementById('modal-stage-list'),
      initStatus: document.getElementById('init-status'),

      modeMotionBtn: document.getElementById('select-mode-motion'),
      modeAutoBtn: document.getElementById('select-mode-auto'),
      btnStartCamera: document.getElementById('btn-start-camera'),
      btnStartNoCam: document.getElementById('btn-start-nocam'),
      btnLobbyManual: document.getElementById('btn-lobby-manual'),
      btnLobbySens: document.getElementById('btn-lobby-sens'),
      btnLobbyVersion: document.getElementById('btn-lobby-version'),
      manualVersionTag: document.getElementById('manual-version-tag'),
      versionCheckStatus: document.getElementById('version-check-status'),
      btnForceRefresh: document.getElementById('btn-force-refresh'),
      releaseNotesList: document.getElementById('release-notes-list'),
      manualTabs: Array.from(document.querySelectorAll('.manual-tab')),
      manualPanes: Array.from(document.querySelectorAll('.manual-pane')),

      sensPanel: document.getElementById('sens-panel'),
      btnCloseSens: document.getElementById('btn-close-sens'),
      btnSensDone: document.getElementById('btn-sens-done'),
      btnSensCalib: document.getElementById('btn-sens-calib'),
      presetBtns: Array.from(document.querySelectorAll('.preset-btn')),
      rangeAttack: document.getElementById('range-sens-attack'),
      rangeMove: document.getElementById('range-sens-move'),
      rangeTurn: document.getElementById('range-sens-turn'),
      rangeSpeed: document.getElementById('range-sens-speed'),
      valAttack: document.getElementById('val-sens-attack'),
      valMove: document.getElementById('val-sens-move'),
      valTurn: document.getElementById('val-sens-turn'),
      valSpeed: document.getElementById('val-sens-speed'),
      sensLiveFill: document.getElementById('sens-live-fill'),
      sensLiveLabel: document.getElementById('sens-live-label'),

      btnHome: document.getElementById('btn-home'),
      btnHelpHome: document.getElementById('btn-help-home'),
      btnStagesHome: document.getElementById('btn-stages-home'),
      btnStageModal: document.getElementById('btn-stage-modal'),
      btnCloseStages: document.getElementById('btn-close-stages'),
      btnModeSwitch: document.getElementById('btn-mode-switch'),
      btnSens: document.getElementById('btn-sens'),
      btnCalibrate: document.getElementById('btn-calibrate'),
      btnPadToggle: document.getElementById('btn-pad-toggle'),
      btnMute: document.getElementById('btn-mute'),
      btnHelp: document.getElementById('btn-help'),
      btnCloseHelp: document.getElementById('btn-close-help'),

      btnNextStage: document.getElementById('btn-next-stage'),
      btnRestart: document.getElementById('btn-restart'),
      btnBackLobby: document.getElementById('btn-back-lobby'),
      resultBadge: document.getElementById('result-badge'),
      resultTitle: document.getElementById('result-title'),
      resultSub: document.getElementById('result-sub'),
      statScore: document.getElementById('stat-score'),
      statKills: document.getElementById('stat-kills'),
      statTime: document.getElementById('stat-time'),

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

    this.selectedStageId = STAGES[0].id;
    this.selectedMode = 'motion';
    this.cameraEnabled = false;
    this.paused = false;
    this.sensPanelOpen = false;
    this.dpadVisible = false;
    this.bannerTimer = 0;
    this.nextManualHand = 'right';

    // Keyboard & Smooth Virtual Analog Joystick controls
    this.keys = new Set();
    this.joy = { active: false, pointerId: null, x: 0, y: 0 };
    this.manualShieldHeld = false;
    this.queuedManualSpells = [];

    this._loadMotionSettings();
    this._renderVersionInfo();
    this._renderStageSelectors();
    this._bindEvents();
    this._checkLatestVersion();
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

    // Lobby Manual, Sensitivity & Version modal triggers + Auto-Update Force Refresh
    this.dom.btnLobbyManual.addEventListener('click', () => this.openManual('move'));
    this.dom.btnLobbySens.addEventListener('click', () => this.openSensitivityPanel());
    this.dom.btnLobbyVersion.addEventListener('click', () => this.openManual('version'));
    this.dom.btnForceRefresh.addEventListener('click', () => this._forceReloadLatest());
    this.dom.updateBar.addEventListener('click', () => this._forceReloadLatest());

    for (const tab of this.dom.manualTabs) {
      tab.addEventListener('click', () => this._switchManualTab(tab.dataset.tab));
    }

    // Live On-Screen Motion Sensitivity Panel controls
    const onSliderChange = () => {
      this._applyMotionSettings({
        attack: Number(this.dom.rangeAttack.value),
        move: Number(this.dom.rangeMove.value),
        turn: Number(this.dom.rangeTurn.value),
        speed: Number(this.dom.rangeSpeed.value)
      });
    };
    this.dom.rangeAttack.addEventListener('input', onSliderChange);
    this.dom.rangeMove.addEventListener('input', onSliderChange);
    this.dom.rangeTurn.addEventListener('input', onSliderChange);
    this.dom.rangeSpeed.addEventListener('input', onSliderChange);

    for (const btn of this.dom.presetBtns) {
      btn.addEventListener('click', () => {
        const preset = SENS_PRESETS[btn.dataset.preset];
        if (preset) this._applyMotionSettings(preset);
      });
    }
    this.dom.btnCloseSens.addEventListener('click', () => this.closeSensitivityPanel());
    this.dom.btnSensDone.addEventListener('click', () => this.closeSensitivityPanel());
    this.dom.btnSensCalib.addEventListener('click', () => {
      this.gestures.requestRecalibrate();
      this.dom.sensLiveLabel.textContent = '🎯 정면 자세 재보정 중...';
    });

    // Return to Main Lobby Screen buttons (always accessible mid-game!)
    window.__returnToMain = () => this.returnToMainLobby();
    this.dom.btnHome.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.returnToMainLobby();
    });
    this.dom.btnHelpHome.addEventListener('click', () => this.returnToMainLobby());
    this.dom.btnStagesHome.addEventListener('click', () => this.returnToMainLobby());

    // In-game Stage Travel modal
    this.dom.btnStageModal.addEventListener('click', () => {
      this.paused = true;
      this._renderStageSelectors();
      this.dom.overlayStages.classList.remove('hidden');
    });

    this.dom.btnCloseStages.addEventListener('click', () => {
      this.paused = false;
      this.dom.overlayStages.classList.add('hidden');
    });

    // In-game HUD actions
    this.dom.btnModeSwitch.addEventListener('click', () => {
      const next = this.state.movementMode === 'motion' ? 'auto' : 'motion';
      this.state.setMovementMode(next);
      this._syncModeUi();
      this.showBanner(
        next === 'motion' ? '🚶 자유 이동 모드 전환' : '🧭 자동 순찰 이동 전환',
        next === 'motion'
          ? '상체를 숙이면 전진 · 펴면 정지 · 좌하단 스틱도 사용 가능'
          : '도시 루트를 자동 이동하며 마법 전투에 집중합니다'
      );
    });

    this.dom.btnSens.addEventListener('click', () => {
      if (this.sensPanelOpen) this.closeSensitivityPanel();
      else this.openSensitivityPanel();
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
      this.openManual('move');
    });

    this.dom.btnCloseHelp.addEventListener('click', () => {
      this.paused = false;
      this.dom.overlayHelp.classList.add('hidden');
    });

    // Result actions
    this.dom.btnNextStage.addEventListener('click', () => {
      const idx = STAGES.findIndex((s) => s.id === this.selectedStageId);
      const next = STAGES[(idx + 1) % STAGES.length];
      this.dom.overlayResult.classList.add('hidden');
      this.travelToStage(next.id, true);
    });

    this.dom.btnRestart.addEventListener('click', () => {
      this.dom.overlayResult.classList.add('hidden');
      this.gestures.requestRecalibrate();
      this.state.start();
      this._syncModeUi();
    });

    this.dom.btnBackLobby.addEventListener('click', () => {
      this.returnToMainLobby();
    });

    // Smooth 360° Virtual Analog Thumb Joystick handlers
    const base = this.dom.joystickBase;
    const knob = this.dom.joystickKnob;
    const maxRadius = 38;

    const updateStickFromEvent = (e) => {
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      this.joy.x = dx / maxRadius; // -1 (left) .. +1 (right)
      this.joy.y = -dy / maxRadius; // +1 (forward) .. -1 (backward)
      knob.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
    };

    const resetStick = () => {
      this.joy.active = false;
      this.joy.pointerId = null;
      this.joy.x = 0;
      this.joy.y = 0;
      knob.style.transform = 'translate(-50%, -50%)';
    };

    base.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.sound.unlock();
      this.joy.active = true;
      this.joy.pointerId = e.pointerId;
      if (base.setPointerCapture) base.setPointerCapture(e.pointerId);
      updateStickFromEvent(e);
    });
    base.addEventListener('pointermove', (e) => {
      if (!this.joy.active || e.pointerId !== this.joy.pointerId) return;
      e.preventDefault();
      updateStickFromEvent(e);
    });
    base.addEventListener('pointerup', (e) => {
      if (e.pointerId === this.joy.pointerId) resetStick();
    });
    base.addEventListener('pointercancel', resetStick);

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

  _loadMotionSettings() {
    let saved = null;
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch {
      saved = null;
    }
    this._applyMotionSettings(saved || SENS_PRESETS.balanced, false);
  }

  _applyMotionSettings(next, persist = true) {
    this.gestures.setSettings(next);
    const s = this.gestures.settings;
    this.state.setSpeedMultiplier(s.speed);

    // Sync sliders & labels
    this.dom.rangeAttack.value = String(s.attack);
    this.dom.rangeMove.value = String(s.move);
    this.dom.rangeTurn.value = String(s.turn);
    this.dom.rangeSpeed.value = s.speed.toFixed(1);

    this.dom.valAttack.textContent = `${s.attack} / 10`;
    this.dom.valMove.textContent = `${s.move} / 10`;
    this.dom.valTurn.textContent = `${s.turn} / 10`;
    this.dom.valSpeed.textContent = `${s.speed.toFixed(1)}x`;
    this.dom.btnSens.textContent = `⚙️ 감도 ${s.attack}`;

    // Highlight matching preset if exact match
    for (const btn of this.dom.presetBtns) {
      const p = SENS_PRESETS[btn.dataset.preset];
      const match =
        p &&
        p.attack === s.attack &&
        p.move === s.move &&
        p.turn === s.turn &&
        Math.abs(p.speed - s.speed) < 0.05;
      btn.classList.toggle('active', Boolean(match));
    }

    if (persist) {
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(s));
      } catch {
        // Ignore storage errors in private mode
      }
    }
  }

  openSensitivityPanel() {
    this.sensPanelOpen = true;
    if (this.state.status === 'playing') {
      this.paused = true;
    }
    this.dom.btnSensCalib.classList.toggle('hidden', !this.cameraEnabled);
    this.dom.sensLiveLabel.textContent = this.cameraEnabled
      ? '손을 움직여 실시간 반응 확인'
      : '카메라 모드에서 실시간 테스트 가능';
    this.dom.sensPanel.classList.remove('hidden');
  }

  closeSensitivityPanel() {
    this.sensPanelOpen = false;
    this.paused = false;
    this.dom.sensPanel.classList.add('hidden');
  }

  _renderVersionInfo() {
    this.dom.btnLobbyVersion.textContent = APP_VERSION;
    this.dom.hudVersion.textContent = APP_VERSION;
    this.dom.manualVersionTag.textContent = `${APP_VERSION} (${BUILD_DATE})`;
    this.dom.versionCheckStatus.textContent = `현재 실행 버전: ${APP_VERSION} (${BUILD_DATE}) · 서버 최신 버전 확인 중...`;

    this.dom.releaseNotesList.innerHTML = '';
    for (const rel of RELEASE_NOTES) {
      const box = document.createElement('div');
      box.className = 'release-item';
      const itemsHtml = rel.items.map((item) => `<li>${item}</li>`).join('');
      box.innerHTML = `
        <div class="release-head">
          <b>${rel.version}${rel.version === APP_VERSION ? ' (현재)' : ''}</b>
          <span>${rel.date}</span>
        </div>
        <ul>${itemsHtml}</ul>
      `;
      this.dom.releaseNotesList.appendChild(box);
    }
  }

  async _checkLatestVersion() {
    try {
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const serverVer = data && data.version ? data.version : APP_VERSION;
      this._latestServerVersion = serverVer;

      if (serverVer !== APP_VERSION) {
        this.dom.updateBar.textContent = `🔄 새 버전 ${serverVer} 배포됨 (현재 ${APP_VERSION}) — 여기를 눌러 즉시 업데이트`;
        this.dom.updateBar.classList.remove('hidden');
        this.dom.versionCheckStatus.textContent = `⚠️ 새 버전 ${serverVer}이 있습니다! 아래 새로고침 버튼으로 즉시 갱신하세요. (현재 ${APP_VERSION})`;
      } else {
        this.dom.versionCheckStatus.textContent = `✅ 최신 버전(${APP_VERSION})을 실행 중입니다. (${BUILD_DATE})`;
      }
    } catch {
      this.dom.versionCheckStatus.textContent = `현재 버전: ${APP_VERSION} (${BUILD_DATE})`;
    }
  }

  _forceReloadLatest() {
    const ver = encodeURIComponent(this._latestServerVersion || APP_VERSION);
    const base = `${window.location.origin}${window.location.pathname}`;
    window.location.replace(`${base}?v=${ver}&t=${Date.now()}`);
  }

  openManual(tabName = 'move') {
    const inGame = this.state.status === 'playing';
    if (inGame) this.paused = true;
    this.dom.btnHelpHome.classList.toggle('hidden', !inGame);
    this.dom.btnCloseHelp.textContent = inGame ? '계속 플레이' : '닫기';
    this._switchManualTab(tabName);
    this.dom.overlayHelp.classList.remove('hidden');
  }

  _switchManualTab(tabName) {
    for (const t of this.dom.manualTabs) {
      t.classList.toggle('active', t.dataset.tab === tabName);
    }
    for (const p of this.dom.manualPanes) {
      p.classList.toggle('active', p.dataset.pane === tabName);
    }
  }

  _renderStageSelectors() {
    // 1. Lobby 5-stage pill selector (clicking immediately previews live 3D world behind lobby!)
    this.dom.lobbyStageGrid.innerHTML = '';
    for (const st of STAGES) {
      const btn = document.createElement('button');
      btn.className = `stage-pill${st.id === this.selectedStageId ? ' active' : ''}`;
      btn.innerHTML = `<span class="st-icon">${st.icon}</span><span class="st-name">${st.shortName}</span>`;
      btn.addEventListener('click', () => {
        this.travelToStage(st.id, false);
      });
      this.dom.lobbyStageGrid.appendChild(btn);
    }

    const active = STAGES.find((s) => s.id === this.selectedStageId) || STAGES[0];
    this.dom.lobbyStageDesc.textContent = `${active.icon} ${active.name} — ${active.description}`;

    // 2. In-game Travel Modal list
    this.dom.modalStageList.innerHTML = '';
    for (const st of STAGES) {
      const row = document.createElement('button');
      row.className = `stage-row-btn${st.id === this.selectedStageId ? ' active' : ''}`;
      row.innerHTML = `
        <span class="stage-row-icon">${st.icon}</span>
        <span class="stage-row-info">
          <b>${st.name}${st.id === this.selectedStageId ? ' (현재 지역)' : ''}</b>
          <small>${st.description}</small>
        </span>
      `;
      row.addEventListener('click', () => {
        this.paused = false;
        this.dom.overlayStages.classList.add('hidden');
        this.travelToStage(st.id, true);
      });
      this.dom.modalStageList.appendChild(row);
    }
  }

  travelToStage(stageId, startPlaying = false) {
    this.selectedStageId = stageId;
    const stage = this.state.setStage(stageId);
    this.renderer.loadStage(stage);
    this._renderStageSelectors();
    this.dom.btnStageModal.textContent = `${stage.icon} ${stage.shortName}`;

    if (startPlaying) {
      this.gestures.requestRecalibrate();
      this.state.start();
      this._showHud(true);
      this._syncModeUi();
    }
  }

  returnToMainLobby() {
    if (!this.dom.overlayStart.classList.contains('hidden')) return;
    this.paused = false;
    this.sensPanelOpen = false;
    this.dom.sensPanel.classList.add('hidden');
    this.manualShieldHeld = false;
    this.queuedManualSpells.length = 0;
    this.joy.active = false;
    this.joy.x = 0;
    this.joy.y = 0;
    this.dom.joystickKnob.style.transform = 'translate(-50%, -50%)';
    this.dom.banner.classList.add('hidden');
    this.bannerTimer = 0;

    if (this.cameraEnabled) {
      this.tracker.stop();
      this.cameraEnabled = false;
    }

    this.dom.overlayHelp.classList.add('hidden');
    this.dom.overlayStages.classList.add('hidden');
    this.dom.overlayResult.classList.add('hidden');
    this._showHud(false);
    this.state.reset();
    this._renderStageSelectors();
    this.dom.initStatus.textContent = '스마트폰을 세워두고 상반신이 보이게 서면 가장 잘 인식됩니다.';
    this.dom.overlayStart.classList.remove('hidden');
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
      // Keep the smooth virtual joystick visible in Free Move mode so moving is always effortless!
      this.dpadVisible = !res.ok || this.selectedMode === 'motion';
    } else {
      this.cameraEnabled = false;
      this.dpadVisible = this.selectedMode === 'motion';
    }

    this.gestures.reset();
    const stage = this.state.setStage(this.selectedStageId);
    this.renderer.loadStage(stage);
    this.dom.btnStageModal.textContent = `${stage.icon} ${stage.shortName}`;
    this.dom.overlayStart.classList.add('hidden');
    this.dom.overlayResult.classList.add('hidden');
    this.state.start();
    this._showHud(true);
    this._syncModeUi();
  }

  _showHud(visible) {
    this.dom.hudTop.classList.toggle('hidden', !visible);
    this.dom.hudVersion.classList.toggle('hidden', !visible);
    this.dom.spellDock.classList.toggle('hidden', !visible);
    this.dom.cameraPip.classList.toggle('hidden', !(visible && this.cameraEnabled));
    this.dom.btnCalibrate.classList.toggle('hidden', !this.cameraEnabled);
    this.dom.btnSens.classList.toggle('hidden', !visible);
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
    const cur = getActiveStage();
    const idx = STAGES.findIndex((s) => s.id === cur.id);
    const next = STAGES[(idx + 1) % STAGES.length];
    this.dom.resultBadge.textContent = isVictory ? `${cur.badge} CLEARED` : 'DEFEATED';
    this.dom.resultTitle.textContent = isVictory ? `✨ ${cur.name} 정화 완료!` : '💀 전투 불능';
    this.dom.resultSub.textContent = isVictory
      ? `${cur.name}의 모든 몬스터와 보스를 물리쳤습니다!`
      : '양팔을 X자로 교차하는 아케인 실드로 몬스터의 탄환을 방어해 보세요.';
    this.dom.btnNextStage.textContent = `🚀 다음 지역: ${next.icon} ${next.name}`;
    this.dom.btnNextStage.classList.toggle('hidden', !isVictory);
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

    if (this.joy.active) {
      if (Math.abs(this.joy.y) > 0.12) manualForward += this.joy.y;
      if (Math.abs(this.joy.x) > 0.12) manualTurn += this.joy.x;
    }
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
      manualForward += 1;
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      manualForward -= 0.75;
    }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
      manualTurn -= 1;
    }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
      manualTurn += 1;
    }
    return {
      manualForward: Math.max(-1, Math.min(1, manualForward)),
      manualTurn: Math.max(-1, Math.min(1, manualTurn))
    };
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

    // Motion status, live attack power gauge, & 2D body-move radar dot
    if (motionMeta) {
      this.dom.motionStatus.textContent = motionMeta.label;
      if (this.dom.attackMeterFill) {
        this.dom.attackMeterFill.style.width = `${Math.round((motionMeta.attackPower || 0) * 100)}%`;
      }
      const pctX = 50 + (motionMeta.leanRatio || 0) * 36;
      const pctY = 50 - (motionMeta.forwardRatio || 0) * 36;
      this.dom.steerDot.style.left = `${Math.max(12, Math.min(88, pctX))}%`;
      this.dom.steerDot.style.top = `${Math.max(12, Math.min(88, pctY))}%`;
      this.dom.stepIndicator.textContent = motionMeta.moveLabel || '정지';
      this.dom.stepIndicator.classList.toggle('walking', Boolean(motionMeta.stepActive));
    }
  }

  _loop(nowMs) {
    const dt = Math.min(0.05, (nowMs - this._lastFrameMs) / 1000);
    this._lastFrameMs = nowMs;

    // Gentle idle camera sway on start screen previewing the currently selected 3D stage!
    if (this.state.status === 'ready') {
      this.state.time += dt;
      const baseAngle = this.state.stage ? this.state.stage.start.angle : -Math.PI / 2;
      this.state.player.angle = baseAngle + Math.sin(this.state.time * 0.35) * 0.32;
    } else if (this.state.status === 'playing' && this.sensPanelOpen && this.cameraEnabled) {
      // Safe live motion testing while Sensitivity Panel is open (monsters paused, no damage!)
      const sample = this.tracker.sample(nowMs, this._lastMotionMeta);
      const motionOut = this.gestures.update(sample, dt, nowMs / 1000);
      this._lastMotionMeta = motionOut.meta;
      this.dom.sensLiveFill.style.width = `${Math.round((motionOut.meta.attackPower || 0) * 100)}%`;
      this.dom.sensLiveLabel.textContent =
        motionOut.spellEvents.length > 0
          ? `✅ 발동됨! (${motionOut.meta.label})`
          : motionOut.meta.label;
      this._updateHud(motionOut.meta);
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

const bootApp = () => {
  new MotionFighterApp();
};

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootApp);
} else {
  bootApp();
}
