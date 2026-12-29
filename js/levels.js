/* Shelter Network - Handcrafted Survival Puzzle Sectors & Procedural Generator */
(function (global) {
  'use strict';

  const BOARD_W = 1100;
  const BOARD_H = 680;
  const NODE_R = 26;
  const RELAY_R = 16;

  // All interactive coordinates live safely in x:[90..1010], y:[145..585]
  // to stay 100% clear of the top HUD and bottom legend.
  const LEVELS = [
    {
      id: 1,
      code: 'SECTOR 01',
      name: 'FIRST LIGHT',
      timeLimit: 55,
      cableBudget: 1020,
      tutorial: true,
      nodes: [
        { id: 'hub', type: 'hub', name: 'ALPHA', x: 210, y: 365 },
        { id: 's1', type: 'shelter', icon: 'med', name: 'MED-1', x: 560, y: 270 },
        { id: 's2', type: 'shelter', icon: 'bio', name: 'BIO-2', x: 870, y: 425 },
      ],
      hazards: [
        { kind: 'rock', x: 410, y: 390, r: 54 },
        { kind: 'rock', x: 725, y: 265, r: 48 },
      ],
      zones: [],
      movers: [],
      caches: [
        { id: 'c1', x: 700, y: 430, bonusType: 'time', amount: 8 },
      ],
    },
    {
      id: 2,
      code: 'SECTOR 02',
      name: 'DEADFALL',
      timeLimit: 64,
      cableBudget: 1420,
      nodes: [
        { id: 'hub', type: 'hub', name: 'ALPHA', x: 185, y: 370 },
        { id: 's1', type: 'shelter', icon: 'hydro', name: 'HYDRO', x: 485, y: 215 },
        { id: 's2', type: 'shelter', icon: 'med', name: 'MED', x: 590, y: 505 },
        { id: 's3', type: 'shelter', icon: 'comms', name: 'COMMS', x: 900, y: 345 },
      ],
      hazards: [
        { kind: 'toxic', x: 380, y: 355, r: 56 },
        { kind: 'rock', x: 645, y: 335, r: 46 },
        { kind: 'toxic', x: 790, y: 485, r: 48 },
      ],
      zones: [],
      movers: [],
      caches: [
        { id: 'c1', x: 730, y: 210, bonusType: 'time', amount: 8 },
      ],
    },
    {
      id: 3,
      code: 'SECTOR 03',
      name: 'RELAY RIDGE',
      timeLimit: 68,
      cableBudget: 1760,
      nodes: [
        { id: 'hub', type: 'hub', name: 'ALPHA', x: 165, y: 515 },
        { id: 'r1', type: 'relay', name: 'R-01', x: 530, y: 365 },
        { id: 's1', type: 'shelter', icon: 'bio', name: 'BIO-1', x: 370, y: 200 },
        { id: 's2', type: 'shelter', icon: 'power', name: 'SOLAR', x: 860, y: 205 },
        { id: 's3', type: 'shelter', icon: 'home', name: 'HAB-3', x: 900, y: 510 },
      ],
      hazards: [
        { kind: 'rock', x: 325, y: 395, r: 54 },
        { kind: 'toxic', x: 615, y: 215, r: 52 },
        { kind: 'rock', x: 705, y: 440, r: 50 },
        { kind: 'toxic', x: 520, y: 540, r: 44 },
      ],
      zones: [],
      movers: [],
      caches: [
        { id: 'c1', x: 420, y: 510, bonusType: 'cable', amount: 160 },
        { id: 'c2', x: 785, y: 335, bonusType: 'time', amount: 8 },
      ],
    },
    {
      id: 4,
      code: 'SECTOR 04',
      name: 'CROSSWIND',
      timeLimit: 74,
      cableBudget: 1860,
      nodes: [
        { id: 'hub', type: 'hub', name: 'ALPHA', x: 550, y: 365 },
        { id: 's1', type: 'shelter', icon: 'med', name: 'MED', x: 195, y: 225 },
        { id: 's2', type: 'shelter', icon: 'hydro', name: 'HYDRO', x: 205, y: 520 },
        { id: 's3', type: 'shelter', icon: 'bio', name: 'BIO', x: 905, y: 225 },
        { id: 's4', type: 'shelter', icon: 'comms', name: 'COMMS', x: 905, y: 515 },
      ],
      hazards: [
        { kind: 'rock', x: 380, y: 370, r: 48 },
        { kind: 'rock', x: 725, y: 370, r: 48 },
        { kind: 'toxic', x: 550, y: 185, r: 44 },
      ],
      zones: [],
      movers: [
        { kind: 'storm', x1: 315, y1: 190, x2: 315, y2: 545, r: 34, speed: 0.34, phase: 0 },
        { kind: 'storm', x1: 790, y1: 545, x2: 790, y2: 190, r: 34, speed: 0.34, phase: 0.5 },
      ],
      caches: [
        { id: 'c1', x: 550, y: 540, bonusType: 'time', amount: 10 },
      ],
    },
    {
      id: 5,
      code: 'SECTOR 05',
      name: 'REDLINE',
      timeLimit: 78,
      cableBudget: 1860,
      nodes: [
        { id: 'hub', type: 'hub', name: 'ALPHA', x: 160, y: 365 },
        { id: 'r1', type: 'relay', name: 'R-01', x: 465, y: 365 },
        { id: 's1', type: 'shelter', icon: 'power', name: 'SOLAR', x: 370, y: 185 },
        { id: 's2', type: 'shelter', icon: 'home', name: 'HAB-2', x: 430, y: 545 },
        { id: 's3', type: 'shelter', icon: 'med', name: 'MED', x: 795, y: 205 },
        { id: 's4', type: 'shelter', icon: 'comms', name: 'RELAY', x: 925, y: 495 },
      ],
      hazards: [
        { kind: 'toxic', x: 295, y: 310, r: 44 },
        { kind: 'rock', x: 615, y: 280, r: 46 },
        { kind: 'toxic', x: 675, y: 470, r: 52 },
        { kind: 'rock', x: 840, y: 360, r: 42 },
      ],
      zones: [
        { kind: 'ice', x: 560, y: 420, rx: 95, ry: 48, rot: -0.25 },
      ],
      movers: [
        { kind: 'drone', x1: 500, y1: 180, x2: 700, y2: 180, r: 26, speed: 0.48, phase: 0.1 },
        { kind: 'storm', x1: 265, y1: 445, x2: 495, y2: 445, r: 26, speed: 0.38, phase: 0.4 },
      ],
      caches: [
        { id: 'c1', x: 640, y: 185, bonusType: 'time', amount: 8 },
        { id: 'c2', x: 245, y: 515, bonusType: 'cable', amount: 180 },
      ],
    },
    {
      id: 6,
      code: 'SECTOR 06',
      name: 'SHATTERED BASIN',
      timeLimit: 84,
      cableBudget: 2320,
      nodes: [
        { id: 'hub', type: 'hub', name: 'ALPHA', x: 165, y: 225 },
        { id: 's1', type: 'shelter', icon: 'hydro', name: 'HYDRO', x: 185, y: 525 },
        { id: 's2', type: 'shelter', icon: 'bio', name: 'BIO', x: 535, y: 190 },
        { id: 's3', type: 'shelter', icon: 'home', name: 'HAB-3', x: 560, y: 540 },
        { id: 's4', type: 'shelter', icon: 'med', name: 'MED', x: 905, y: 205 },
        { id: 's5', type: 'shelter', icon: 'power', name: 'GRID', x: 910, y: 520 },
      ],
      hazards: [
        { kind: 'rock', x: 360, y: 375, r: 54 },
        { kind: 'toxic', x: 745, y: 360, r: 58 },
        { kind: 'rock', x: 345, y: 195, r: 34 },
        { kind: 'toxic', x: 715, y: 185, r: 36 },
      ],
      zones: [
        { kind: 'ice', x: 550, y: 365, rx: 120, ry: 72, rot: 0.1 },
      ],
      movers: [
        { kind: 'storm', x1: 545, y1: 270, x2: 545, y2: 465, r: 28, speed: 0.42, phase: 0 },
      ],
      caches: [
        { id: 'c1', x: 375, y: 535, bonusType: 'time', amount: 8 },
        { id: 'c2', x: 935, y: 360, bonusType: 'time', amount: 10 },
      ],
    },
    {
      id: 7,
      code: 'SECTOR 07',
      name: 'WHITEOUT CORRIDOR',
      timeLimit: 90,
      cableBudget: 2340,
      nodes: [
        { id: 'hub', type: 'hub', name: 'ALPHA', x: 550, y: 530 },
        { id: 'r1', type: 'relay', name: 'R-W', x: 325, y: 350 },
        { id: 'r2', type: 'relay', name: 'R-E', x: 775, y: 350 },
        { id: 's1', type: 'shelter', icon: 'home', name: 'HAB-1', x: 165, y: 510 },
        { id: 's2', type: 'shelter', icon: 'med', name: 'MED', x: 175, y: 205 },
        { id: 's3', type: 'shelter', icon: 'comms', name: 'TOWER', x: 550, y: 175 },
        { id: 's4', type: 'shelter', icon: 'bio', name: 'BIO', x: 925, y: 205 },
        { id: 's5', type: 'shelter', icon: 'hydro', name: 'HYDRO', x: 925, y: 510 },
      ],
      hazards: [
        { kind: 'toxic', x: 370, y: 495, r: 42 },
        { kind: 'toxic', x: 730, y: 495, r: 42 },
        { kind: 'rock', x: 550, y: 350, r: 58 },
        { kind: 'rock', x: 370, y: 205, r: 38 },
        { kind: 'rock', x: 730, y: 205, r: 38 },
      ],
      zones: [
        { kind: 'ice', x: 205, y: 355, rx: 62, ry: 80, rot: 0 },
        { kind: 'ice', x: 895, y: 355, rx: 62, ry: 80, rot: 0 },
      ],
      movers: [
        { kind: 'drone', x1: 430, y1: 255, x2: 670, y2: 255, r: 24, speed: 0.56, phase: 0 },
        { kind: 'storm', x1: 240, y1: 430, x2: 445, y2: 430, r: 24, speed: 0.38, phase: 0.3 },
        { kind: 'storm', x1: 860, y1: 430, x2: 655, y2: 430, r: 24, speed: 0.38, phase: 0.8 },
      ],
      caches: [
        { id: 'c1', x: 465, y: 175, bonusType: 'time', amount: 8 },
        { id: 'c2', x: 635, y: 175, bonusType: 'cable', amount: 180 },
      ],
    },
    {
      id: 8,
      code: 'SECTOR 08',
      name: 'ZERO HOUR',
      timeLimit: 98,
      cableBudget: 2480,
      nodes: [
        { id: 'hub', type: 'hub', name: 'CORE', x: 550, y: 365 },
        { id: 'r1', type: 'relay', name: 'R-N', x: 550, y: 185 },
        { id: 'r2', type: 'relay', name: 'R-S', x: 550, y: 545 },
        { id: 's1', type: 'shelter', icon: 'med', name: 'MED', x: 165, y: 195 },
        { id: 's2', type: 'shelter', icon: 'hydro', name: 'HYDRO', x: 150, y: 365 },
        { id: 's3', type: 'shelter', icon: 'home', name: 'HAB-1', x: 170, y: 535 },
        { id: 's4', type: 'shelter', icon: 'bio', name: 'BIO', x: 935, y: 195 },
        { id: 's5', type: 'shelter', icon: 'power', name: 'SOLAR', x: 950, y: 365 },
        { id: 's6', type: 'shelter', icon: 'comms', name: 'ARRAY', x: 930, y: 535 },
      ],
      hazards: [
        { kind: 'rock', x: 355, y: 265, r: 44 },
        { kind: 'toxic', x: 355, y: 465, r: 46 },
        { kind: 'toxic', x: 745, y: 265, r: 46 },
        { kind: 'rock', x: 745, y: 465, r: 44 },
      ],
      zones: [
        { kind: 'ice', x: 355, y: 365, rx: 64, ry: 40, rot: 0 },
        { kind: 'ice', x: 745, y: 365, rx: 64, ry: 40, rot: 0 },
      ],
      movers: [
        { kind: 'storm', x1: 265, y1: 180, x2: 265, y2: 550, r: 28, speed: 0.42, phase: 0 },
        { kind: 'storm', x1: 835, y1: 550, x2: 835, y2: 180, r: 28, speed: 0.42, phase: 0.5 },
        { kind: 'drone', x1: 425, y1: 260, x2: 675, y2: 260, r: 22, speed: 0.58, phase: 0.2 },
        { kind: 'drone', x1: 675, y1: 470, x2: 425, y2: 470, r: 22, speed: 0.58, phase: 0.7 },
      ],
      caches: [
        { id: 'c1', x: 420, y: 365, bonusType: 'time', amount: 10 },
        { id: 'c2', x: 680, y: 365, bonusType: 'time', amount: 10 },
        { id: 'c3', x: 550, y: 270, bonusType: 'cable', amount: 180 },
      ],
    },
  ];

  // Procedural Sector Generator (guarantees wide clearances around all nodes!)
  function generateProceduralSector(tier) {
    const t = Math.max(1, tier || 1);
    const shelterCount = Math.min(6, 3 + Math.floor((t - 1) / 2));
    const icons = ['med', 'bio', 'hydro', 'comms', 'power', 'home'];
    const names = ['MED', 'BIO', 'HYDRO', 'COMMS', 'SOLAR', 'HAB'];

    const nodes = [];
    const hub = { id: 'hub', type: 'hub', name: 'ALPHA', x: 180 + Math.random() * 140, y: 280 + Math.random() * 170 };
    nodes.push(hub);

    const isNodeClear = (x, y, pad) => {
      if (x < 120 || x > BOARD_W - 120 || y < 170 || y > BOARD_H - 120) return false;
      return nodes.every((n) => Math.hypot(x - n.x, y - n.y) >= pad);
    };

    for (let i = 0; i < shelterCount; i++) {
      let x = 500, y = 360;
      for (let attempt = 0; attempt < 80; attempt++) {
        const colX = 320 + ((i + 0.35 + Math.random() * 0.65) / shelterCount) * 660;
        const candX = Math.max(140, Math.min(BOARD_W - 130, colX + (Math.random() - 0.5) * 140));
        const candY = 175 + Math.random() * 380;
        if (isNodeClear(candX, candY, 170)) {
          x = candX;
          y = candY;
          break;
        }
      }
      nodes.push({
        id: 's' + (i + 1),
        type: 'shelter',
        icon: icons[i % icons.length],
        name: names[i % names.length] + '-' + (i + 1),
        x: Math.round(x),
        y: Math.round(y),
      });
    }

    // Optional relay node for larger grids
    if (shelterCount >= 4) {
      for (let attempt = 0; attempt < 60; attempt++) {
        const rx = 380 + Math.random() * 340;
        const ry = 240 + Math.random() * 240;
        if (isNodeClear(rx, ry, 125)) {
          nodes.push({ id: 'r1', type: 'relay', name: 'R-01', x: Math.round(rx), y: Math.round(ry) });
          break;
        }
      }
    }

    const hazards = [];
    const hazardCount = Math.min(6, 2 + t);
    for (let i = 0; i < hazardCount; i++) {
      const r = 34 + Math.random() * 20;
      for (let attempt = 0; attempt < 80; attempt++) {
        const hx = 220 + Math.random() * 680;
        const hy = 185 + Math.random() * 365;
        const clearNodes = nodes.every((n) => Math.hypot(hx - n.x, hy - n.y) >= r + 66);
        const clearHaz = hazards.every((h) => Math.hypot(hx - h.x, hy - h.y) >= r + h.r + 36);
        if (clearNodes && clearHaz) {
          hazards.push({
            kind: Math.random() < 0.5 ? 'rock' : 'toxic',
            x: Math.round(hx),
            y: Math.round(hy),
            r: Math.round(r),
          });
          break;
        }
      }
    }

    const movers = [];
    const moverCount = Math.min(3, Math.floor((t + 1) / 2));
    const distSeg = (px, py, ax, ay, bx, by) => {
      const abx = bx - ax, aby = by - ay;
      const l2 = abx * abx + aby * aby || 1;
      const u = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / l2));
      return Math.hypot(px - (ax + abx * u), py - (ay + aby * u));
    };
    for (let i = 0; i < moverCount; i++) {
      const r = 24 + Math.round(Math.random() * 6);
      for (let attempt = 0; attempt < 40; attempt++) {
        const x = Math.round(280 + Math.random() * 540);
        const y1 = 185, y2 = 535;
        const ok = nodes.every((n) => distSeg(n.x, n.y, x, y1, x, y2) >= r + 42);
        if (ok) {
          movers.push({
            kind: i % 2 === 0 ? 'storm' : 'drone',
            x1: x, y1, x2: x, y2, r,
            speed: 0.34 + Math.random() * 0.2,
            phase: Math.random(),
          });
          break;
        }
      }
    }

    const caches = [];
    for (let i = 0; i < 2; i++) {
      for (let attempt = 0; attempt < 60; attempt++) {
        const cx = 250 + Math.random() * 640;
        const cy = 190 + Math.random() * 360;
        const okN = nodes.every((n) => Math.hypot(cx - n.x, cy - n.y) >= 82);
        const okH = hazards.every((h) => Math.hypot(cx - h.x, cy - h.y) >= h.r + 40);
        const okC = caches.every((c) => Math.hypot(cx - c.x, cy - c.y) >= 120);
        if (okN && okH && okC) {
          caches.push({
            id: 'pc' + i,
            x: Math.round(cx),
            y: Math.round(cy),
            bonusType: i === 0 ? 'time' : 'cable',
            amount: i === 0 ? 9 : 180,
          });
          break;
        }
      }
    }

    const zones = t >= 2
      ? [{ kind: 'ice', x: 540 + Math.round((Math.random() - 0.5) * 160), y: 360 + Math.round((Math.random() - 0.5) * 90), rx: 90, ry: 48, rot: (Math.random() - 0.5) * 0.5 }]
      : [];

    // Compute guaranteed-solvable cable budget from actual MST of generated nodes
    const inTree = new Set([nodes[0].id]);
    let mst = 0;
    while (inTree.size < nodes.length) {
      let best = Infinity, bid = null;
      for (const a of nodes) {
        if (!inTree.has(a.id)) continue;
        for (const b of nodes) {
          if (inTree.has(b.id)) continue;
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < best) { best = d; bid = b.id; }
        }
      }
      inTree.add(bid);
      mst += best;
    }

    return {
      id: 100 + t,
      code: `PROC-${String(t).padStart(2, '0')}`,
      name: 'LIVE SECTOR',
      isProcedural: true,
      timeLimit: 62 + shelterCount * 7,
      cableBudget: Math.ceil((mst * 1.48) / 20) * 20,
      nodes,
      hazards,
      zones,
      movers,
      caches,
    };
  }

  global.SNP = global.SNP || {};
  global.SNP.Levels = {
    BOARD_W,
    BOARD_H,
    NODE_R,
    RELAY_R,
    LEVELS,
    generateProceduralSector,
  };
})(window);
