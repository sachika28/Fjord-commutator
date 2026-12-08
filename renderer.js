(function () {
  window.GFC = window.GFC || {};

  const LOGICAL_W = 1120;
  const LOGICAL_H = 640;

  const Renderer = {
    canvas: null,
    ctx: null,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    snowflakes: [],
    clickableRotors: [], // { index, x, y, r } in logical canvas coords

    init(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.initSnow();
      this.resize();
    },

    initSnow() {
      this.snowflakes = [];
      for (let i = 0; i < 95; i++) {
        this.snowflakes.push({
          x: Math.random() * LOGICAL_W,
          y: Math.random() * LOGICAL_H,
          r: 1 + Math.random() * 2.4,
          vx: -18 - Math.random() * 28,
          vy: 24 + Math.random() * 44,
          alpha: 0.25 + Math.random() * 0.6
        });
      }
    },

    resize() {
      if (!this.canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);

      const scaleX = w / LOGICAL_W;
      const scaleY = h / LOGICAL_H;
      // Cover/fit preserving aspect ratio nicely with full-bleed background
      this.scale = Math.min(scaleX, scaleY);
      this.offsetX = (w - LOGICAL_W * this.scale) * 0.5;
      this.offsetY = (h - LOGICAL_H * this.scale) * 0.5;
      this.dpr = dpr;
    },

    screenToLogical(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - this.offsetX) / this.scale,
        y: (sy - this.offsetY) / this.scale
      };
    },

    updateSnow(dt) {
      for (const s of this.snowflakes) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.x < -10) s.x = LOGICAL_W + 10;
        if (s.y > LOGICAL_H + 10) {
          s.y = -10;
          s.x = Math.random() * LOGICAL_W;
        }
      }
    },

    render(state) {
      const ctx = this.ctx;
      if (!ctx) return;

      const cw = this.canvas.width;
      const ch = this.canvas.height;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#040d1a';
      ctx.fillRect(0, 0, cw, ch);

      // Transform into logical 1120x640 coordinates
      const dpr = this.dpr || 1;
      ctx.setTransform(
        this.scale * dpr,
        0,
        0,
        this.scale * dpr,
        this.offsetX * dpr,
        this.offsetY * dpr
      );

      // Apply camera shake if active
      let shakeX = 0;
      let shakeY = 0;
      if (state.shake > 0) {
        shakeX = (Math.random() - 0.5) * state.shake * 14;
        shakeY = (Math.random() - 0.5) * state.shake * 14;
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, LOGICAL_W, LOGICAL_H);
      ctx.clip();
      ctx.translate(shakeX, shakeY);

      const camX = state.cameraX || 0;
      const time = state.elapsedTotal || 0;

      // 1. Arctic Sky + Aurora
      this.drawSkyAndAurora(ctx, time);

      // 2. Parallax Mountains
      if (state.level && state.level.mountains) {
        this.drawMountains(ctx, state.level.mountains, camX);
      }

      // 3. Fjord Water & Ice Banks
      this.drawFjordWater(ctx, camX, time, state.level);

      // 4. World Objects (Walls, Gate, Boss, Icebergs, Spinners, Crystals, Player, Particles)
      if (state.level) {
        ctx.save();
        ctx.translate(-camX, 0);

        this.drawWalls(ctx, state.level.walls);
        if (state.level.isBoss) {
          this.drawBossDynamo(ctx, state, time);
        } else {
          this.drawDestinationGate(ctx, state, time);
        }

        this.drawCrystals(ctx, state.level.crystals, time, false);
        this.drawCrystals(ctx, state.level.powerups, time, true);
        this.drawIcebergs(ctx, state.level.icebergs, time);
        this.drawSpinners(ctx, state.level.spinners);
        this.drawFallingShards(ctx, state.fallingShards || [], time);

        if (state.player) {
          this.drawPlayer(ctx, state, time);
        }

        this.drawParticles(ctx, state.particles || []);
        this.drawFloatingTexts(ctx, state.floatingTexts || []);

        if (state.level.isBoss) {
          this.drawBossLabel(ctx, state);
        }

        ctx.restore();
      }

      // 5. Snowfall overlay
      this.drawSnow(ctx);

      // 6. Interactive Canvas Rotor Alignment Dials (clickable with mouse!)
      this.clickableRotors = [];
      if (state.rotors && state.rotors.length > 0 && state.mode === 'PLAYING') {
        this.drawRotorHudDials(ctx, state, time);
      }

      ctx.restore();
      ctx.restore();
    },

    drawSkyAndAurora(ctx, time) {
      const grad = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      grad.addColorStop(0, '#041022');
      grad.addColorStop(0.28, '#0b2744');
      grad.addColorStop(0.65, '#0e365c');
      grad.addColorStop(1, '#061a30');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Aurora Borealis waves across upper sky
      ctx.save();
      for (let band = 0; band < 2; band++) {
        ctx.beginPath();
        const baseY = 28 + band * 18;
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= LOGICAL_W; x += 40) {
          const y = baseY + Math.sin(x * 0.008 + time * (0.6 + band * 0.25) + band) * 14;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(LOGICAL_W, 0);
        ctx.lineTo(0, 0);
        ctx.closePath();

        const aurGrad = ctx.createLinearGradient(0, 0, LOGICAL_W, 75);
        if (band === 0) {
          aurGrad.addColorStop(0, 'rgba(32, 235, 190, 0.08)');
          aurGrad.addColorStop(0.5, 'rgba(56, 232, 255, 0.18)');
          aurGrad.addColorStop(1, 'rgba(130, 120, 255, 0.08)');
        } else {
          aurGrad.addColorStop(0, 'rgba(56, 242, 168, 0.05)');
          aurGrad.addColorStop(0.6, 'rgba(56, 242, 168, 0.14)');
          aurGrad.addColorStop(1, 'rgba(56, 232, 255, 0.06)');
        }
        ctx.fillStyle = aurGrad;
        ctx.fill();
      }
      ctx.restore();
    },

    drawMountains(ctx, mountains, camX) {
      ctx.save();
      const parallax = camX * 0.22;
      for (const m of mountains) {
        const sx = m.x - parallax;
        if (sx + m.w < -60 || sx > LOGICAL_W + 60) continue;

        const baseY = 78;
        const peakX = sx + m.w * 0.48;
        const peakY = Math.max(8, baseY - m.h * 0.55);

        ctx.beginPath();
        ctx.moveTo(sx, baseY);
        ctx.lineTo(peakX, peakY);
        ctx.lineTo(sx + m.w, baseY);
        ctx.closePath();
        ctx.fillStyle = m.shade > 0.5 ? '#103152' : '#143c63';
        ctx.fill();

        // Snow cap
        ctx.beginPath();
        ctx.moveTo(peakX, peakY);
        ctx.lineTo(peakX - m.w * 0.17, peakY + (baseY - peakY) * 0.42);
        ctx.lineTo(peakX - m.w * 0.02, peakY + (baseY - peakY) * 0.34);
        ctx.lineTo(peakX + m.w * 0.16, peakY + (baseY - peakY) * 0.46);
        ctx.closePath();
        ctx.fillStyle = 'rgba(218, 245, 255, 0.85)';
        ctx.fill();
      }
      ctx.restore();
    },

    drawFjordWater(ctx, camX, time, level) {
      const topY = level ? level.channelTop : 76;
      const botY = level ? level.channelBottom : 564;

      // Water surface
      const waterGrad = ctx.createLinearGradient(0, topY, 0, botY);
      waterGrad.addColorStop(0, '#0a3357');
      waterGrad.addColorStop(0.5, '#0e4976');
      waterGrad.addColorStop(1, '#092e4f');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, topY, LOGICAL_W, botY - topY);

      // Subtle animated water current lines
      ctx.save();
      ctx.strokeStyle = 'rgba(130, 232, 255, 0.12)';
      ctx.lineWidth = 1.5;
      for (let row = 0; row < 7; row++) {
        const y = topY + 38 + row * 68;
        const drift = (camX * 0.85 + time * 42 + row * 95) % 240;
        for (let x = -drift; x < LOGICAL_W + 120; x += 240) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + 45, y - 5, x + 95, y);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Top & Bottom Glacier Ice Banks
      this.drawIceBank(ctx, 0, topY, camX, true);
      this.drawIceBank(ctx, botY, LOGICAL_H - botY, camX, false);
    },

    drawIceBank(ctx, yStart, height, camX, isTop) {
      const grad = ctx.createLinearGradient(0, yStart, 0, yStart + height);
      if (isTop) {
        grad.addColorStop(0, '#123352');
        grad.addColorStop(0.65, '#3b7ea6');
        grad.addColorStop(1, '#bcefff');
      } else {
        grad.addColorStop(0, '#bcefff');
        grad.addColorStop(0.35, '#3b7ea6');
        grad.addColorStop(1, '#0a2038');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, yStart, LOGICAL_W, height);

      // Jagged crystalline edge
      const edgeY = isTop ? yStart + height : yStart;
      const dir = isTop ? -1 : 1;
      const offset = camX % 80;
      ctx.fillStyle = 'rgba(220, 250, 255, 0.55)';
      ctx.beginPath();
      ctx.moveTo(0, edgeY);
      for (let x = -offset; x <= LOGICAL_W + 80; x += 40) {
        const jag = ((Math.round((x + camX) / 40) % 3) + 1) * 4;
        ctx.lineTo(x + 20, edgeY + dir * jag);
        ctx.lineTo(x + 40, edgeY);
      }
      ctx.closePath();
      ctx.fill();
    },

    drawWalls(ctx, walls) {
      if (!walls || !walls.length) return;
      for (const w of walls) {
        const grad = ctx.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h);
        grad.addColorStop(0, '#72c9eb');
        grad.addColorStop(0.5, '#3d8fb8');
        grad.addColorStop(1, '#1f5a7d');
        ctx.fillStyle = grad;

        ctx.beginPath();
        ctx.roundRect(w.x, w.y, w.w, w.h, 8);
        ctx.fill();

        ctx.strokeStyle = '#c8f5ff';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Inner facet highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(w.x + 5, w.y + 5, Math.max(4, w.w - 10), 6);
      }
    },

    drawIcebergs(ctx, icebergs, time) {
      if (!icebergs) return;
      for (const b of icebergs) {
        const bob = Math.sin(time * 2.5 + b.x * 0.02) * 2.5;
        const cx = b.x;
        const cy = b.y + bob;

        // Waterline foam halo
        ctx.beginPath();
        ctx.arc(cx, cy, b.r + 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(170, 244, 255, 0.16)';
        ctx.fill();

        // Polygon crystal berg
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath();
        const pts = 7;
        for (let i = 0; i < pts; i++) {
          const ang = (i / pts) * Math.PI * 2 + (b.x % 3);
          const rad = b.r * (0.86 + ((i * 37) % 10) * 0.022);
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();

        const g = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, 4, 0, 0, b.r);
        g.addColorStop(0, '#f2fcff');
        g.addColorStop(0.55, '#89d7f5');
        g.addColorStop(1, '#2d7aa3');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = '#d9f8ff';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Inner ridge
        ctx.beginPath();
        ctx.moveTo(-b.r * 0.35, -b.r * 0.15);
        ctx.lineTo(0, -b.r * 0.45);
        ctx.lineTo(b.r * 0.3, b.r * 0.1);
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    },

    drawSpinners(ctx, spinners) {
      if (!spinners) return;
      for (const s of spinners) {
        ctx.save();
        ctx.translate(s.x, s.y);

        // Danger sweep circle
        ctx.beginPath();
        ctx.arc(0, 0, s.len, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 110, 140, 0.16)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);

        // Rotating blades
        ctx.rotate(s.angle);
        for (let i = 0; i < s.blades; i++) {
          ctx.save();
          ctx.rotate((i / s.blades) * Math.PI * 2);
          const bg = ctx.createLinearGradient(0, -8, s.len, 8);
          bg.addColorStop(0, '#ff8aa3');
          bg.addColorStop(0.3, '#89e4ff');
          bg.addColorStop(1, '#e8fbff');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.moveTo(10, -7);
          ctx.lineTo(s.len, -3);
          ctx.lineTo(s.len + 6, 0);
          ctx.lineTo(s.len, 3);
          ctx.lineTo(10, 7);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();
        }

        // Hub
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fillStyle = '#1b4769';
        ctx.fill();
        ctx.strokeStyle = '#ff6b8b';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.restore();
      }
    },

    drawFallingShards(ctx, shards, time) {
      for (const f of shards) {
        if (f.progress < 1) {
          // Telegraph ring on water
          const pulse = 0.5 + 0.5 * Math.sin(time * 16);
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 87, 119, ${0.12 + f.progress * 0.25})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(255, 110, 140, ${0.55 + pulse * 0.4})`;
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Shrinking impact timer ring
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * (1 - f.progress * 0.75), 0, Math.PI * 2);
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          // Descending shard above target
          const dropY = f.y - (1 - f.progress) * 220;
          ctx.save();
          ctx.translate(f.x, dropY);
          ctx.beginPath();
          ctx.moveTo(0, -18);
          ctx.lineTo(12, 0);
          ctx.lineTo(0, 16);
          ctx.lineTo(-12, 0);
          ctx.closePath();
          ctx.fillStyle = '#c8f6ff';
          ctx.fill();
          ctx.strokeStyle = '#ff7092';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
      }
    },

    drawCrystals(ctx, items, time, isPowerup) {
      if (!items) return;
      for (const c of items) {
        if (c.collected) continue;
        const bob = Math.sin(time * 4 + c.x * 0.03) * 4;
        const cy = c.y + bob;

        ctx.save();
        ctx.translate(c.x, cy);

        let colorMain = '#38e8ff';
        let colorGlow = 'rgba(56, 232, 255, 0.35)';
        let label = 'A';
        if (c.kind === 'B') {
          colorMain = '#ffb84d';
          colorGlow = 'rgba(255, 184, 77, 0.38)';
          label = 'B';
        } else if (c.kind === 'DUAL') {
          colorMain = '#c77dff';
          colorGlow = 'rgba(199, 125, 255, 0.42)';
          label = 'A+B';
        } else if (isPowerup) {
          colorMain = '#38f2a8';
          colorGlow = 'rgba(56, 242, 168, 0.48)';
          label = '⚡';
        }

        // Glow aura
        ctx.beginPath();
        ctx.arc(0, 0, isPowerup ? 22 : 16, 0, Math.PI * 2);
        ctx.fillStyle = colorGlow;
        ctx.fill();

        if (isPowerup) {
          // Rotating emerald shield/charge cell
          ctx.rotate(time * 2.2);
          ctx.beginPath();
          ctx.roundRect(-12, -12, 24, 24, 6);
          ctx.fillStyle = '#0e4c44';
          ctx.fill();
          ctx.strokeStyle = colorMain;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.rotate(-time * 2.2);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⚡', 0, 1);
        } else {
          // Faceted energy crystal
          ctx.beginPath();
          ctx.moveTo(0, -13);
          ctx.lineTo(10, 0);
          ctx.lineTo(0, 13);
          ctx.lineTo(-10, 0);
          ctx.closePath();
          ctx.fillStyle = colorMain;
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.fillStyle = '#041221';
          ctx.font = 'bold 8.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, 0, 0.5);
        }

        ctx.restore();
      }
    },

    drawDestinationGate(ctx, state, time) {
      const gx = state.level.length - 130;
      const topY = state.level.channelTop + 18;
      const botY = state.level.channelBottom - 18;
      const midY = (topY + botY) * 0.5;

      // Energy field beam between pylons
      const allConnected = state.dcConnected;
      ctx.save();
      const beamGrad = ctx.createLinearGradient(gx - 18, 0, gx + 18, 0);
      beamGrad.addColorStop(0, 'rgba(56, 242, 168, 0)');
      beamGrad.addColorStop(0.5, allConnected ? 'rgba(56, 242, 168, 0.45)' : 'rgba(56, 232, 255, 0.28)');
      beamGrad.addColorStop(1, 'rgba(56, 242, 168, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(gx - 22, topY, 44, botY - topY);

      // Crackling gate line
      ctx.beginPath();
      ctx.moveTo(gx, topY);
      for (let y = topY + 20; y < botY; y += 22) {
        const jx = gx + Math.sin(time * 18 + y * 0.2) * 5;
        ctx.lineTo(jx, y);
      }
      ctx.lineTo(gx, botY);
      ctx.strokeStyle = '#5cffcb';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Top & Bottom Pylons
      [topY, botY].forEach((py) => {
        ctx.beginPath();
        ctx.arc(gx, py, 16, 0, Math.PI * 2);
        ctx.fillStyle = '#163c5e';
        ctx.fill();
        ctx.strokeStyle = '#38f2a8';
        ctx.lineWidth = 3;
        ctx.stroke();
      });

      // Beacon Sign
      ctx.fillStyle = '#c8fff0';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FJORD BEACON', gx, midY - 10);
      ctx.font = 'bold 10px sans-serif';
      ctx.fillStyle = '#38f2a8';
      ctx.fillText('DESTINATION', gx, midY + 8);
      ctx.restore();
    },

    drawBossDynamo(ctx, state, time) {
      const boss = state.level.boss;
      if (!boss) return;
      const bx = boss.x;
      const by = boss.y;
      const r = boss.radius;
      const charge = state.bossCharge || 0;

      ctx.save();
      ctx.translate(bx, by);

      // Outer Charge Progress Ring
      const outerRingR = r + 20;
      ctx.beginPath();
      ctx.arc(0, 0, outerRingR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(56, 232, 255, 0.16)';
      ctx.lineWidth = 8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, outerRingR, -Math.PI / 2, -Math.PI / 2 + (charge / 100) * Math.PI * 2);
      ctx.strokeStyle = '#38f2a8';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Core Body
      const coreGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, r);
      coreGrad.addColorStop(0, '#5ceeff');
      coreGrad.addColorStop(0.45, '#1b5f8c');
      coreGrad.addColorStop(1, '#082038');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = coreGrad;
      ctx.fill();
      ctx.strokeStyle = '#8ef3ff';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Giant spinning commutator split-ring
      const spinAngle = state.rotors[0] ? state.rotors[0].angle : time * 3;
      ctx.save();
      ctx.rotate(spinAngle);
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.62, i * (Math.PI / 3), i * (Math.PI / 3) + 0.72);
        ctx.strokeStyle = i % 2 === 0 ? '#ffb84d' : '#38e8ff';
        ctx.lineWidth = 10;
        ctx.stroke();
      }
      ctx.restore();

      // 3 Dynamo Connection Nodes around perimeter
      state.rotors.forEach((rot, idx) => {
        const ang = (idx / state.rotors.length) * Math.PI * 2 - Math.PI / 2;
        const nx = Math.cos(ang) * (r + 5);
        const ny = Math.sin(ang) * (r + 5);

        // Arc to core
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(nx, ny);
        ctx.strokeStyle = rot.aligned ? 'rgba(56, 242, 168, 0.7)' : 'rgba(255, 87, 119, 0.6)';
        ctx.lineWidth = rot.aligned ? 3.5 : 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(nx, ny, 13, 0, Math.PI * 2);
        ctx.fillStyle = rot.aligned ? '#0f4f42' : '#4f1224';
        ctx.fill();
        ctx.strokeStyle = rot.aligned ? '#38f2a8' : '#ff5777';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`R${idx + 1}`, nx, ny);
      });

      ctx.restore();
    },

    drawBossLabel(ctx, state) {
      const boss = state.level.boss;
      if (!boss) return;
      const charge = Math.floor(state.bossCharge || 0);
      const labelX = boss.x;
      const labelY = boss.y - (boss.radius + 42);
      const pillW = 168;
      const pillH = 26;

      ctx.save();
      ctx.translate(labelX, labelY);

      ctx.beginPath();
      ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 13);
      ctx.fillStyle = 'rgba(5, 18, 34, 0.92)';
      ctx.fill();
      ctx.strokeStyle = charge > 0 ? 'rgba(56, 242, 168, 0.75)' : 'rgba(56, 232, 255, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.textBaseline = 'middle';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ecf8ff';
      ctx.fillText('CORE DYNAMO', -pillW / 2 + 12, 0.5);

      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#38f2a8';
      ctx.fillText(`${charge}%`, pillW / 2 - 12, 0.5);

      ctx.restore();
    },

    drawPlayer(ctx, state, time) {
      const p = state.player;
      ctx.save();
      ctx.translate(p.x, p.y);

      // Invulnerability / Shield flash
      if (p.shieldTimer > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, p.r + 12, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 242, 168, 0.18)';
        ctx.fill();
        ctx.strokeStyle = '#38f2a8';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      if (p.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }

      // Dash cryo-wake glow
      if (p.dashTimer > 0) {
        ctx.beginPath();
        ctx.ellipse(-18, 0, 26, 13, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 232, 255, 0.42)';
        ctx.fill();
      }

      // Craft shadow
      ctx.beginPath();
      ctx.ellipse(2, 6, 26, 17, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 10, 24, 0.38)';
      ctx.fill();

      // Side cryo-skis
      ctx.fillStyle = '#7ad9f5';
      ctx.fillRect(-18, -19, 34, 5);
      ctx.fillRect(-18, 14, 34, 5);

      // Main Armored Hull
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.lineTo(10, -15);
      ctx.lineTo(-20, -13);
      ctx.lineTo(-24, 0);
      ctx.lineTo(-20, 13);
      ctx.lineTo(10, 15);
      ctx.closePath();

      const hullGrad = ctx.createLinearGradient(-24, -15, 26, 15);
      hullGrad.addColorStop(0, '#184b73');
      hullGrad.addColorStop(0.6, '#2673a8');
      hullGrad.addColorStop(1, '#79e8ff');
      ctx.fillStyle = hullGrad;
      ctx.fill();
      ctx.strokeStyle = state.dcConnected ? '#5cffcb' : '#ff6b8b';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Onboard Spinning Rotor
      const r0 = state.rotors[0];
      const rotorAng = r0 ? r0.angle : time * 4;
      ctx.save();
      ctx.rotate(rotorAng);
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI);
      ctx.strokeStyle = '#ffb84d';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 9, Math.PI, Math.PI * 2);
      ctx.strokeStyle = '#38e8ff';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();

      // Brush contact arcs on deck
      if (state.dcConnected) {
        ctx.beginPath();
        ctx.arc(0, 0, 12, -0.35, 0.35);
        ctx.arc(0, 0, 12, Math.PI - 0.35, Math.PI + 0.35);
        ctx.strokeStyle = '#5cffcb';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else if (Math.sin(time * 28) > 0) {
        // Fault spark
        ctx.beginPath();
        ctx.moveTo(-12, -8);
        ctx.lineTo(-19, -15);
        ctx.moveTo(12, 8);
        ctx.lineTo(19, 15);
        ctx.strokeStyle = '#ff6b8b';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.restore();
    },

    drawRotorHudDials(ctx, state, time) {
      // Dedicated bottom control strip below the playable fjord water so dials never overlap the boss core
      const stripTop = 560;
      const stripH = LOGICAL_H - stripTop;

      ctx.save();
      const stripGrad = ctx.createLinearGradient(0, stripTop, 0, LOGICAL_H);
      stripGrad.addColorStop(0, 'rgba(5, 17, 34, 0.94)');
      stripGrad.addColorStop(1, 'rgba(3, 10, 22, 0.98)');
      ctx.fillStyle = stripGrad;
      ctx.fillRect(0, stripTop, LOGICAL_W, stripH);

      ctx.beginPath();
      ctx.moveTo(0, stripTop);
      ctx.lineTo(LOGICAL_W, stripTop);
      ctx.strokeStyle = 'rgba(56, 232, 255, 0.42)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      const count = state.rotors.length;
      const dialR = 23;
      const spacing = 78;
      const startX = LOGICAL_W - 50 - (count - 1) * spacing;
      const dialY = stripTop + 33; // 593, with plate reaching 564..622 and label at 630

      // Subtle tray framing the rotor dials on the right side of the bottom strip
      const trayLeft = startX - 42;
      const trayW = LOGICAL_W - 12 - trayLeft;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(trayLeft, stripTop + 4, trayW, stripH - 8, 12);
      ctx.fillStyle = 'rgba(9, 27, 48, 0.78)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 226, 255, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      for (let i = 0; i < count; i++) {
        const rot = state.rotors[i];
        const dx = startX + i * spacing;
        const dy = dialY;
        const isSelected = state.selectedRotor === i;

        this.clickableRotors.push({ index: i, x: dx, y: dy, r: dialR + 6 });

        ctx.save();
        ctx.translate(dx, dy);

        // Backdrop plate
        ctx.beginPath();
        ctx.arc(0, 0, dialR + 6, 0, Math.PI * 2);
        ctx.fillStyle = rot.aligned ? 'rgba(7, 25, 44, 0.9)' : 'rgba(65, 14, 28, 0.92)';
        ctx.fill();
        ctx.strokeStyle = isSelected ? '#38e8ff' : 'rgba(156, 238, 255, 0.35)';
        ctx.lineWidth = isSelected ? 2.4 : 1.3;
        ctx.stroke();

        // Warning pulse ring when field shift is imminent (< 1.1s)
        if (rot.aligned && rot.shiftTimer < 1.1) {
          const pulse = 0.5 + 0.5 * Math.sin(time * 20);
          ctx.beginPath();
          ctx.arc(0, 0, dialR + 4, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 184, 77, ${0.45 + pulse * 0.55})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Stator Magnetic Field Arcs (outer ring shows target polarity)
        const fieldIsPos = rot.fieldPolarity === 1;
        ctx.beginPath();
        ctx.arc(0, 0, dialR, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.strokeStyle = fieldIsPos ? '#ffb84d' : '#38e8ff';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, dialR, Math.PI * 0.58, Math.PI * 1.42);
        ctx.strokeStyle = fieldIsPos ? '#38e8ff' : '#ffb84d';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Spinning Split-Ring Rotor inside
        ctx.save();
        ctx.rotate(rot.angle);
        ctx.beginPath();
        ctx.arc(0, 0, dialR - 8, 0, Math.PI - 0.25);
        ctx.strokeStyle = '#ffb84d';
        ctx.lineWidth = 5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, dialR - 8, Math.PI, Math.PI * 2 - 0.25);
        ctx.strokeStyle = '#38e8ff';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.restore();

        // Brush Contacts (left & right copper/cyan blocks reflecting brushPolarity!)
        const brushPosRight = rot.brushPolarity === 1;
        ctx.fillStyle = brushPosRight ? '#ffb84d' : '#38e8ff';
        ctx.fillRect(dialR - 10, -5, 8, 10);
        ctx.fillStyle = brushPosRight ? '#38e8ff' : '#ffb84d';
        ctx.fillRect(-dialR + 2, -5, 8, 10);

        // Center Status Badge
        ctx.fillStyle = rot.aligned ? '#38f2a8' : '#ff6b8b';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rot.aligned ? 'DC' : 'FLIP!', 0, 0.5);

        // Label below
        ctx.fillStyle = '#ecf8ff';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(`R${i + 1}${isSelected ? ' ★' : ''}`, 0, dialR + 14);

        ctx.restore();
      }
    },

    drawParticles(ctx, particles) {
      for (const pt of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },

    drawFloatingTexts(ctx, texts) {
      for (const ft of texts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#041221';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    },

    drawSnow(ctx) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      for (const s of this.snowflakes) {
        ctx.globalAlpha = s.alpha;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  };

  Renderer.LOGICAL_W = LOGICAL_W;
  Renderer.LOGICAL_H = LOGICAL_H;
  window.GFC.Renderer = Renderer;
})();
