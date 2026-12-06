(function () {
  window.GFC = window.GFC || {};

  const AudioSystem = {
    ctx: null,
    masterGain: null,
    musicGain: null,
    sfxGain: null,
    rotorOsc: null,
    rotorGain: null,
    enabled: true,
    unlocked: false,
    musicTimer: null,
    musicStep: 0,
    lastBatWarnTime: 0,

    // C# minor / Arctic crystalline pentatonic scale frequencies
    scale: [277.18, 329.63, 369.99, 415.30, 493.88, 554.37, 659.25, 739.99],
    bassNotes: [138.59, 110.00, 123.47, 103.83],

    init(soundEnabled) {
      this.enabled = soundEnabled !== false;
    },

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.enabled ? 0.85 : 0;
        this.masterGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.22;
        this.musicGain.connect(this.masterGain);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.65;
        this.sfxGain.connect(this.masterGain);
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
      return true;
    },

    unlockAndStartMusic() {
      if (!this.ensureContext()) return;
      if (!this.musicTimer) {
        this.startMusicLoop();
      }
    },

    setEnabled(val) {
      this.enabled = !!val;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.enabled ? 0.85 : 0, this.ctx.currentTime, 0.04);
      }
      if (!this.enabled) {
        this.setRotorHum(0, false);
      }
    },

    startMusicLoop() {
      if (this.musicTimer) return;
      // Gentle Arctic crystalline ambient sequencer
      this.musicTimer = window.setInterval(() => {
        if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        const step = this.musicStep % 16;

        // Soft sub pad every 4 steps
        if (step % 4 === 0) {
          const bassFreq = this.bassNotes[Math.floor(step / 4) % this.bassNotes.length];
          this._playTone(bassFreq, 'sine', 1.45, 0.16, this.musicGain, now, 0.25);
        }

        // Sparkling ice bell arpeggio
        const pattern = [0, 2, 4, 5, 3, 4, 6, 4, 1, 3, 5, 7, 4, 2, 3, 0];
        if (step % 2 === 0 || (step % 4 === 3)) {
          const note = this.scale[pattern[step]];
          this._playTone(note, 'triangle', 0.55, 0.08, this.musicGain, now, 0.02);
        }

        this.musicStep++;
      }, 360);
    },

    _playTone(freq, type, duration, volume, dest, startTime, attack = 0.01) {
      if (!this.ctx || !dest) return;
      const t = startTime || this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(volume, t + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    },

    setRotorHum(rpmRatio, connected) {
      if (!this.enabled || !this.unlocked || !this.ctx || this.ctx.state !== 'running') {
        if (this.rotorGain && this.ctx) {
          this.rotorGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
        }
        return;
      }

      if (!this.rotorOsc) {
        this.rotorOsc = this.ctx.createOscillator();
        this.rotorGain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;

        this.rotorOsc.type = 'sawtooth';
        this.rotorOsc.frequency.value = 75;
        this.rotorGain.gain.value = 0;

        this.rotorOsc.connect(filter);
        filter.connect(this.rotorGain);
        this.rotorGain.connect(this.sfxGain);
        this.rotorOsc.start();
      }

      const now = this.ctx.currentTime;
      if (rpmRatio <= 0.02) {
        this.rotorGain.gain.setTargetAtTime(0, now, 0.06);
      } else {
        const targetFreq = 65 + rpmRatio * 115 + (connected ? 18 : -12);
        const targetVol = connected ? 0.055 : 0.032;
        this.rotorOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
        this.rotorGain.gain.setTargetAtTime(targetVol, now, 0.08);
      }
    },

    playButton() {
      if (!this.enabled || !this.ensureContext()) return;
      const now = this.ctx.currentTime;
      this._playTone(580, 'sine', 0.07, 0.14, this.sfxGain, now, 0.005);
      this._playTone(840, 'triangle', 0.06, 0.09, this.sfxGain, now + 0.025, 0.005);
    },

    playConnect(perfect) {
      if (!this.enabled || !this.ensureContext()) return;
      const now = this.ctx.currentTime;
      this._playTone(523.25, 'triangle', 0.14, 0.22, this.sfxGain, now, 0.006);
      this._playTone(783.99, 'sine', 0.18, 0.2, this.sfxGain, now + 0.045, 0.006);
      if (perfect) {
        this._playTone(1046.5, 'sine', 0.24, 0.2, this.sfxGain, now + 0.09, 0.006);
      }
    },

    playDisconnect() {
      if (!this.enabled || !this.ensureContext()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.22);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.25);
    },

    playBrushFlip() {
      if (!this.enabled || !this.ensureContext()) return;
      const now = this.ctx.currentTime;
      this._playTone(420, 'square', 0.05, 0.08, this.sfxGain, now, 0.003);
    },

    playSwitchTarget() {
      if (!this.enabled || !this.ensureContext()) return;
      const now = this.ctx.currentTime;
      this._playTone(660, 'sine', 0.07, 0.12, this.sfxGain, now, 0.004);
    },

    playCrystal(isPowerup) {
      if (!this.enabled || !this.ensureContext()) return;
      const now = this.ctx.currentTime;
      this._playTone(659.25, 'sine', 0.14, 0.2, this.sfxGain, now, 0.005);
      this._playTone(880.0, 'triangle', 0.18, 0.18, this.sfxGain, now + 0.05, 0.005);
      if (isPowerup) {
        this._playTone(1174.66, 'sine', 0.24, 0.22, this.sfxGain, now + 0.1, 0.005);
      }
    },

    playDash() {
      if (!this.enabled || !this.ensureContext()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.18);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.24);
    },

    playCollision() {
      if (!this.enabled || !this.ensureContext()) return;
      const now = this.ctx.currentTime;
      // Low thud
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
      gain.gain.setValueAtTime(0.38, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.32);

      // Ice crackle noise burst
      const bufferSize = this.ctx.sampleRate * 0.18;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      const nGain = this.ctx.createGain();
      nGain.gain.value = 0.28;
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxGain);
      noise.start(now);
    },

    playBatteryWarning() {
      if (!this.enabled || !this.ensureContext()) return;
      const nowMs = performance.now();
      if (nowMs - this.lastBatWarnTime < 1900) return;
      this.lastBatWarnTime = nowMs;

      const now = this.ctx.currentTime;
      this._playTone(920, 'square', 0.08, 0.09, this.sfxGain, now, 0.004);
      this._playTone(920, 'square', 0.08, 0.09, this.sfxGain, now + 0.12, 0.004);
    },

    playLevelComplete(isBoss) {
      if (!this.enabled || !this.ensureContext()) return;
      const now = this.ctx.currentTime;
      const notes = isBoss
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : [440, 554.37, 659.25, 880];
      notes.forEach((n, idx) => {
        this._playTone(n, 'triangle', 0.35, 0.22, this.sfxGain, now + idx * 0.09, 0.01);
      });
    },

    playGameOver() {
      if (!this.enabled || !this.ensureContext()) return;
      const now = this.ctx.currentTime;
      const notes = [330, 293.66, 246.94, 196];
      notes.forEach((n, idx) => {
        this._playTone(n, 'sawtooth', 0.28, 0.13, this.sfxGain, now + idx * 0.12, 0.01);
      });
    }
  };

  window.GFC.Audio = AudioSystem;
})();
