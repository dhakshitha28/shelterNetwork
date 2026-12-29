/* Shelter Network - Geometry, Safety Collision & Network Solver */
(function (global) {
  'use strict';

  const L = global.SNP.Levels;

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

  function getMoverPos(mover, time) {
    // Smooth sinusoidal back-and-forth along segment
    const u = 0.5 - 0.5 * Math.cos((time * mover.speed + mover.phase) * Math.PI * 2);
    return {
      x: mover.x1 + (mover.x2 - mover.x1) * u,
      y: mover.y1 + (mover.y2 - mover.y1) * u,
    };
  }

  function isInEllipse(x, y, z, pad) {
    const dx = x - z.x;
    const dy = y - z.y;
    const c = Math.cos(-z.rot);
    const s = Math.sin(-z.rot);
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    const rx = z.rx + (pad || 0);
    const ry = z.ry + (pad || 0);
    return (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1;
  }

  function isInIceZone(x, y, zones) {
    for (const z of zones) {
      if (z.kind !== 'ice') continue;
      if (isInEllipse(x, y, z, 0)) return true;
    }
    return false;
  }

  function segmentCost(ax, ay, bx, by, zones) {
    const len = dist(ax, ay, bx, by);
    if (!zones || zones.length === 0) return len;
    const midX = (ax + bx) * 0.5;
    const midY = (ay + by) * 0.5;
    return isInIceZone(midX, midY, zones) ? len * 1.5 : len;
  }

  // Returns { hit: boolean, near: boolean, hazard, x, y }
  function checkSegmentSafety(ax, ay, bx, by, level, time) {
    const pad = 4; // half-width of safe path conduit
    let near = false;

    for (const h of level.hazards) {
      const d = distPointToSeg(h.x, h.y, ax, ay, bx, by);
      if (d < h.r + pad) {
        return { hit: true, near: true, kind: h.kind, x: (ax + bx) * 0.5, y: (ay + by) * 0.5 };
      }
      if (d < h.r + pad + 20) near = true;
    }

    for (const m of level.movers) {
      const pos = getMoverPos(m, time);
      const d = distPointToSeg(pos.x, pos.y, ax, ay, bx, by);
      if (d < m.r + pad) {
        return { hit: true, near: true, kind: m.kind, x: pos.x, y: pos.y };
      }
      if (d < m.r + pad + 24) near = true;
    }

    // Elliptical environmental danger / blocked zones (sample start, mid, end)
    if (level.zones) {
      const mx = (ax + bx) * 0.5;
      const my = (ay + by) * 0.5;
      for (const z of level.zones) {
        if (z.kind === 'ice') continue;
        if (isInEllipse(ax, ay, z, pad) || isInEllipse(mx, my, z, pad) || isInEllipse(bx, by, z, pad)) {
          return { hit: true, near: true, kind: z.kind, x: mx, y: my };
        }
        if (isInEllipse(mx, my, z, pad + 18)) near = true;
      }
    }

    return { hit: false, near };
  }

  function checkPointSafety(x, y, level, time) {
    return checkSegmentSafety(x, y, x, y, level, time);
  }

  // Smoothly reduce redundant dense mouse points while keeping corners sharp
  function simplifyPath(points, minSpacing) {
    if (points.length <= 2) return points.slice();
    const out = [points[0]];
    let last = points[0];
    for (let i = 1; i < points.length - 1; i++) {
      if (dist(last.x, last.y, points[i].x, points[i].y) >= minSpacing) {
        out.push(points[i]);
        last = points[i];
      }
    }
    out.push(points[points.length - 1]);
    return out;
  }

  function nodeRadius(node) {
    return node.type === 'relay' ? L.RELAY_R : L.NODE_R;
  }

  function findNodeAt(x, y, nodes, extraPad) {
    let best = null;
    let bestD = Infinity;
    const pad = extraPad || 14;
    for (const n of nodes) {
      const d = dist(x, y, n.x, n.y);
      const limit = nodeRadius(n) + pad;
      if (d <= limit && d < bestD) {
        best = n;
        bestD = d;
      }
    }
    return best;
  }

  // Compute BFS connectivity from Core Hub through completed paths
  function solveNetwork(level, paths) {
    const adj = new Map();
    const nodeMap = new Map();
    for (const n of level.nodes) {
      adj.set(n.id, []);
      nodeMap.set(n.id, n);
    }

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
    const totalUsed = paths.reduce((acc, p) => acc + p.cost, 0);

    return {
      powered,
      linkedShelters,
      totalShelters: shelters.length,
      allLinked: linkedShelters === shelters.length && shelters.length > 0,
      totalUsed,
    };
  }

  // Find a completed path close to pointer (for right-click erasing)
  function findPathAt(x, y, paths, maxDist) {
    const limit = maxDist || 12;
    for (let i = paths.length - 1; i >= 0; i--) {
      const pts = paths[i].points;
      for (let j = 0; j < pts.length - 1; j++) {
        if (distPointToSeg(x, y, pts[j].x, pts[j].y, pts[j + 1].x, pts[j + 1].y) <= limit) {
          return i;
        }
      }
    }
    return -1;
  }

  global.SNP = global.SNP || {};
  global.SNP.Geo = {
    dist,
    distPointToSeg,
    getMoverPos,
    isInEllipse,
    isInIceZone,
    segmentCost,
    checkSegmentSafety,
    checkPointSafety,
    simplifyPath,
    nodeRadius,
    findNodeAt,
    solveNetwork,
    findPathAt,
  };
})(window);
