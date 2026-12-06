(function () {
  window.GFC = window.GFC || {};

  const Engine = {
    state: {
      mode: 'MENU', // MENU, LEVEL_SELECT, TUTORIAL, PLAYING, PAUSED, LEVEL_COMPLETE, GAME_OVER, VICTORY
      levelNum: 1,
      level: null,
      player: null,
      rotors: [],
      selectedRotor: 0,
      batteryA: 100,
      batteryB: 100,
      dcConnected: true,
      dcUptime: 0,
      dcTotalTime: 0,
      score: 0,
      crystalCount: 0,
      timer: 0,
      cameraX: 0,
      bossCharge: 0,
      fallingShards: [],
      fallingSpawnTimer: 0,
      particles: [],
      floatingTexts: [],
      shake: 0,
      elapsedTotal: 0
    },

    keys: {},
    touchDirs: { up: false, down: false, left: false, right: false },
    pointerSteer: { active: false, worldX: 0, worldY: 0, screenX: 0, screenY: 0 },
    lastFrameTime: 0,
    rafId: null,
    onStateChange: null,
    onHudTick: null,

    init(callbacks) {
      this.onStateChange = callbacks.onStateChange || function () {};
      this.onHudTick = callbacks.onHudTick || function () {};

      // Demo background level for animated Menu backdrop
      this.state.level = window.GFC.Levels.getLevelConfig(1);
      this.bindInputs();
      this.lastFrameTime = performance.now();
      this.loop(this.lastFrameTime);
    },

    bindInputs() {
      window.addEventListener('keydown', (e) => {
        const code = e.code;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
          if (this.state.mode === 'PLAYING') e.preventDefault();
        }
        this.keys[code] = true;

        if (this.state.mode === 'PLAYING') {
          window.GFC.Audio.unlockAndStartMusic();
          if (code === 'KeyE') {
            this.flipSelectedRotor();
          } else if (code === 'KeyQ') {
            this.switchTargetRotor();
          } else if (code === 'Space') {
            this.triggerDash();
          } else if (code === 'KeyP' || code === 'Escape') {
            this.pauseGame();
          } else if (code === 'KeyR') {
            this.startLevel(this.state.levelNum);
          }
        } else if (this.state.mode === 'PAUSED') {
          if (code === 'KeyP' || code === 'Escape') {
            this.resumeGame();
          } else if (code === 'KeyR') {
            this.startLevel(this.state.levelNum);
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      window.addEventListener('resize', () => {
        window.GFC.Renderer.resize();
      });

      const canvas = window.GFC.Renderer.canvas;
      canvas.addEventListener('pointerdown', (e) => {
        if (this.state.mode !== 'PLAYING') return;
        window.GFC.Audio.unlockAndStartMusic();

        const pt = window.GFC.Renderer.screenToLogical(e.clientX, e.clientY);

        // 1. Check clickable Canvas Rotor Dials first
        for (const dial of window.GFC.Renderer.clickableRotors) {
          const dist = Math.hypot(pt.x - dial.x, pt.y - dial.y);
          if (dist <= dial.r + 6) {
            this.state.selectedRotor = dial.index;
            this.flipRotor(dial.index);
            return;
          }
        }

        // 2. Check clicking Boss Dynamo connection nodes directly in world space
        if (this.state.level && this.state.level.isBoss && this.state.level.boss) {
          const boss = this.state.level.boss;
          const worldX = pt.x + this.state.cameraX;
          const worldY = pt.y;
          for (let i = 0; i < this.state.rotors.length; i++) {
            const ang = (i / this.state.rotors.length) * Math.PI * 2 - Math.PI / 2;
            const nx = boss.x + Math.cos(ang) * (boss.radius + 5);
            const ny = boss.y + Math.sin(ang) * (boss.radius + 5);
            if (Math.hypot(worldX - nx, worldY - ny) <= 28) {
              this.state.selectedRotor = i;
              this.flipRotor(i);
              return;
            }
          }
        }

        // 3. Check clicking onboard player rotor directly -> flips active rotor!
        if (this.state.player) {
          const worldX = pt.x + this.state.cameraX;
          const worldY = pt.y;
          if (Math.hypot(worldX - this.state.player.x, worldY - this.state.player.y) <= 32) {
            this.flipSelectedRotor();
            return;
          }
        }

        // 4. Otherwise enable smooth mouse drag-to-steer in fjord
        this.pointerSteer.active = true;
        this.pointerSteer.screenX = pt.x;
        this.pointerSteer.screenY = pt.y;
      });

      window.addEventListener('pointermove', (e) => {
        if (!this.pointerSteer.active) return;
        const pt = window.GFC.Renderer.screenToLogical(e.clientX, e.clientY);
        this.pointerSteer.screenX = pt.x;
        this.pointerSteer.screenY = pt.y;
      });

      window.addEventListener('pointerup', () => {
        this.pointerSteer.active = false;
      });
    },

    setMode(mode) {
      this.state.mode = mode;
      if (mode !== 'PLAYING') {
        window.GFC.Audio.setRotorHum(0, false);
        this.pointerSteer.active = false;
      }
      this.onStateChange(mode, this.state);
    },

    startLevel(levelNum) {
      const cfg = window.GFC.Levels.getLevelConfig(levelNum);
      this.state.levelNum = cfg.id;
      this.state.level = cfg;
      this.state.batteryA = 100;
      this.state.batteryB = 100;
      this.state.score = 0;
      this.state.crystalCount = 0;
      this.state.timer = cfg.timeLimit;
      this.state.cameraX = 0;
      this.state.bossCharge = 0;
      this.state.dcUptime = 0;
      this.state.dcTotalTime = 0;
      this.state.fallingShards = [];
      this.state.fallingSpawnTimer = 1.2;
      this.state.particles = [];
      this.state.floatingTexts = [];
      this.state.shake = 0;
      this.state.selectedRotor = 0;

      this.state.player = {
        x: cfg.isBoss ? 180 : 150,
        y: 320,
        vx: 0,
        vy: 0,
        r: 20,
        dashTimer: 0,
        dashCooldown: 0,
        invulnTimer: 0,
        shieldTimer: 0
      };

      // Initialize Rotor Commutators
      this.state.rotors = [];
      for (let i = 0; i < cfg.rotors; i++) {
        this.state.rotors.push({
          id: i,
          angle: i * 1.1,
          rpm: cfg.baseRpm,
          fieldPolarity: 1,
          brushPolarity: 1,
          aligned: true,
          shiftTimer: cfg.cycleSec * (0.65 + i * 0.42),
          justShiftedAt: -10
        });
      }
      this.state.dcConnected = true;

      window.GFC.Audio.unlockAndStartMusic();
      this.setMode('PLAYING');
      this.onHudTick(this.state);
    },

    pauseGame() {
      if (this.state.mode === 'PLAYING') {
        window.GFC.Audio.playButton();
        this.setMode('PAUSED');
      }
    },

    resumeGame() {
      if (this.state.mode === 'PAUSED') {
        window.GFC.Audio.playButton();
        this.setMode('PLAYING');
      }
    },

    switchTargetRotor() {
      const count = this.state.rotors.length;
      if (count <= 1) return;
      this.state.selectedRotor = (this.state.selectedRotor + 1) % count;
      window.GFC.Audio.playSwitchTarget();
      this.onHudTick(this.state);
    },

    selectRotor(idx) {
      if (idx >= 0 && idx < this.state.rotors.length) {
        this.state.selectedRotor = idx;
        window.GFC.Audio.playSwitchTarget();
        this.onHudTick(this.state);
      }
    },

    flipSelectedRotor() {
      this.flipRotor(this.state.selectedRotor);
    },

    flipRotor(idx) {
      const rot = this.state.rotors[idx];
      if (!rot || this.state.mode !== 'PLAYING') return;

      rot.brushPolarity *= -1;
      rot.aligned = rot.brushPolarity === rot.fieldPolarity;
      window.GFC.Audio.playBrushFlip();

      const p = this.state.player;
      if (rot.aligned) {
        const sinceShift = this.state.elapsedTotal - rot.justShiftedAt;
        const isPerfect = sinceShift >= 0 && sinceShift <= 1.35;
        window.GFC.Audio.playConnect(isPerfect);

        if (isPerfect) {
          this.state.score += 120;
          this.state.batteryA = Math.min(100, this.state.batteryA + 3);
          this.state.batteryB = Math.min(100, this.state.batteryB + 3);
          this.addFloatingText(p.x, p.y - 32, 'PERFECT SYNC! +120', '#38f2a8');
        } else {
          this.state.score += 45;
          this.addFloatingText(p.x, p.y - 28, `R${idx + 1} DC LOCKED`, '#38e8ff');
        }
        this.spawnBurst(p.x, p.y, '#38f2a8', 12);
      } else {
        window.GFC.Audio.playDisconnect();
        this.addFloatingText(p.x, p.y - 28, `R${idx + 1} OUT OF PHASE`, '#ff6b8b');
        this.spawnBurst(p.x, p.y, '#ff5777', 8);
      }

      this.recomputeDcStatus();
      this.onHudTick(this.state);
    },

    triggerDash() {
      const p = this.state.player;
      if (!p || this.state.mode !== 'PLAYING') return;
      if (p.dashCooldown > 0 || p.dashTimer > 0) return;

      if (this.state.batteryA < 8) {
        this.addFloatingText(p.x, p.y - 28, 'LOW BATTERY A!', '#ff8ca1');
        window.GFC.Audio.playBatteryWarning();
        return;
      }

      this.state.batteryA = Math.max(0, this.state.batteryA - 8.5);
      p.dashTimer = 0.32;
      p.dashCooldown = 0.78;
      window.GFC.Audio.playDash();
      this.spawnBurst(p.x - 16, p.y, '#38e8ff', 14);
    },

    recomputeDcStatus() {
      const allAligned = this.state.rotors.every((r) => r.aligned);
      this.state.dcConnected = allAligned;
    },

    loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;

      this.state.elapsedTotal += dt;
      window.GFC.Renderer.updateSnow(dt);

      if (this.state.mode === 'PLAYING') {
        this.updateGameplay(dt);
        this.onHudTick(this.state);
      } else if (this.state.mode === 'MENU' || this.state.mode === 'LEVEL_SELECT') {
        // Gentle idle camera pan on menu background
        this.state.cameraX = (this.state.elapsedTotal * 30) % 1200;
      }

      window.GFC.Renderer.render(this.state);
      this.rafId = window.requestAnimationFrame((t) => this.loop(t));
    },

    updateGameplay(dt) {
      const s = this.state;
      const lvl = s.level;
      const p = s.player;

      if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 2.5);
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.shieldTimer > 0) p.shieldTimer = Math.max(0, p.shieldTimer - dt);
      if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      if (p.dashTimer > 0) p.dashTimer = Math.max(0, p.dashTimer - dt);

      // 1. Timer countdown
      s.timer -= dt;
      if (s.timer <= 0) {
        s.timer = 0;
        this.triggerGameOver('Time expired before completing the sector.');
        return;
      }

      // 2. Update Rotors & Magnetic Phase Shifts
      let alignedCount = 0;
      let avgRpm = 0;
      for (const rot of s.rotors) {
        rot.shiftTimer -= dt;
        if (rot.shiftTimer <= 0) {
          rot.fieldPolarity *= -1;
          rot.aligned = rot.brushPolarity === rot.fieldPolarity;
          rot.justShiftedAt = s.elapsedTotal;
          rot.shiftTimer = lvl.cycleSec * (0.9 + Math.random() * 0.25);

          if (!rot.aligned) {
            window.GFC.Audio.playDisconnect();
          }
        }

        if (rot.aligned) alignedCount++;
        const batBFactor = s.batteryB > 0 ? 1 : 0.6;
        const targetRpm = lvl.baseRpm * (rot.aligned ? 1.0 : 0.52) * batBFactor;
        rot.rpm += (targetRpm - rot.rpm) * Math.min(1, dt * 6);
        rot.angle += (rot.rpm / 60) * Math.PI * 2 * 0.45 * dt;
        avgRpm += rot.rpm;
      }
      avgRpm /= Math.max(1, s.rotors.length);
      this.recomputeDcStatus();

      // Track DC Uptime & passive score
      s.dcTotalTime += dt;
      if (s.dcConnected) {
        s.dcUptime += dt;
        s.score += dt * 18;
      } else if (alignedCount > 0) {
        s.score += dt * 6;
      }

      // Update rotor hum audio
      window.GFC.Audio.setRotorHum(Math.min(1, avgRpm / 340), s.dcConnected);

      // 3. Player Movement Input
      let ix = 0;
      let iy = 0;
      if (this.keys['ArrowLeft'] || this.keys['KeyA'] || this.touchDirs.left) ix -= 1;
      if (this.keys['ArrowRight'] || this.keys['KeyD'] || this.touchDirs.right) ix += 1;
      if (this.keys['ArrowUp'] || this.keys['KeyW'] || this.touchDirs.up) iy -= 1;
      if (this.keys['ArrowDown'] || this.keys['KeyS'] || this.touchDirs.down) iy += 1;

      if (ix === 0 && iy === 0 && this.pointerSteer.active) {
        const targetWX = this.pointerSteer.screenX + s.cameraX;
        const targetWY = this.pointerSteer.screenY;
        const dx = targetWX - p.x;
        const dy = targetWY - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 14) {
          ix = dx / d;
          iy = dy / d;
        }
      } else if (ix !== 0 || iy !== 0) {
        const mag = Math.hypot(ix, iy);
        ix /= mag;
        iy /= mag;
      }

      const alignRatio = alignedCount / Math.max(1, s.rotors.length);
      const dcSpeedMult = 0.56 + 0.44 * alignRatio;
      const batAMult = s.batteryA > 0 ? 1.0 : 0.62;
      const baseMaxSpeed = p.dashTimer > 0 ? 590 : 275 * dcSpeedMult * batAMult;

      if (p.dashTimer > 0) {
        const dashDirX = ix !== 0 || iy !== 0 ? ix : 1;
        const dashDirY = ix !== 0 || iy !== 0 ? iy : 0;
        p.vx = dashDirX * baseMaxSpeed;
        p.vy = dashDirY * baseMaxSpeed;
        if (Math.random() < 0.7) {
          s.particles.push({
            x: p.x - 16,
            y: p.y + (Math.random() - 0.5) * 12,
            vx: -70,
            vy: (Math.random() - 0.5) * 30,
            r: 3 + Math.random() * 2,
            life: 0.25,
            maxLife: 0.25,
            color: '#5ceeff'
          });
        }
      } else {
        const accel = 1450;
        p.vx += ix * accel * dt;
        p.vy += iy * accel * dt;

        // Smooth water drag
        const drag = Math.exp(-5.5 * dt);
        p.vx *= drag;
        p.vy *= drag;

        const spd = Math.hypot(p.vx, p.vy);
        if (spd > baseMaxSpeed) {
          p.vx = (p.vx / spd) * baseMaxSpeed;
          p.vy = (p.vy / spd) * baseMaxSpeed;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Wake bubbles when moving
      if (Math.hypot(p.vx, p.vy) > 45 && Math.random() < 0.35) {
        s.particles.push({
          x: p.x - 20,
          y: p.y + (Math.random() - 0.5) * 14,
          vx: -35,
          vy: (Math.random() - 0.5) * 18,
          r: 2 + Math.random() * 2,
          life: 0.35,
          maxLife: 0.35,
          color: 'rgba(180, 244, 255, 0.7)'
        });
      }

      // Clamp to Fjord Channel Bounds
      const maxX = lvl.isBoss ? 1280 : lvl.length - 60;
      p.x = Math.max(40, Math.min(maxX, p.x));
      p.y = Math.max(lvl.channelTop + p.r + 4, Math.min(lvl.channelBottom - p.r - 4, p.y));

      // Camera Tracking
      if (lvl.isBoss) {
        const targetCam = Math.max(0, Math.min(lvl.length - 1120, p.x - 360));
        s.cameraX += (targetCam - s.cameraX) * Math.min(1, dt * 5);
      } else {
        const targetCam = Math.max(0, Math.min(lvl.length - 1120, p.x - 320));
        s.cameraX += (targetCam - s.cameraX) * Math.min(1, dt * 6);
      }

      // 4. Battery Drain
      const isMoving = Math.hypot(p.vx, p.vy) > 35;
      const drainRateA = lvl.drainA * (isMoving ? 1.15 : 0.65) * (s.dcConnected ? 1.0 : 1.35);
      const drainRateB = lvl.drainB * (s.dcConnected ? 0.95 : 1.75);

      s.batteryA = Math.max(0, s.batteryA - drainRateA * dt);
      s.batteryB = Math.max(0, s.batteryB - drainRateB * dt);

      if ((s.batteryA > 0 && s.batteryA < 20) || (s.batteryB > 0 && s.batteryB < 20)) {
        window.GFC.Audio.playBatteryWarning();
      }

      if (s.batteryA <= 0 && s.batteryB <= 0) {
        this.triggerGameOver('Both Battery A and Battery B reached 0%.');
        return;
      }

      // 5. Update Obstacles & Collisions
      this.updateWallsCollision();
      this.updateIcebergs(dt);
      this.updateSpinners(dt);
      this.updateFallingShards(dt);
      this.updatePickups(dt);

      // Boss Dynamo Collision & Charging
      if (lvl.isBoss && lvl.boss) {
        const b = lvl.boss;
        const dBoss = Math.hypot(p.x - b.x, p.y - b.y);
        if (dBoss < b.radius + p.r) {
          const nx = (p.x - b.x) / (dBoss || 1);
          const ny = (p.y - b.y) / (dBoss || 1);
          p.x = b.x + nx * (b.radius + p.r + 2);
          p.y = b.y + ny * (b.radius + p.r + 2);
        }

        // Charge Boss Core based on aligned rotors!
        if (alignedCount > 0) {
          const proximityBoost = dBoss < 270 ? 1.35 : 1.0;
          s.bossCharge = Math.min(100, s.bossCharge + alignedCount * b.chargeRatePerRotor * proximityBoost * dt);
          if (Math.random() < 0.25) {
            s.particles.push({
              x: p.x + (b.x - p.x) * Math.random(),
              y: p.y + (b.y - p.y) * Math.random(),
              vx: 0,
              vy: 0,
              r: 2.5,
              life: 0.2,
              maxLife: 0.2,
              color: '#38f2a8'
            });
          }
        }

        if (s.bossCharge >= 100) {
          this.triggerLevelComplete();
          return;
        }
      } else {
        // Regular levels 1-9 Destination Beacon
        const gateX = lvl.length - 135;
        if (p.x >= gateX) {
          this.triggerLevelComplete();
          return;
        }
      }

      // 6. Particles & Floating Texts
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }

      for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
        const ft = s.floatingTexts[i];
        ft.y -= 28 * dt;
        ft.life -= dt;
        if (ft.life <= 0) s.floatingTexts.splice(i, 1);
      }
    },

    updateWallsCollision() {
      const p = this.state.player;
      const walls = this.state.level.walls || [];
      for (const w of walls) {
        const closestX = Math.max(w.x, Math.min(p.x, w.x + w.w));
        const closestY = Math.max(w.y, Math.min(p.y, w.y + w.h));
        const dx = p.x - closestX;
        const dy = p.y - closestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < p.r * p.r) {
          const dist = Math.sqrt(distSq) || 0.001;
          const overlap = p.r - dist;
          p.x += (dx / dist) * overlap;
          p.y += (dy / dist) * overlap;
          // Bounce velocity slightly
          if (Math.abs(dx) > Math.abs(dy)) p.vx *= -0.3;
          else p.vy *= -0.3;
        }
      }
    },

    updateIcebergs(dt) {
      const p = this.state.player;
      const bergs = this.state.level.icebergs || [];
      for (const b of bergs) {
        b.x += (b.vx || 0) * dt;
        b.y += (b.vy || 0) * dt;

        if (b.minX !== undefined && b.x < b.minX) { b.x = b.minX; b.vx = Math.abs(b.vx); }
        if (b.maxX !== undefined && b.x > b.maxX) { b.x = b.maxX; b.vx = -Math.abs(b.vx); }
        if (b.minY !== undefined && b.y < b.minY) { b.y = b.minY; b.vy = Math.abs(b.vy); }
        if (b.maxY !== undefined && b.y > b.maxY) { b.y = b.maxY; b.vy = -Math.abs(b.vy); }

        const dx = p.x - b.x;
        const dy = p.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < p.r + b.r - 3) {
          // Push out cleanly
          const nx = dx / (dist || 1);
          const ny = dy / (dist || 1);
          p.x = b.x + nx * (p.r + b.r);
          p.y = b.y + ny * (p.r + b.r);
          this.handleHazardImpact(nx, ny, 'ICEBERG IMPACT!');
        }
      }
    },

    updateSpinners(dt) {
      const p = this.state.player;
      const spinners = this.state.level.spinners || [];
      for (const sp of spinners) {
        sp.angle += sp.speed * dt;
        for (let i = 0; i < sp.blades; i++) {
          const ang = sp.angle + (i / sp.blades) * Math.PI * 2;
          const x2 = sp.x + Math.cos(ang) * sp.len;
          const y2 = sp.y + Math.sin(ang) * sp.len;

          // Distance from player to blade segment
          const vx = x2 - sp.x;
          const vy = y2 - sp.y;
          const lenSq = vx * vx + vy * vy;
          const t = Math.max(0, Math.min(1, ((p.x - sp.x) * vx + (p.y - sp.y) * vy) / lenSq));
          const projX = sp.x + t * vx;
          const projY = sp.y + t * vy;
          const dist = Math.hypot(p.x - projX, p.y - projY);

          if (dist < p.r + 6) {
            const nx = (p.x - projX) / (dist || 1);
            const ny = (p.y - projY) / (dist || 1);
            this.handleHazardImpact(nx, ny, 'BLADE SHOCK!');
          }
        }
      }
    },

    updateFallingShards(dt) {
      const s = this.state;
      const lvl = s.level;
      if (!lvl.fallingRate || lvl.fallingRate <= 0) return;

      s.fallingSpawnTimer -= dt;
      if (s.fallingSpawnTimer <= 0) {
        s.fallingSpawnTimer = lvl.fallingRate * (0.8 + Math.random() * 0.4);
        const spawnX = lvl.isBoss
          ? 240 + Math.random() * 960
          : Math.min(lvl.length - 220, s.player.x + 140 + Math.random() * 440);
        const spawnY = lvl.channelTop + 55 + Math.random() * (lvl.channelBottom - lvl.channelTop - 110);

        s.fallingShards.push({
          x: spawnX,
          y: spawnY,
          r: 34,
          progress: 0,
          duration: 1.35
        });
      }

      for (let i = s.fallingShards.length - 1; i >= 0; i--) {
        const f = s.fallingShards[i];
        f.progress += dt / f.duration;
        if (f.progress >= 1) {
          // Impact!
          this.spawnBurst(f.x, f.y, '#c8f6ff', 14);
          const dist = Math.hypot(s.player.x - f.x, s.player.y - f.y);
          if (dist < f.r + s.player.r) {
            const nx = (s.player.x - f.x) / (dist || 1);
            const ny = (s.player.y - f.y) / (dist || 1);
            this.handleHazardImpact(nx, ny, 'FALLING ICE!');
          }
          s.fallingShards.splice(i, 1);
        }
      }
    },

    updatePickups(dt) {
      const s = this.state;
      const p = s.player;
      const checkList = (items, isPowerup) => {
        if (!items) return;
        for (const item of items) {
          if (item.collected) {
            if (s.level.isBoss && item.respawnTimer !== undefined) {
              item.respawnTimer -= dt;
              if (item.respawnTimer <= 0) {
                item.collected = false;
                this.spawnBurst(item.x, item.y, '#38e8ff', 8);
              }
            }
            continue;
          }

          if (Math.hypot(p.x - item.x, p.y - item.y) < p.r + (isPowerup ? 20 : 16)) {
            item.collected = true;
            if (s.level.isBoss) item.respawnTimer = 11.5;

            s.crystalCount++;
            window.GFC.Audio.playCrystal(isPowerup);

            if (isPowerup) {
              s.batteryA = Math.min(100, s.batteryA + 32);
              s.batteryB = Math.min(100, s.batteryB + 32);
              p.shieldTimer = 4.0;
              s.score += 300;
              this.addFloatingText(item.x, item.y - 16, 'EMERGENCY CELL +32% & SHIELD!', '#38f2a8');
              this.spawnBurst(item.x, item.y, '#38f2a8', 16);
            } else if (item.kind === 'A') {
              s.batteryA = Math.min(100, s.batteryA + 18);
              s.score += 100;
              this.addFloatingText(item.x, item.y - 14, '+18% BAT A', '#38e8ff');
              this.spawnBurst(item.x, item.y, '#38e8ff', 10);
            } else if (item.kind === 'B') {
              s.batteryB = Math.min(100, s.batteryB + 18);
              s.score += 100;
              this.addFloatingText(item.x, item.y - 14, '+18% BAT B', '#ffb84d');
              this.spawnBurst(item.x, item.y, '#ffb84d', 10);
            } else {
              s.batteryA = Math.min(100, s.batteryA + 15);
              s.batteryB = Math.min(100, s.batteryB + 15);
              s.score += 200;
              this.addFloatingText(item.x, item.y - 14, '+15% DUAL', '#d8a6ff');
              this.spawnBurst(item.x, item.y, '#d8a6ff', 12);
            }
          }
        }
      };

      checkList(s.level.crystals, false);
      checkList(s.level.powerups, true);
    },

    handleHazardImpact(nx, ny, label) {
      const s = this.state;
      const p = s.player;

      if (p.shieldTimer > 0) {
        p.shieldTimer = 0;
        p.invulnTimer = 0.7;
        p.vx = nx * 240;
        p.vy = ny * 240;
        window.GFC.Audio.playCrystal(false);
        this.addFloatingText(p.x, p.y - 26, 'SHIELD ABSORBED!', '#38f2a8');
        this.spawnBurst(p.x, p.y, '#38f2a8', 14);
        return;
      }

      if (p.invulnTimer > 0) return;

      p.invulnTimer = 0.95;
      p.vx = nx * 280;
      p.vy = ny * 280;
      s.shake = 0.85;
      s.batteryA = Math.max(0, s.batteryA - 12);
      s.batteryB = Math.max(0, s.batteryB - 12);

      // Disrupt rotor 0 brush alignment on impact
      const r0 = s.rotors[0];
      if (r0 && r0.aligned) {
        r0.fieldPolarity *= -1;
        r0.aligned = false;
        r0.justShiftedAt = s.elapsedTotal;
        this.recomputeDcStatus();
      }

      window.GFC.Audio.playCollision();
      this.spawnBurst(p.x, p.y, '#ff5777', 16);
      this.addFloatingText(p.x, p.y - 28, label, '#ff6b8b');
    },

    spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 45 + Math.random() * 120;
        this.state.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 2 + Math.random() * 2.5,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          color
        });
      }
    },

    addFloatingText(x, y, text, color) {
      this.state.floatingTexts.push({
        x,
        y,
        text,
        color,
        life: 1.0,
        maxLife: 1.0
      });
    },

    triggerLevelComplete() {
      const s = this.state;
      const lvl = s.level;
      const timeBonus = Math.round(s.timer * 15);
      const uptimeRatio = s.dcTotalTime > 0 ? s.dcUptime / s.dcTotalTime : 1;
      const uptimeBonus = Math.round(uptimeRatio * 400);
      const baseScore = Math.round(s.score) + uptimeBonus;
      const crystalBonus = s.crystalCount * 50;
      const totalScore = baseScore + timeBonus + crystalBonus;

      // 1-3 Stars evaluation
      const timeRatio = s.timer / lvl.timeLimit;
      const batAvg = (s.batteryA + s.batteryB) * 0.5;
      const perfScore = uptimeRatio * 0.45 + timeRatio * 0.35 + (batAvg / 100) * 0.2;
      let stars = 1;
      if (perfScore >= 0.42) stars = 2;
      if (perfScore >= 0.62) stars = 3;

      s.lastResult = {
        levelId: lvl.id,
        levelName: lvl.name,
        baseScore,
        timeBonus,
        crystalBonus,
        totalScore,
        stars
      };

      window.GFC.Audio.playLevelComplete(lvl.isBoss);
      if (lvl.isBoss) {
        this.setMode('VICTORY');
      } else {
        this.setMode('LEVEL_COMPLETE');
      }
    },

    triggerGameOver(reason) {
      this.state.gameOverReason = reason;
      window.GFC.Audio.playGameOver();
      this.setMode('GAME_OVER');
    }
  };

  window.GFC.Engine = Engine;
})();
