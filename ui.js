(function () {
  window.GFC = window.GFC || {};

  const SAVE_KEY = 'glacier_floe_commutator_save_v1';

  const UI = {
    save: {
      unlockedLevel: 1,
      stars: {},
      scores: {},
      soundEnabled: true
    },

    els: {},

    init() {
      this.loadSave();
      window.GFC.Audio.init(this.save.soundEnabled);
      this.cacheElements();
      this.bindEvents();
      this.syncSoundLabels();
      this.refreshMenuStats();
    },

    cacheElements() {
      const id = (s) => document.getElementById(s);
      this.els = {
        hud: id('hud'),
        hudLevelLabel: id('hudLevelLabel'),
        hudProgressLabel: id('hudProgressLabel'),
        hudProgressPct: id('hudProgressPct'),
        hudProgressFill: id('hudProgressFill'),
        batteryACard: id('batteryACard'),
        batteryBCard: id('batteryBCard'),
        hudBatAPct: id('hudBatAPct'),
        hudBatAFill: id('hudBatAFill'),
        hudBatBPct: id('hudBatBPct'),
        hudBatBFill: id('hudBatBFill'),
        hudRotorSpeed: id('hudRotorSpeed'),
        hudDcStatus: id('hudDcStatus'),
        hudDcText: id('hudDcText'),
        hudScore: id('hudScore'),
        timerPill: id('timerPill'),
        hudTimer: id('hudTimer'),
        hudCrystals: id('hudCrystals'),
        hudHint: id('hudHint'),
        hudHintText: id('hudHintText'),
        commutatorBar: id('commutatorBar'),
        rotorTargetsContainer: id('rotorTargetsContainer'),
        btnFlipBrush: id('btnFlipBrush'),
        btnSwitchTarget: id('btnSwitchTarget'),
        btnDash: id('btnDash'),
        touchDpad: id('touchDpad'),

        // Screens
        screenMenu: id('screenMenu'),
        screenLevels: id('screenLevels'),
        screenTutorial: id('screenTutorial'),
        screenPause: id('screenPause'),
        screenComplete: id('screenComplete'),
        screenGameOver: id('screenGameOver'),
        screenVictory: id('screenVictory'),

        // Menu stats & buttons
        menuCompletionPct: id('menuCompletionPct'),
        menuTotalStars: id('menuTotalStars'),
        menuUnlockedCount: id('menuUnlockedCount'),
        btnStartGame: id('btnStartGame'),
        btnLevelSelect: id('btnLevelSelect'),
        btnTutorial: id('btnTutorial'),
        btnMenuSound: id('btnMenuSound'),

        // Level select
        levelSelectSummary: id('levelSelectSummary'),
        levelGrid: id('levelGrid'),
        btnLevelsBack: id('btnLevelsBack'),

        // Tutorial
        btnTutorialBack: id('btnTutorialBack'),
        btnTutorialPlay: id('btnTutorialPlay'),

        // HUD buttons
        btnHudSound: id('btnHudSound'),
        btnHudRestart: id('btnHudRestart'),
        btnHudPause: id('btnHudPause'),

        // Pause
        pauseLevelInfo: id('pauseLevelInfo'),
        btnResume: id('btnResume'),
        btnPauseRestart: id('btnPauseRestart'),
        btnPauseSound: id('btnPauseSound'),
        btnPauseLevels: id('btnPauseLevels'),
        btnPauseMenu: id('btnPauseMenu'),

        // Complete
        completeTitle: id('completeTitle'),
        completeStars: id('completeStars'),
        compScoreBase: id('compScoreBase'),
        compScoreTime: id('compScoreTime'),
        compScoreCrystals: id('compScoreCrystals'),
        compScoreTotal: id('compScoreTotal'),
        btnNextLevel: id('btnNextLevel'),
        btnCompRestart: id('btnCompRestart'),
        btnCompLevels: id('btnCompLevels'),

        // Game Over
        gameOverReason: id('gameOverReason'),
        goProgress: id('goProgress'),
        goScore: id('goScore'),
        btnGoRestart: id('btnGoRestart'),
        btnGoLevels: id('btnGoLevels'),
        btnGoMenu: id('btnGoMenu'),

        // Victory
        victoryStars: id('victoryStars'),
        vicScore: id('vicScore'),
        vicTotalStars: id('vicTotalStars'),
        vicCompletion: id('vicCompletion'),
        btnVicLevels: id('btnVicLevels'),
        btnVicReplayBoss: id('btnVicReplayBoss'),
        btnVicMenu: id('btnVicMenu')
      };
    },

    bindEvents() {
      const E = window.GFC.Engine;
      const A = window.GFC.Audio;

      const click = (el, fn) => {
        if (!el) return;
        el.addEventListener('click', () => {
          A.unlockAndStartMusic();
          A.playButton();
          fn();
        });
      };

      // Main menu
      click(this.els.btnStartGame, () => {
        const targetLvl = Math.min(this.save.unlockedLevel, window.GFC.Levels.COUNT);
        E.startLevel(targetLvl);
      });
      click(this.els.btnLevelSelect, () => {
        this.renderLevelSelect();
        E.setMode('LEVEL_SELECT');
      });
      click(this.els.btnTutorial, () => E.setMode('TUTORIAL'));
      click(this.els.btnMenuSound, () => this.toggleSound());

      // Level Select & Tutorial Back
      click(this.els.btnLevelsBack, () => E.setMode('MENU'));
      click(this.els.btnTutorialBack, () => E.setMode('MENU'));
      click(this.els.btnTutorialPlay, () => E.startLevel(1));

      // HUD buttons
      click(this.els.btnHudSound, () => this.toggleSound());
      click(this.els.btnHudRestart, () => E.startLevel(E.state.levelNum));
      click(this.els.btnHudPause, () => E.pauseGame());

      // Bottom Commutator Actions
      if (this.els.btnFlipBrush) {
        this.els.btnFlipBrush.addEventListener('click', () => {
          A.unlockAndStartMusic();
          E.flipSelectedRotor();
        });
      }
      if (this.els.btnSwitchTarget) {
        this.els.btnSwitchTarget.addEventListener('click', () => {
          A.unlockAndStartMusic();
          E.switchTargetRotor();
        });
      }
      if (this.els.btnDash) {
        this.els.btnDash.addEventListener('click', () => {
          A.unlockAndStartMusic();
          E.triggerDash();
        });
      }

      // Touch D-Pad
      if (this.els.touchDpad) {
        const buttons = this.els.touchDpad.querySelectorAll('.dpad-btn');
        buttons.forEach((btn) => {
          const dir = btn.dataset.dir;
          const setDir = (val) => {
            E.touchDirs[dir] = val;
          };
          btn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            A.unlockAndStartMusic();
            setDir(true);
          });
          btn.addEventListener('pointerup', () => setDir(false));
          btn.addEventListener('pointerleave', () => setDir(false));
          btn.addEventListener('pointercancel', () => setDir(false));
        });
      }

      // Pause
      click(this.els.btnResume, () => E.resumeGame());
      click(this.els.btnPauseRestart, () => E.startLevel(E.state.levelNum));
      click(this.els.btnPauseSound, () => this.toggleSound());
      click(this.els.btnPauseLevels, () => {
        this.renderLevelSelect();
        E.setMode('LEVEL_SELECT');
      });
      click(this.els.btnPauseMenu, () => E.setMode('MENU'));

      // Complete
      click(this.els.btnNextLevel, () => {
        const next = Math.min(window.GFC.Levels.COUNT, E.state.levelNum + 1);
        E.startLevel(next);
      });
      click(this.els.btnCompRestart, () => E.startLevel(E.state.levelNum));
      click(this.els.btnCompLevels, () => {
        this.renderLevelSelect();
        E.setMode('LEVEL_SELECT');
      });

      // Game Over
      click(this.els.btnGoRestart, () => E.startLevel(E.state.levelNum));
      click(this.els.btnGoLevels, () => {
        this.renderLevelSelect();
        E.setMode('LEVEL_SELECT');
      });
      click(this.els.btnGoMenu, () => E.setMode('MENU'));

      // Victory
      click(this.els.btnVicLevels, () => {
        this.renderLevelSelect();
        E.setMode('LEVEL_SELECT');
      });
      click(this.els.btnVicReplayBoss, () => E.startLevel(window.GFC.Levels.COUNT));
      click(this.els.btnVicMenu, () => E.setMode('MENU'));
    },

    loadSave() {
      try {
        const raw = window.localStorage.getItem(SAVE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          this.save.unlockedLevel = Math.max(1, Math.min(window.GFC.Levels.COUNT, parsed.unlockedLevel || 1));
          this.save.stars = parsed.stars || {};
          this.save.scores = parsed.scores || {};
          this.save.soundEnabled = parsed.soundEnabled !== false;
        }
      } catch (e) {
        // Fallback silently if storage disabled
      }
    },

    persistSave() {
      try {
        window.localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
      } catch (e) {
        // Ignore storage errors
      }
    },

    toggleSound() {
      this.save.soundEnabled = !this.save.soundEnabled;
      window.GFC.Audio.setEnabled(this.save.soundEnabled);
      this.persistSave();
      this.syncSoundLabels();
    },

    syncSoundLabels() {
      const on = this.save.soundEnabled;
      if (this.els.btnMenuSound) this.els.btnMenuSound.textContent = on ? '🔊 SOUND: ON' : '🔇 SOUND: OFF';
      if (this.els.btnPauseSound) this.els.btnPauseSound.textContent = on ? '🔊 SOUND: ON' : '🔇 SOUND: OFF';
      if (this.els.btnHudSound) this.els.btnHudSound.textContent = on ? '🔊' : '🔇';
    },

    getStatsSummary() {
      const totalLevels = window.GFC.Levels.COUNT;
      let completed = 0;
      let totalStars = 0;
      for (let i = 1; i <= totalLevels; i++) {
        const st = this.save.stars[i] || 0;
        if (st > 0) completed++;
        totalStars += st;
      }
      return {
        completed,
        totalLevels,
        completionPct: Math.round((completed / totalLevels) * 100),
        totalStars,
        maxStars: totalLevels * 3
      };
    },

    refreshMenuStats() {
      const stats = this.getStatsSummary();
      if (this.els.menuCompletionPct) this.els.menuCompletionPct.textContent = `${stats.completionPct}%`;
      if (this.els.menuTotalStars) this.els.menuTotalStars.textContent = `${stats.totalStars} / ${stats.maxStars} ★`;
      if (this.els.menuUnlockedCount) this.els.menuUnlockedCount.textContent = `${this.save.unlockedLevel} / ${stats.totalLevels}`;
      if (this.els.btnStartGame) {
        this.els.btnStartGame.textContent = stats.completed > 0
          ? `▶ CONTINUE (LEVEL ${Math.min(this.save.unlockedLevel, stats.totalLevels)})`
          : '▶ START EXPEDITION';
      }
    },

    renderLevelSelect() {
      const stats = this.getStatsSummary();
      this.els.levelSelectSummary.textContent =
        `Overall Completion: ${stats.completionPct}% (${stats.completed}/${stats.totalLevels} Cleared) · ${stats.totalStars} / ${stats.maxStars} Stars`;

      const grid = this.els.levelGrid;
      grid.innerHTML = '';

      window.GFC.Levels.ALL.forEach((lvl) => {
        const unlocked = lvl.id <= this.save.unlockedLevel;
        const stars = this.save.stars[lvl.id] || 0;
        const bestScore = this.save.scores[lvl.id] || 0;

        const btn = document.createElement('button');
        btn.className = `level-tile${unlocked ? '' : ' locked'}${lvl.isBoss ? ' boss' : ''}`;
        btn.disabled = !unlocked;

        const starStr = [1, 2, 3].map((n) => (n <= stars ? '★' : '☆')).join('');
        btn.innerHTML = `
          <div class="lt-top">
            <span class="lt-num">${lvl.isBoss ? 'BOSS 10' : 'LEVEL ' + lvl.id}</span>
            <span class="lt-stars">${unlocked ? starStr : '🔒'}</span>
          </div>
          <div class="lt-name">${lvl.name}</div>
          <div class="lt-desc">${lvl.shortDesc}</div>
          <div class="lt-score">${bestScore > 0 ? 'BEST: ' + bestScore : (unlocked ? 'READY' : 'LOCKED')}</div>
        `;

        if (unlocked) {
          btn.addEventListener('click', () => {
            window.GFC.Audio.unlockAndStartMusic();
            window.GFC.Audio.playButton();
            window.GFC.Engine.startLevel(lvl.id);
          });
        }
        grid.appendChild(btn);
      });
    },

    onStateChange(mode, state) {
      const screens = [
        this.els.screenMenu,
        this.els.screenLevels,
        this.els.screenTutorial,
        this.els.screenPause,
        this.els.screenComplete,
        this.els.screenGameOver,
        this.els.screenVictory
      ];
      screens.forEach((sc) => sc && sc.classList.add('hidden'));

      const inGame = mode === 'PLAYING' || mode === 'PAUSED';
      this.els.hud.classList.toggle('hidden', !inGame);
      this.els.commutatorBar.classList.toggle('hidden', mode !== 'PLAYING');
      this.els.hudHint.classList.toggle('hidden', mode !== 'PLAYING' || !state.level || !state.level.hint);

      const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.innerWidth <= 860;
      this.els.touchDpad.classList.toggle('hidden', !(mode === 'PLAYING' && isTouch));

      if (mode === 'MENU') {
        this.refreshMenuStats();
        this.els.screenMenu.classList.remove('hidden');
      } else if (mode === 'LEVEL_SELECT') {
        this.renderLevelSelect();
        this.els.screenLevels.classList.remove('hidden');
      } else if (mode === 'TUTORIAL') {
        this.els.screenTutorial.classList.remove('hidden');
      } else if (mode === 'PLAYING') {
        this.setupLevelHud(state);
      } else if (mode === 'PAUSED') {
        this.els.pauseLevelInfo.textContent = `Level ${state.level.id} · ${state.level.name}`;
        this.els.screenPause.classList.remove('hidden');
      } else if (mode === 'LEVEL_COMPLETE') {
        this.recordWinAndShowComplete(state.lastResult, false);
      } else if (mode === 'VICTORY') {
        this.recordWinAndShowComplete(state.lastResult, true);
      } else if (mode === 'GAME_OVER') {
        const pct = this.computeProgressPct(state);
        this.els.gameOverReason.textContent = state.gameOverReason || 'Expedition halted.';
        this.els.goProgress.textContent = `${pct}%`;
        this.els.goScore.textContent = Math.round(state.score).toLocaleString();
        this.els.screenGameOver.classList.remove('hidden');
      }
    },

    setupLevelHud(state) {
      const lvl = state.level;
      this.els.hudLevelLabel.textContent = `LVL ${lvl.id} · ${lvl.name}`;
      this.els.hudProgressLabel.textContent = lvl.isBoss ? 'BOSS CORE SYNC' : 'FJORD PROGRESS';
      this.els.hudHintText.textContent = lvl.hint || '';
      this.els.btnSwitchTarget.classList.toggle('hidden', state.rotors.length <= 1);
      this.buildRotorChips(state);
    },

    buildRotorChips(state) {
      const container = this.els.rotorTargetsContainer;
      container.innerHTML = '';
      state.rotors.forEach((rot, idx) => {
        const chip = document.createElement('button');
        chip.className = 'rotor-chip';
        chip.dataset.idx = idx;
        chip.innerHTML = `
          <span class="rotor-chip-badge">R${idx + 1}</span>
          <div class="rotor-chip-info">
            <strong>ROTOR ${idx + 1}</strong>
            <small>SYNCED</small>
          </div>
        `;
        chip.addEventListener('click', () => {
          window.GFC.Audio.unlockAndStartMusic();
          // Clicking chip flips if already selected or misaligned, otherwise selects
          if (state.selectedRotor === idx || !rot.aligned) {
            window.GFC.Engine.selectRotor(idx);
            window.GFC.Engine.flipRotor(idx);
          } else {
            window.GFC.Engine.selectRotor(idx);
          }
        });
        container.appendChild(chip);
      });
    },

    computeProgressPct(state) {
      if (!state.level || !state.player) return 0;
      if (state.level.isBoss) {
        return Math.max(0, Math.min(100, Math.round(state.bossCharge || 0)));
      }
      const startX = 150;
      const endX = state.level.length - 135;
      return Math.max(0, Math.min(100, Math.round(((state.player.x - startX) / (endX - startX)) * 100)));
    },

    onHudTick(state) {
      if (state.mode !== 'PLAYING') return;

      // Progress
      const pct = this.computeProgressPct(state);
      this.els.hudProgressPct.textContent = `${pct}%`;
      this.els.hudProgressFill.style.width = `${pct}%`;

      // Batteries
      const batA = Math.round(state.batteryA);
      const batB = Math.round(state.batteryB);
      this.els.hudBatAPct.textContent = `${batA}%`;
      this.els.hudBatAFill.style.width = `${state.batteryA}%`;
      this.els.batteryACard.className = `battery-card${batA < 20 ? ' critical' : (batA < 40 ? ' warning' : '')}`;

      this.els.hudBatBPct.textContent = `${batB}%`;
      this.els.hudBatBFill.style.width = `${state.batteryB}%`;
      this.els.batteryBCard.className = `battery-card${batB < 20 ? ' critical' : (batB < 40 ? ' warning' : '')}`;

      // Rotor Speed & DC
      const avgRpm = state.rotors.reduce((acc, r) => acc + r.rpm, 0) / Math.max(1, state.rotors.length);
      this.els.hudRotorSpeed.textContent = `${Math.round(avgRpm)} RPM`;

      this.els.hudDcStatus.className = `dc-pill ${state.dcConnected ? 'connected' : 'disconnected'}`;
      this.els.hudDcText.textContent = state.dcConnected ? 'DC CONNECTED' : 'DC INTERRUPTED';

      // Score, Timer, Crystals
      this.els.hudScore.textContent = Math.round(state.score).toLocaleString();
      const totalSec = Math.ceil(state.timer);
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      this.els.hudTimer.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      this.els.timerPill.classList.toggle('timer-low', totalSec <= 15);
      this.els.hudCrystals.textContent = String(state.crystalCount);

      // Update Rotor Target Chips & Urgent Flip indicator
      const chips = this.els.rotorTargetsContainer.children;
      let selectedMisaligned = false;
      for (let i = 0; i < state.rotors.length; i++) {
        const rot = state.rotors[i];
        const chip = chips[i];
        if (!chip) continue;
        const isSel = state.selectedRotor === i;
        if (isSel && !rot.aligned) selectedMisaligned = true;
        chip.className = `rotor-chip${isSel ? ' selected' : ''}${rot.aligned ? '' : ' misaligned'}`;
        const small = chip.querySelector('small');
        if (small) small.textContent = rot.aligned ? 'DC OK' : 'FLIP NOW!';
      }

      const anyMisaligned = state.rotors.some((r) => !r.aligned);
      this.els.btnFlipBrush.classList.toggle('urgent', selectedMisaligned || anyMisaligned);
    },

    recordWinAndShowComplete(res, isVictory) {
      if (!res) return;
      const lvlId = res.levelId;
      if (lvlId >= this.save.unlockedLevel && lvlId < window.GFC.Levels.COUNT) {
        this.save.unlockedLevel = lvlId + 1;
      }
      this.save.stars[lvlId] = Math.max(this.save.stars[lvlId] || 0, res.stars);
      this.save.scores[lvlId] = Math.max(this.save.scores[lvlId] || 0, res.totalScore);
      this.persistSave();
      this.refreshMenuStats();

      const starStr = [1, 2, 3].map((n) => (n <= res.stars ? '★' : '☆')).join(' ');
      if (isVictory) {
        const stats = this.getStatsSummary();
        this.els.victoryStars.textContent = starStr;
        this.els.vicScore.textContent = res.totalScore.toLocaleString();
        this.els.vicTotalStars.textContent = `${stats.totalStars} / ${stats.maxStars} ★`;
        this.els.vicCompletion.textContent = `${stats.completionPct}%`;
        this.els.screenVictory.classList.remove('hidden');
      } else {
        this.els.completeTitle.textContent = `LEVEL ${lvlId} COMPLETE!`;
        this.els.completeStars.textContent = starStr;
        this.els.compScoreBase.textContent = res.baseScore.toLocaleString();
        this.els.compScoreTime.textContent = `+${res.timeBonus.toLocaleString()}`;
        this.els.compScoreCrystals.textContent = `+${res.crystalBonus.toLocaleString()}`;
        this.els.compScoreTotal.textContent = res.totalScore.toLocaleString();
        this.els.btnNextLevel.classList.toggle('hidden', lvlId >= window.GFC.Levels.COUNT);
        this.els.screenComplete.classList.remove('hidden');
      }
    }
  };

  window.GFC.UI = UI;
})();
