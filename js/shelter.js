/* Shelter Network - Shelter & Relay Node System, Icons & BFS Connection Validator */
(function (global) {
  'use strict';

  const L = global.SNP.Levels;

  function radius(node) {
    return node.type === 'relay' ? L.RELAY_R : L.NODE_R;
  }

  function findAt(x, y, nodes, extraPad) {
    let best = null;
    let bestD = Infinity;
    const pad = extraPad || 14;
    for (const n of nodes) {
      const d = Math.hypot(x - n.x, y - n.y);
      if (d <= radius(n) + pad && d < bestD) {
        best = n;
        bestD = d;
      }
    }
    return best;
  }

  // BFS graph traversal from Core Hub through committed safe paths
  function solveNetwork(level, paths) {
    const adj = new Map();
    for (const n of level.nodes) adj.set(n.id, []);

    for (const p of paths) {
      if (adj.has(p.fromId) && adj.has(p.toId)) {
        adj.get(p.fromId).push(p.toId);
        adj.get(p.toId).push(p.fromId);
      }
    }

    const powered = new Set();
    const hub = level.nodes.find((n) => n.type === 'hub');
    if (hub) {
      const queue = [hub.id];
      powered.add(hub.id);
      while (queue.length > 0) {
        const cur = queue.shift();
        for (const nxt of adj.get(cur) || []) {
          if (!powered.has(nxt)) {
            powered.add(nxt);
            queue.push(nxt);
          }
        }
      }
    }

    const shelters = level.nodes.filter((n) => n.type === 'shelter');
    const linkedShelters = shelters.filter((s) => powered.has(s.id)).length;
    const totalUsed = paths.reduce((sum, p) => sum + p.cost, 0);

    return {
      powered,
      linkedShelters,
      totalShelters: shelters.length,
      allLinked: linkedShelters === shelters.length && shelters.length > 0,
      totalUsed,
    };
  }

  function drawPolygon(ctx, sides, r) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawIcon(ctx, icon, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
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
      ctx.beginPath();
      ctx.moveTo(-10, 1); ctx.lineTo(0, -9); ctx.lineTo(10, 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-7, 1, 14, 8);
    }
    ctx.restore();
  }

  function drawCache(ctx, cache, time) {
    const bob = Math.sin(time * 3.8 + cache.x * 0.05) * 3;
    const isTime = cache.bonusType === 'time';
    const col = isTime ? '#ffd45c' : '#63d4ff';

    ctx.save();
    ctx.translate(cache.x, cache.y + bob);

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
    drawPolygon(ctx, 6, 15);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 9.5px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = col;
    ctx.fillText(isTime ? `+${cache.amount}s` : `+${cache.amount}m`, 0, 0.5);
    ctx.textBaseline = 'alphabetic';

    ctx.restore();
  }

  function drawNode(ctx, n, powered, hovered, isStart, time) {
    const r = radius(n);
    ctx.save();
    ctx.translate(n.x, n.y);

    // Distress pulse ring for unlinked outpost shelters
    if (n.type === 'shelter' && !powered) {
      const pulse = (time * 0.72 + n.x * 0.01) % 1;
      ctx.strokeStyle = `rgba(255, 170, 59, ${(1 - pulse) * 0.65})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + pulse * 30, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Powered warm / teal halo
    if (powered) {
      const g = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2.1);
      g.addColorStop(0, n.type === 'hub' ? 'rgba(255, 170, 59, 0.36)' : 'rgba(56, 242, 194, 0.32)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    if (hovered || isStart) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ground drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(3, 5, r, 0, Math.PI * 2);
    ctx.fill();

    if (n.type === 'hub') {
      // Sweeping radar cone around Core Hub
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
      drawPolygon(ctx, 8, r);
      ctx.fill();
      ctx.stroke();

      const p = 0.85 + Math.sin(time * 4) * 0.15;
      ctx.fillStyle = '#ffbb4d';
      ctx.beginPath();
      ctx.arc(0, 0, 10 * p, 0, Math.PI * 2);
      ctx.fill();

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
      ctx.fillStyle = powered ? '#182f33' : '#212b34';
      ctx.strokeStyle = powered ? '#38f2c2' : '#ffaa3b';
      ctx.lineWidth = 3;
      drawPolygon(ctx, 6, r);
      ctx.fill();
      ctx.stroke();

      drawIcon(ctx, n.icon, powered ? '#e0fff6' : '#ffcf86');

      const beaconOn = powered ? true : Math.sin(time * 5 + n.x) > -0.15;
      ctx.fillStyle = powered ? '#38f2c2' : beaconOn ? '#ffaa3b' : '#4b3a28';
      ctx.beginPath();
      ctx.arc(0, -r + 5, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.font = 'bold 10px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = n.type === 'hub' ? '#ffd591' : powered ? '#9effe5' : '#d8e4ec';
    ctx.fillText(n.name, 0, r + 15);
    ctx.restore();
  }

  function drawTutorialGuide(ctx, level, time) {
    const a = level.nodes[0];
    const b = level.nodes[1];
    if (!a || !b) return;
    ctx.save();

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

    const drawStep = (x, y, text, color) => {
      ctx.font = 'bold 11px "Cascadia Code", Consolas, monospace';
      const w = ctx.measureText(text).width + 16;
      ctx.fillStyle = 'rgba(9, 16, 24, 0.88)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x - w / 2, y - 12, w, 22, 6);
      else ctx.rect(x - w / 2, y - 12, w, 22);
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

  global.SNP = global.SNP || {};
  global.SNP.Shelter = {
    radius,
    findAt,
    solveNetwork,
    drawPolygon,
    drawIcon,
    drawCache,
    drawNode,
    drawTutorialGuide,
  };
})(window);
