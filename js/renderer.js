/* Shelter Network - Survival Path Puzzle Canvas Renderer */
(function (global) {
  'use strict';

  const L = global.SNP.Levels;
  const G = global.SNP.Geo;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.boardW = L.BOARD_W;
      this.boardH = L.BOARD_H;
      this.view = { scale: 1, offsetX: 0, offsetY: 0, w: L.BOARD_W, h: L.BOARD_H };

      this.bgPattern = this._buildBgCanvas(this.boardW, this.boardH);
      this.snow = Array.from({ length: 120 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.9 + Math.random() * 2.2,
        s: 0.06 + Math.random() * 0.2,
        a: 0.2 + Math.random() * 0.5,
      }));
    }

    setBoardSize(bw, bh) {
      const nw = bw || L.BOARD_W;
      const nh = bh || L.BOARD_H;
      if (nw === this.boardW && nh === this.boardH) return;
      this.boardW = nw;
      this.boardH = nh;
      this.bgPattern = this._buildBgCanvas(nw, nh);
      this.resize(this.view.w, this.view.h);
    }

    resize(w, h) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.floor(w * dpr));
      this.canvas.height = Math.max(1, Math.floor(h * dpr));
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
      this.dpr = dpr;

      const scale = Math.min(w / this.boardW, h / this.boardH);
      this.view = {
        scale,
        offsetX: (w - this.boardW * scale) * 0.5,
        offsetY: (h - this.boardH * scale) * 0.5,
        w,
        h,
      };
    }

    screenToBoard(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - this.view.offsetX) / this.view.scale,
        y: (sy - this.view.offsetY) / this.view.scale,
      };
    }

    _buildBgCanvas(bw, bh) {
      const W = bw || L.BOARD_W;
      const H = bh || L.BOARD_H;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d');

      // Deep arctic dispatch base
      const grad = g.createRadialGradient(
        W * 0.5, H * 0.52, 80,
        W * 0.5, H * 0.52, Math.max(W, H) * 0.64
      );
      grad.addColorStop(0, '#1d2b38');
      grad.addColorStop(0.65, '#131e28');
      grad.addColorStop(1, '#0c141c');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);

      // Soft snow elevation drifts
      for (let i = 0; i < 30; i++) {
        const x = Math.random() * W;
        const y = Math.random() * H;
        const r = 60 + Math.random() * 145;
        const rg = g.createRadialGradient(x, y, 8, x, y, r);
        rg.addColorStop(0, 'rgba(130, 168, 196, 0.06)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }

      // Faint topographic contour rings
      g.strokeStyle = 'rgba(140, 185, 212, 0.05)';
      g.lineWidth = 1.2;
      const hills = [
        { x: W * 0.2, y: H * 0.38, r: 90 },
        { x: W * 0.78, y: H * 0.64, r: 120 },
        { x: W * 0.5, y: H * 0.46, r: 145 },
      ];
      for (const h of hills) {
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          g.ellipse(h.x, h.y, h.r + k * 42, (h.r + k * 42) * 0.68, 0.25, 0, Math.PI * 2);
          g.stroke();
        }
      }

      // Subtle tactical grid
      g.strokeStyle = 'rgba(130, 178, 206, 0.06)';
      g.lineWidth = 1;
      for (let x = 50; x < W; x += 50) {
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
      }
      for (let y = 50; y < H; y += 50) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      }

      // Safe playfield boundary hint
      g.strokeStyle = 'rgba(56, 242, 194, 0.14)';
      g.lineWidth = 1.5;
      g.setLineDash([10, 10]);
      g.strokeRect(64, 118, W - 128, H - 178);
      g.setLineDash([]);

      return c;
    }

    render(state, dt) {
      const ctx = this.ctx;
      const { w, h, scale, offsetX, offsetY } = this.view;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // Outer backdrop fill
      ctx.fillStyle = '#091017';
      ctx.fillRect(0, 0, w, h);

      // Board transform with subtle camera shake on hazard hits
      ctx.save();
      ctx.translate(offsetX + state.shakeX, offsetY + state.shakeY);
      ctx.scale(scale, scale);

      // 1. Pre-baked topographic map background
      ctx.drawImage(this.bgPattern, 0, 0);

      // 2. Terrain & Environmental Zones (Thin Ice, Radiation, Blocked/Collapsed Areas)
      for (const z of state.level.zones) {
        if (z.kind === 'ice') this._drawIceZone(ctx, z);
        else this._drawDangerZone(ctx, z, state.time);
      }

      // 3. Mover patrol tracks (clear sightlines!)
      for (const m of state.level.movers) {
        this._drawMoverTrack(ctx, m);
      }

      // 4. Static Hazards (rocks & toxic clouds)
      for (const hz of state.level.hazards) {
        this._drawStaticHazard(ctx, hz, state.time);
      }

      // 5. Sector 1 subtle animated drag guide before first connection
      if (state.level.tutorial && state.paths.length === 0 && !state.drawing && state.mode === 'playing') {
        this._drawTutorialGuide(ctx, state.level, state.time);
      }

      // 6. Supply Caches (+Time / +Cable)
      for (const c of state.level.caches) {
        if (!state.claimedCaches.has(c.id)) {
          this._drawCache(ctx, c, state.time);
        }
      }

      // 7. Completed Safe Paths + animated light pulses
      for (const p of state.paths) {
        const powered = state.net.powered.has(p.fromId) && state.net.powered.has(p.toId);
        const hovered = state.hoveredPathIdx === state.paths.indexOf(p);
        this._drawPath(ctx, p.points, powered, hovered, state.time);
      }

      // 8. Active Drawing Path Preview
      if (state.drawing && state.drawing.points.length >= 2) {
        this._drawActivePath(ctx, state);
      }

      // 9. Moving Hazards (blizzard vortexes & patrol drones)
      for (const m of state.level.movers) {
        const pos = G.getMoverPos(m, state.moverTime);
        this._drawMover(ctx, m, pos, state.time);
      }

      // 10. Nodes (Core Hub, Shelters, Relays)
      for (const n of state.level.nodes) {
        const isPowered = state.net.powered.has(n.id);
        const isHovered = state.hoveredNodeId === n.id;
        const isStart = state.drawing && state.drawing.fromId === n.id;
        this._drawNode(ctx, n, isPowered, isHovered, isStart, state.time);
      }

      // 11. Particles
      for (const pt of state.particles) {
        const a = Math.max(0, 1 - pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        if (pt.glow) ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 12. Floating feedback popups
      for (const ft of state.floats) {
        const a = Math.max(0, 1 - ft.life / ft.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = 'bold 14px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      ctx.restore(); // exit board space

      // 13. Full-viewport storm snow (intensifies as timer runs low!)
      this._drawSnow(ctx, dt, w, h, state.stormLevel);

      ctx.restore();
    }

    _drawIceZone(ctx, z) {
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.rotate(z.rot);

      const g = ctx.createRadialGradient(-10, -8, 10, 0, 0, z.rx);
      g.addColorStop(0, 'rgba(92, 185, 232, 0.28)');
      g.addColorStop(1, 'rgba(54, 128, 174, 0.12)');
      ctx.fillStyle = g;
      ctx.strokeStyle = 'rgba(130, 214, 255, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle cracks
      ctx.strokeStyle = 'rgba(205, 240, 255, 0.26)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-z.rx * 0.55, -6);
      ctx.lineTo(-10, 8);
      ctx.lineTo(z.rx * 0.45, -10);
      ctx.moveTo(-10, 8);
      ctx.lineTo(14, z.ry * 0.48);
      ctx.stroke();

      ctx.rotate(-z.rot);
      ctx.font = 'bold 10px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(165, 226, 255, 0.8)';
      ctx.fillText('THIN ICE 1.5×', 0, z.ry * 0.55);
      ctx.restore();
    }

    _drawDangerZone(ctx, z, time) {
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.rotate(z.rot || 0);

      const isBlocked = z.kind === 'blocked';
      const isAcid = z.kind === 'acid';
      const pulse = 0.88 + Math.sin(time * 2.6 + z.x * 0.02) * 0.12;

      // Filled zone interior
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = isBlocked
        ? 'rgba(42, 46, 54, 0.86)'
        : isAcid
        ? `rgba(145, 210, 52, ${0.22 * pulse})`
        : `rgba(235, 58, 72, ${0.24 * pulse})`;
      ctx.fill();

      // Diagonal hazard hatch stripes clipped cleanly inside ellipse
      ctx.clip();
      ctx.strokeStyle = isBlocked
        ? 'rgba(255, 170, 59, 0.22)'
        : isAcid
        ? 'rgba(165, 235, 72, 0.18)'
        : 'rgba(255, 86, 98, 0.18)';
      ctx.lineWidth = isBlocked ? 6 : 4;
      const span = z.rx + z.ry + 40;
      for (let d = -span; d < span; d += 22) {
        ctx.beginPath();
        ctx.moveTo(d, -span);
        ctx.lineTo(d + span, span);
        ctx.stroke();
      }
      ctx.restore();

      // Pulsing border
      ctx.strokeStyle = isBlocked
        ? 'rgba(255, 170, 59, 0.72)'
        : isAcid
        ? 'rgba(165, 235, 72, 0.75)'
        : `rgba(255, 77, 90, ${0.65 + pulse * 0.25})`;
      ctx.lineWidth = 2.4;
      ctx.setLineDash(isBlocked ? [10, 6] : [7, 7]);
      ctx.beginPath();
      ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Un-rotated clear label
      ctx.rotate(-(z.rot || 0));
      ctx.font = 'bold 10px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isBlocked ? '#ffd08a' : isAcid ? '#d7ff99' : '#ffb8bf';
      ctx.fillText(z.label || (isBlocked ? 'PATH BLOCKED' : isAcid ? 'ACID ZONE' : 'DANGER ZONE'), 0, 0);
      ctx.textBaseline = 'alphabetic';

      ctx.restore();
    }

    _drawStaticHazard(ctx, h, time) {
      ctx.save();
      ctx.translate(h.x, h.y);

      if (h.kind === 'rock') {
        // Drop shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.beginPath();
        ctx.arc(5, 7, h.r + 2, 0, Math.PI * 2);
        ctx.fill();

        // Impassable ridge polygon
        ctx.fillStyle = '#2d3a46';
        ctx.strokeStyle = '#627789';
        ctx.lineWidth = 2.5;
        this._jaggedCircle(ctx, h.r, 10, h.x * 0.1 + h.y * 0.05);
        ctx.fill();
        ctx.stroke();

        // Inner snow facet
        ctx.fillStyle = '#47596a';
        this._jaggedCircle(ctx, h.r * 0.65, 8, h.x * 0.1 + h.y * 0.05 + 0.5);
        ctx.fill();

        ctx.fillStyle = 'rgba(205, 224, 238, 0.25)';
        ctx.beginPath();
        ctx.arc(-h.r * 0.18, -h.r * 0.2, h.r * 0.34, 0, Math.PI * 2);
        ctx.fill();

        // Crisp subtle danger rim
        ctx.strokeStyle = 'rgba(255, 110, 110, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, h.r + 5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.font = 'bold 9px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(215, 232, 242, 0.55)';
        ctx.fillText('RIDGE', 0, h.r - 10);
      } else if (h.kind === 'fire') {
        // Geothermal / Fire vent hazard
        const flick = 0.88 + Math.sin(time * 9 + h.x) * 0.12;
        const g = ctx.createRadialGradient(0, 0, 3, 0, 0, h.r * 1.25);
        g.addColorStop(0, 'rgba(255, 195, 72, 0.72)');
        g.addColorStop(0.5, 'rgba(255, 92, 38, 0.45)');
        g.addColorStop(1, 'rgba(255, 60, 20, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, h.r * 1.25 * flick, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#331d16';
        ctx.strokeStyle = '#ff8838';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ff6b2b';
        ctx.beginPath();
        ctx.arc(0, 0, h.r * 0.56 * flick, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath();
        ctx.arc(Math.sin(time * 11) * 2, Math.cos(time * 9) * 2, h.r * 0.28 * flick, 0, Math.PI * 2);
        ctx.fill();

        // Rising animated embers
        for (let k = 0; k < 3; k++) {
          const p = (time * 0.9 + k * 0.33 + h.x * 0.01) % 1;
          const ex = Math.sin(time * 4 + k * 2.4) * (h.r * 0.35);
          const ey = -p * (h.r * 0.95);
          ctx.fillStyle = `rgba(255, 212, 102, ${(1 - p) * 0.85})`;
          ctx.beginPath();
          ctx.arc(ex, ey, 2.2 * (1 - p * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.font = 'bold 8.5px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 224, 175, 0.85)';
        ctx.fillText('VENT', 0, h.r - 8);
      } else {
        // Toxic / Radiation cloud
        const pulse = 0.94 + Math.sin(time * 2.8 + h.x) * 0.06;
        const g = ctx.createRadialGradient(0, 0, h.r * 0.1, 0, 0, h.r * 1.18);
        g.addColorStop(0, 'rgba(255, 82, 96, 0.42)');
        g.addColorStop(0.65, 'rgba(220, 62, 78, 0.24)');
        g.addColorStop(1, 'rgba(255, 62, 78, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, h.r * 1.18 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 92, 106, 0.72)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, h.r, time * 0.35, time * 0.35 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Rotating hazard symbol
        ctx.save();
        ctx.rotate(time * 0.45 + h.y * 0.01);
        ctx.fillStyle = 'rgba(255, 115, 125, 0.65)';
        for (let i = 0; i < 3; i++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.arc(h.r * 0.3, 0, h.r * 0.15, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Animated pulsing toxic bubbles
        for (let k = 0; k < 4; k++) {
          const ph = (time * 0.65 + k * 0.25 + h.x * 0.02) % 1;
          const ba = k * 1.65 + Math.sin(time * 0.7 + k) * 0.4;
          const br = h.r * (0.2 + ph * 0.42);
          ctx.strokeStyle = `rgba(255, 165, 175, ${(1 - ph) * 0.65})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(Math.cos(ba) * br, Math.sin(ba) * br, 2 + ph * 5.5, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.font = 'bold 9px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 190, 198, 0.72)';
        ctx.fillText('TOXIC', 0, h.r - 10);
      }

      ctx.restore();
    }

    _drawMoverTrack(ctx, m) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 96, 112, 0.22)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(m.x1, m.y1);
      ctx.lineTo(m.x2, m.y2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(255, 96, 112, 0.3)';
      ctx.beginPath();
      ctx.arc(m.x1, m.y1, 4, 0, Math.PI * 2);
      ctx.arc(m.x2, m.y2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawMover(ctx, m, pos, time) {
      ctx.save();
      ctx.translate(pos.x, pos.y);

      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, m.r * 1.45);
      glow.addColorStop(0, 'rgba(255, 77, 90, 0.48)');
      glow.addColorStop(1, 'rgba(255, 77, 90, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, m.r * 1.45, 0, Math.PI * 2);
      ctx.fill();

      if (m.kind === 'storm') {
        ctx.rotate(time * 3.8);
        ctx.strokeStyle = '#ff6b78';
        ctx.lineWidth = 2.6;
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.arc(m.r * 0.26, 0, m.r * 0.62, -0.4, 1.35);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffd5d9';
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (m.kind === 'barrier') {
        // Heavy moving obstacle block with hazard chevrons
        const s = m.r * 1.48;
        ctx.save();
        ctx.beginPath();
        ctx.rect(-s / 2, -s / 2, s, s);
        ctx.fillStyle = '#363f4a';
        ctx.fill();
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 170, 59, 0.45)';
        ctx.lineWidth = 6;
        for (let d = -s; d < s * 1.5; d += 14) {
          ctx.beginPath();
          ctx.moveTo(d, -s);
          ctx.lineTo(d + s, s);
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = '#ffaa3b';
        ctx.lineWidth = 2.4;
        ctx.strokeRect(-s / 2, -s / 2, s, s);
        ctx.fillStyle = '#ff6b78';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (m.kind === 'zone_mover') {
        // Moving circular danger zone with hatch stripes & pulsing ring
        const pulse = 0.9 + Math.sin(time * 4 + m.phase * 6) * 0.1;
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(235, 56, 74, ${0.28 * pulse})`;
        ctx.fill();
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 92, 108, 0.28)';
        ctx.lineWidth = 4;
        for (let d = -m.r * 2; d < m.r * 2; d += 12) {
          ctx.beginPath();
          ctx.moveTo(d, -m.r);
          ctx.lineTo(d + m.r, m.r);
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = '#ff5464';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, m.r, time * 0.9, time * 0.9 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = 'bold 8px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffd2d7';
        ctx.fillText('DANGER', 0, 0);
        ctx.textBaseline = 'alphabetic';
      } else {
        // Patrol drone
        ctx.strokeStyle = '#ff5464';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, m.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.rotate(time * 2.1);
        ctx.fillStyle = '#332229';
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          const px = Math.cos(a) * (m.r * 0.72);
          const py = Math.sin(a) * (m.r * 0.72);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ff4d5a';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawCache(ctx, c, time) {
      const bob = Math.sin(time * 3.8 + c.x * 0.05) * 3;
      const isTime = c.bonusType === 'time';
      const col = isTime ? '#ffd45c' : '#63d4ff';

      ctx.save();
      ctx.translate(c.x, c.y + bob);

      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
      g.addColorStop(0, isTime ? 'rgba(255, 212, 92, 0.35)' : 'rgba(99, 212, 255, 0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#14212c';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      this._polygon(ctx, 6, 15);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 9.5px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = col;
      ctx.fillText(isTime ? `+${c.amount}s` : `+${c.amount}m`, 0, 0.5);
      ctx.textBaseline = 'alphabetic';

      ctx.restore();
    }

    _drawTutorialGuide(ctx, level, time) {
      const a = level.nodes[0];
      const b = level.nodes[1];
      if (!a || !b) return;
      ctx.save();

      // Smooth safe arc curving cleanly ABOVE the two static rock ridges
      const cx = (a.x + b.x) * 0.5;
      const cy = 148;
      ctx.strokeStyle = 'rgba(56, 242, 194, 0.48)';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([10, 12]);
      ctx.lineDashOffset = -time * 48;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(cx, cy, b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Animated guiding dot along the safe path
      const t = (time * 0.48) % 1;
      const u = 1 - t;
      const px = u * u * a.x + 2 * u * t * cx + t * t * b.x;
      const py = u * u * a.y + 2 * u * t * cy + t * t * b.y;
      ctx.fillStyle = '#e2fff7';
      ctx.strokeStyle = '#38f2c2';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Simple clear 3-step visual instructions
      const drawStep = (x, y, text, color) => {
        ctx.font = 'bold 11px "Cascadia Code", Consolas, monospace';
        const w = ctx.measureText(text).width + 16;
        ctx.fillStyle = 'rgba(9, 16, 24, 0.88)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x - w / 2, y - 12, w, 22, 6) : ctx.rect(x - w / 2, y - 12, w, 22);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.fillText(text, x, y - 1);
        ctx.textBaseline = 'alphabetic';
      };

      drawStep(a.x, a.y - 54, '1. DRAG FROM ALPHA', '#ffcf86');
      drawStep(cx, 206, '2. CURVE AROUND OBSTACLES', '#38f2c2');
      drawStep(b.x, b.y - 54, '3. DROP ON BETA', '#9effe5');

      ctx.restore();
    }

    _drawPath(ctx, pts, powered, hovered, time) {
      if (pts.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Heated safe corridor aura
      ctx.strokeStyle = powered
        ? 'rgba(56, 242, 194, 0.14)'
        : 'rgba(140, 165, 185, 0.08)';
      ctx.lineWidth = hovered ? 28 : 22;
      this._strokePolyline(ctx, pts);

      // Dark insulated outer sleeve
      ctx.strokeStyle = hovered ? '#3e1e24' : 'rgba(8, 15, 22, 0.9)';
      ctx.lineWidth = hovered ? 12 : 10;
      this._strokePolyline(ctx, pts);

      // Inner glowing conduit
      ctx.strokeStyle = hovered ? '#ff6b78' : powered ? '#38f2c2' : '#7892a4';
      ctx.lineWidth = hovered ? 4.5 : 3.8;
      this._strokePolyline(ctx, pts);

      // Animated light pulses travelling along powered path
      if (powered && !hovered) {
        let total = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          total += G.dist(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
        }
        const count = Math.max(1, Math.floor(total / 120));
        for (let k = 0; k < count; k++) {
          const target = (((time * 95) + (k * total) / count) % total);
          let acc = 0;
          for (let i = 0; i < pts.length - 1; i++) {
            const seg = G.dist(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
            if (acc + seg >= target) {
              const frac = (target - acc) / (seg || 1);
              const px = pts[i].x + (pts[i + 1].x - pts[i].x) * frac;
              const py = pts[i].y + (pts[i + 1].y - pts[i].y) * frac;
              ctx.fillStyle = '#e6fff8';
              ctx.beginPath();
              ctx.arc(px, py, 3.6, 0, Math.PI * 2);
              ctx.fill();
              break;
            }
            acc += seg;
          }
        }
      }

      ctx.restore();
    }

    _drawActivePath(ctx, state) {
      const d = state.drawing;
      const col = d.overBudget ? '#ff4d5a' : d.nearDanger ? '#ffaa3b' : '#38f2c2';
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.strokeStyle = d.overBudget ? 'rgba(255,77,90,0.22)' : d.nearDanger ? 'rgba(255,170,59,0.2)' : 'rgba(56,242,194,0.2)';
      ctx.lineWidth = 22;
      this._strokePolyline(ctx, d.points);

      ctx.strokeStyle = 'rgba(8, 14, 20, 0.85)';
      ctx.lineWidth = 9;
      this._strokePolyline(ctx, d.points);

      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      this._strokePolyline(ctx, d.points);

      // Live glowing drawing head
      const tail = d.points[d.points.length - 1];
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(tail.x, tail.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Remaining budget tag floating beside cursor
      const left = Math.round(state.cableBudget - state.net.totalUsed - d.cost);
      ctx.font = 'bold 11px "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = 'rgba(10, 17, 24, 0.86)';
      ctx.fillRect(tail.x + 12, tail.y - 24, 72, 20);
      ctx.fillStyle = left < 0 ? '#ff6b78' : col;
      ctx.fillText(left < 0 ? 'NO CABLE' : `${left}m left`, tail.x + 18, tail.y - 10);

      ctx.restore();
    }

    _drawNode(ctx, n, powered, hovered, isStart, time) {
      const r = G.nodeRadius(n);
      ctx.save();
      ctx.translate(n.x, n.y);

      // Unlinked shelter distress pulse ring
      if (n.type === 'shelter' && !powered) {
        const pulse = (time * 0.72 + n.x * 0.01) % 1;
        ctx.strokeStyle = `rgba(255, 170, 59, ${(1 - pulse) * 0.65})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, r + pulse * 30, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Powered warm halo
      if (powered) {
        const g = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2.1);
        g.addColorStop(0, n.type === 'hub' ? 'rgba(255, 170, 59, 0.36)' : 'rgba(56, 242, 194, 0.32)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hover / active snap ring
      if (hovered || isStart) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, r + 9, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(3, 5, r, 0, Math.PI * 2);
      ctx.fill();

      if (n.type === 'hub') {
        // Subtle sweeping radar cone around ALPHA Hub
        ctx.save();
        ctx.rotate(time * 1.4);
        const sweep = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.55);
        sweep.addColorStop(0, 'rgba(255, 185, 85, 0.22)');
        sweep.addColorStop(1, 'rgba(255, 185, 85, 0)');
        ctx.fillStyle = sweep;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r * 2.55, -0.45, 0.06);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#2c251d';
        ctx.strokeStyle = '#ffaa3b';
        ctx.lineWidth = 3.5;
        this._polygon(ctx, 8, r);
        ctx.fill();
        ctx.stroke();

        // Pulsing core
        const p = 0.85 + Math.sin(time * 4) * 0.15;
        ctx.fillStyle = '#ffbb4d';
        ctx.beginPath();
        ctx.arc(0, 0, 10 * p, 0, Math.PI * 2);
        ctx.fill();

        // Rotating radar bar
        ctx.save();
        ctx.rotate(time * 1.4);
        ctx.strokeStyle = '#fff0cc';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(16, 0);
        ctx.stroke();
        ctx.restore();
      } else if (n.type === 'relay') {
        ctx.fillStyle = '#1f2e3a';
        ctx.strokeStyle = powered ? '#38f2c2' : '#7a98ad';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = powered ? '#9effe5' : '#6c8496';
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Outpost Shelter
        ctx.fillStyle = powered ? '#182f33' : '#212b34';
        ctx.strokeStyle = powered ? '#38f2c2' : '#ffaa3b';
        ctx.lineWidth = 3;
        this._polygon(ctx, 6, r);
        ctx.fill();
        ctx.stroke();

        this._drawShelterIcon(ctx, n.icon, powered ? '#e0fff6' : '#ffcf86');

        // Twinkling status beacon on top corner of shelter
        const beaconOn = powered ? true : Math.sin(time * 5 + n.x) > -0.15;
        ctx.fillStyle = powered ? '#38f2c2' : beaconOn ? '#ffaa3b' : '#4b3a28';
        ctx.beginPath();
        ctx.arc(0, -r + 5, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Label
      ctx.font = 'bold 10px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = n.type === 'hub' ? '#ffd591' : powered ? '#9effe5' : '#d8e4ec';
      ctx.fillText(n.name, 0, r + 15);

      ctx.restore();
    }

    _drawShelterIcon(ctx, icon, col) {
      ctx.save();
      ctx.fillStyle = col;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2;
      if (icon === 'med') {
        ctx.fillRect(-3.5, -10, 7, 20);
        ctx.fillRect(-10, -3.5, 20, 7);
      } else if (icon === 'bio') {
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -8); ctx.lineTo(0, 8);
        ctx.moveTo(-7, 0); ctx.lineTo(7, 0);
        ctx.stroke();
      } else if (icon === 'hydro') {
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.quadraticCurveTo(9, 2, 0, 10);
        ctx.quadraticCurveTo(-9, 2, 0, -10);
        ctx.fill();
      } else if (icon === 'comms') {
        ctx.beginPath();
        ctx.moveTo(0, -9); ctx.lineTo(0, 9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -5, 6, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -5, 10, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      } else if (icon === 'power') {
        ctx.beginPath();
        ctx.moveTo(2, -10); ctx.lineTo(-6, 1); ctx.lineTo(0, 1);
        ctx.lineTo(-2, 10); ctx.lineTo(6, -1); ctx.lineTo(0, -1);
        ctx.closePath();
        ctx.fill();
      } else {
        // Habitat roof
        ctx.beginPath();
        ctx.moveTo(-10, 1); ctx.lineTo(0, -9); ctx.lineTo(10, 1);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(-7, 1, 14, 8);
      }
      ctx.restore();
    }

    _drawSnow(ctx, dt, w, h, storm) {
      const vx = 48 + storm * 240;
      const vy = 52 + storm * 145;
      const count = Math.floor(42 + storm * 78);

      ctx.save();
      for (let i = 0; i < count; i++) {
        const f = this.snow[i];
        f.x = (f.x + (vx * f.s * dt) / w) % 1;
        f.y = (f.y + (vy * f.s * dt) / h) % 1;
        const px = f.x * w;
        const py = f.y * h;
        const alpha = f.a * (0.55 + storm * 0.45);
        ctx.strokeStyle = `rgba(220, 238, 250, ${alpha})`;
        ctx.fillStyle = `rgba(220, 238, 250, ${alpha})`;
        if (storm > 0.4) {
          ctx.lineWidth = f.r * 0.65;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - 14 * storm * f.s * 3, py - 8 * storm * f.s * 3);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(px, py, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    _strokePolyline(ctx, pts) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }

    _polygon(ctx, sides, radius) {
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
        const x = Math.cos(a) * radius;
        const y = Math.sin(a) * radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }

    _jaggedCircle(ctx, r, sides, seed) {
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const wob = 0.86 + 0.18 * Math.sin(i * 2.7 + seed) * Math.cos(i * 1.4 - seed);
        const x = Math.cos(a) * r * wob;
        const y = Math.sin(a) * r * wob;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }
  }

  global.SNP = global.SNP || {};
  global.SNP.Renderer = Renderer;
})(window);
