/* Shelter Network - Static Obstacles, Environmental Zones & Collision Geometry */
(function (global) {
  'use strict';

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function distPointToSeg(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 0.0001) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
    return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
  }

  function isInEllipse(x, y, z, pad) {
    const dx = x - z.x;
    const dy = y - z.y;
    const c = Math.cos(-(z.rot || 0));
    const s = Math.sin(-(z.rot || 0));
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    const rx = z.rx + (pad || 0);
    const ry = z.ry + (pad || 0);
    return (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1;
  }

  function isInIceZone(x, y, zones) {
    if (!zones) return false;
    for (const z of zones) {
      if (z.kind === 'ice' && isInEllipse(x, y, z, 0)) return true;
    }
    return false;
  }

  function checkStaticCollision(ax, ay, bx, by, level, pad) {
    let near = false;

    for (const h of level.hazards || []) {
      const d = distPointToSeg(h.x, h.y, ax, ay, bx, by);
      if (d < h.r + pad) {
        return { hit: true, near: true, kind: h.kind, x: (ax + bx) * 0.5, y: (ay + by) * 0.5 };
      }
      if (d < h.r + pad + 20) near = true;
    }

    const mx = (ax + bx) * 0.5;
    const my = (ay + by) * 0.5;
    for (const z of level.zones || []) {
      if (z.kind === 'ice') continue;
      if (isInEllipse(ax, ay, z, pad) || isInEllipse(mx, my, z, pad) || isInEllipse(bx, by, z, pad)) {
        return { hit: true, near: true, kind: z.kind, x: mx, y: my };
      }
      if (isInEllipse(mx, my, z, pad + 18)) near = true;
    }

    return { hit: false, near };
  }

  function drawJaggedCircle(ctx, r, sides, seed) {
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

  function drawZone(ctx, z, time) {
    if (z.kind === 'ice') {
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.rotate(z.rot || 0);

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

      ctx.strokeStyle = 'rgba(205, 240, 255, 0.26)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-z.rx * 0.55, -6);
      ctx.lineTo(-10, 8);
      ctx.lineTo(z.rx * 0.45, -10);
      ctx.moveTo(-10, 8);
      ctx.lineTo(14, z.ry * 0.48);
      ctx.stroke();

      ctx.rotate(-(z.rot || 0));
      ctx.font = 'bold 10px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(165, 226, 255, 0.8)';
      ctx.fillText('THIN ICE 1.5×', 0, z.ry * 0.55);
      ctx.restore();
      return;
    }

    // Danger / Blocked / Acid elliptical zone
    ctx.save();
    ctx.translate(z.x, z.y);
    ctx.rotate(z.rot || 0);

    const isBlocked = z.kind === 'blocked';
    const isAcid = z.kind === 'acid';
    const pulse = 0.88 + Math.sin(time * 2.6 + z.x * 0.02) * 0.12;

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = isBlocked
      ? 'rgba(42, 46, 54, 0.86)'
      : isAcid
      ? `rgba(145, 210, 52, ${0.22 * pulse})`
      : `rgba(235, 58, 72, ${0.24 * pulse})`;
    ctx.fill();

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

    ctx.rotate(-(z.rot || 0));
    ctx.font = 'bold 10px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isBlocked ? '#ffd08a' : isAcid ? '#d7ff99' : '#ffb8bf';
    ctx.fillText(z.label || (isBlocked ? 'PATH BLOCKED' : isAcid ? 'ACID ZONE' : 'DANGER ZONE'), 0, 0);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }

  function drawStaticObstacle(ctx, h, time) {
    ctx.save();
    ctx.translate(h.x, h.y);

    if (h.kind === 'rock') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.arc(5, 7, h.r + 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2d3a46';
      ctx.strokeStyle = '#627789';
      ctx.lineWidth = 2.5;
      drawJaggedCircle(ctx, h.r, 10, h.x * 0.1 + h.y * 0.05);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#47596a';
      drawJaggedCircle(ctx, h.r * 0.65, 8, h.x * 0.1 + h.y * 0.05 + 0.5);
      ctx.fill();

      ctx.fillStyle = 'rgba(205, 224, 238, 0.25)';
      ctx.beginPath();
      ctx.arc(-h.r * 0.18, -h.r * 0.2, h.r * 0.34, 0, Math.PI * 2);
      ctx.fill();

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

      for (let k = 0; k < 3; k++) {
        const p = (time * 0.9 + k * 0.33 + h.x * 0.01) % 1;
        ctx.fillStyle = `rgba(255, 212, 102, ${(1 - p) * 0.85})`;
        ctx.beginPath();
        ctx.arc(Math.sin(time * 4 + k * 2.4) * (h.r * 0.35), -p * (h.r * 0.95), 2.2 * (1 - p * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.font = 'bold 8.5px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255, 224, 175, 0.85)';
      ctx.fillText('VENT', 0, h.r - 8);
    } else {
      // Toxic / Radiation cloud with animated bubbles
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

  global.SNP = global.SNP || {};
  global.SNP.Obstacles = {
    dist,
    distPointToSeg,
    isInEllipse,
    isInIceZone,
    checkStaticCollision,
    drawZone,
    drawStaticObstacle,
  };
})(window);
