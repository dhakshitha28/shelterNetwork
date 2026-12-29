/* Shelter Network - Dynamic Moving Hazards & Combined Safety Checker */
(function (global) {
  'use strict';

  const Obs = global.SNP.Obstacles;

  function getPosition(mover, moverTime) {
    const u = 0.5 - 0.5 * Math.cos((moverTime * mover.speed + mover.phase) * Math.PI * 2);
    return {
      x: mover.x1 + (mover.x2 - mover.x1) * u,
      y: mover.y1 + (mover.y2 - mover.y1) * u,
    };
  }

  function checkMoverCollision(ax, ay, bx, by, movers, moverTime, pad) {
    let near = false;
    for (const m of movers || []) {
      const pos = getPosition(m, moverTime);
      const d = Obs.distPointToSeg(pos.x, pos.y, ax, ay, bx, by);
      if (d < m.r + pad) {
        return { hit: true, near: true, kind: m.kind, x: pos.x, y: pos.y };
      }
      if (d < m.r + pad + 24) near = true;
    }
    return { hit: false, near };
  }

  // Unified collision check across static obstacles, danger zones, and moving hazards
  function checkSegmentSafety(ax, ay, bx, by, level, moverTime) {
    const pad = 4;
    const s = Obs.checkStaticCollision(ax, ay, bx, by, level, pad);
    if (s.hit) return s;

    const m = checkMoverCollision(ax, ay, bx, by, level.movers, moverTime, pad);
    if (m.hit) return m;

    return { hit: false, near: s.near || m.near };
  }

  function getPenaltyMessage(kind) {
    const map = {
      rock: 'Ridge collision! Route around obstacles (-3s)',
      blocked: 'Path unavailable! Collapsed zone blocks direct route (-3s)',
      fire: 'Geothermal vent! Reroute away from heat (-3s)',
      acid: 'Acid danger zone! Path dissolved (-3s)',
      danger: 'Radiation zone! Find a safe detour (-3s)',
      barrier: 'Moving barrier impact! Time your draw carefully (-3s)',
      zone_mover: 'Moving danger zone! Wait for a safe opening (-3s)',
      storm: 'Storm cell hit! Slip through after it passes (-3s)',
      drone: 'Patrol drone hit! Wait for clear corridor (-3s)',
    };
    return map[kind] || 'Hazard strike! Safe path severed (-3s)';
  }

  function drawTrack(ctx, m) {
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

  function drawHazard(ctx, m, pos, time) {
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

  global.SNP = global.SNP || {};
  global.SNP.Hazards = {
    getPosition,
    checkMoverCollision,
    checkSegmentSafety,
    getPenaltyMessage,
    drawTrack,
    drawHazard,
  };
})(window);
