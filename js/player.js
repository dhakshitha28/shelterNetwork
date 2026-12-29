/* Shelter Network - Player Path Drawing, Editing, Cost & Conduit Renderer */
(function (global) {
  'use strict';

  const Obs = global.SNP.Obstacles;

  function segmentCost(ax, ay, bx, by, zones) {
    const len = Obs.dist(ax, ay, bx, by);
    if (!zones || zones.length === 0) return len;
    return Obs.isInIceZone((ax + bx) * 0.5, (ay + by) * 0.5, zones) ? len * 1.5 : len;
  }

  function computePathCost(points, zones) {
    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
      total += segmentCost(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y, zones);
    }
    return total;
  }

  function simplifyPath(points, minSpacing) {
    if (points.length <= 2) return points.slice();
    const out = [points[0]];
    let last = points[0];
    for (let i = 1; i < points.length - 1; i++) {
      if (Obs.dist(last.x, last.y, points[i].x, points[i].y) >= minSpacing) {
        out.push(points[i]);
        last = points[i];
      }
    }
    out.push(points[points.length - 1]);
    return out;
  }

  function findPathAt(x, y, paths, maxDist) {
    const limit = maxDist || 12;
    for (let i = paths.length - 1; i >= 0; i--) {
      const pts = paths[i].points;
      for (let j = 0; j < pts.length - 1; j++) {
        if (Obs.distPointToSeg(x, y, pts[j].x, pts[j].y, pts[j + 1].x, pts[j + 1].y) <= limit) {
          return i;
        }
      }
    }
    return -1;
  }

  function strokePolyline(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }

  function drawCompletedPath(ctx, pts, powered, hovered, time) {
    if (pts.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = powered
      ? 'rgba(56, 242, 194, 0.14)'
      : 'rgba(140, 165, 185, 0.08)';
    ctx.lineWidth = hovered ? 28 : 22;
    strokePolyline(ctx, pts);

    ctx.strokeStyle = hovered ? '#3e1e24' : 'rgba(8, 15, 22, 0.9)';
    ctx.lineWidth = hovered ? 12 : 10;
    strokePolyline(ctx, pts);

    ctx.strokeStyle = hovered ? '#ff6b78' : powered ? '#38f2c2' : '#7892a4';
    ctx.lineWidth = hovered ? 4.5 : 3.8;
    strokePolyline(ctx, pts);

    // Animated light pulses travelling along powered safe paths
    if (powered && !hovered) {
      let total = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        total += Obs.dist(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      }
      const count = Math.max(1, Math.floor(total / 120));
      for (let k = 0; k < count; k++) {
        const target = (((time * 95) + (k * total) / count) % total);
        let acc = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const seg = Obs.dist(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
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

  function drawActivePath(ctx, drawing, cableBudget, usedBudget) {
    if (!drawing || drawing.points.length < 2) return;
    const col = drawing.overBudget ? '#ff4d5a' : drawing.nearDanger ? '#ffaa3b' : '#38f2c2';
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = drawing.overBudget
      ? 'rgba(255,77,90,0.22)'
      : drawing.nearDanger
      ? 'rgba(255,170,59,0.2)'
      : 'rgba(56,242,194,0.2)';
    ctx.lineWidth = 22;
    strokePolyline(ctx, drawing.points);

    ctx.strokeStyle = 'rgba(8, 14, 20, 0.85)';
    ctx.lineWidth = 9;
    strokePolyline(ctx, drawing.points);

    ctx.strokeStyle = col;
    ctx.lineWidth = 4;
    strokePolyline(ctx, drawing.points);

    const tail = drawing.points[drawing.points.length - 1];
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tail.x, tail.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const left = Math.round(cableBudget - usedBudget - drawing.cost);
    ctx.font = 'bold 11px "Cascadia Code", Consolas, monospace';
    ctx.fillStyle = 'rgba(10, 17, 24, 0.86)';
    ctx.fillRect(tail.x + 12, tail.y - 24, 72, 20);
    ctx.fillStyle = left < 0 ? '#ff6b78' : col;
    ctx.fillText(left < 0 ? 'NO CABLE' : `${left}m left`, tail.x + 18, tail.y - 10);
    ctx.restore();
  }

  global.SNP = global.SNP || {};
  global.SNP.Player = {
    segmentCost,
    computePathCost,
    simplifyPath,
    findPathAt,
    drawCompletedPath,
    drawActivePath,
  };
})(window);
