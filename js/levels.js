/* Shelter Network - 5 Escalating Playable Levels + Procedural Mode */
(function (global) {
  'use strict';

  const BOARD_W = 1100;
  const BOARD_H = 680;
  const NODE_R = 26;
  const RELAY_R = 16;

  // All interactive coordinates stay safely in x:[110..990], y:[165..555]
  // to stay clear of the top HUD and bottom legend.
  const LEVELS = [
    // LEVEL 1: Basic shelter connection (2 shelters, static obstacles only, simple guide)
    {
      id: 1,
      code: 'LEVEL 1',
      name: 'BASIC CONNECTION',
      timeLimit: 60,
      cableBudget: 900,
      tutorial: true,
      instruction: 'Drag from ALPHA, curve around the rock ridges, and connect to BETA.',
      nodes: [
        { id: 'hub', type: 'hub', name: 'ALPHA', x: 220, y: 365 },
        { id: 's1', type: 'shelter', icon: 'home', name: 'BETA', x: 870, y: 365 },
      ],
      hazards: [
        { kind: 'rock', x: 465, y: 365, r: 58 },
        { kind: 'rock', x: 675, y: 455, r: 46 },
      ],
      zones: [],
      movers: [],
      caches: [],
    },

    // LEVEL 2: Multiple shelter connections (4 shelters, 5 static obstacles, limited timer, tighter corridors)
    {
      id: 2,
      code: 'LEVEL 2',
      name: 'NARROW CORRIDOR',
      timeLimit: 48,
      cableBudget: 1460,
      instruction: 'Limited time! Connect all 3 outposts cleanly through narrow gaps.',
      nodes: [
        { id: 'hub', type: 'hub', name: 'ALPHA', x: 175, y: 365 },
        { id: 's1', type: 'shelter', icon: 'med', name: 'MED', x: 495, y: 195 },
        { id: 's2', type: 'shelter', icon: 'hydro', name: 'HYDRO', x: 515, y: 535 },
        { id: 's3', type: 'shelter', icon: 'bio', name: 'BIO', x: 905, y: 365 },
      ],
      hazards: [
        { kind: 'rock', x: 325, y: 290, r: 42 },
        { kind: 'rock', x: 345, y: 455, r: 42 },
        { kind: 'toxic', x: 525, y: 365, r: 52 },
        { kind: 'rock', x: 710, y: 265, r: 44 },
        { kind: 'toxic', x: 720, y: 465, r: 44 },
      ],
      zones: [],
      movers: [],
      caches: [
        { id: 'c1', x: 655, y: 365, bonusType: 'time', amount: 6 },
      ],
    },

    // LEVEL 3: Dangerous Zones (large blocked/environmental areas make direct paths unavailable!)
    {
      id: 3,
      code: 'LEVEL 3',
      name: 'DANGEROUS ZONES',
      timeLimit: 58,
      cableBudget: 1740,
      instruction: 'Direct paths are blocked! Route around radiation, vents & collapsed zones.',
      nodes: [
        { id: 'hub', type: 'hub', name: 'ALPHA', x: 160, y: 365 },
        { id: 's1', type: 'shelter', icon: 'bio', name: 'BIO', x: 525, y: 185 },
        { id: 's2', type: 'shelter', icon: 'power', name: 'SOLAR', x: 550, y: 540 },
        { id: 'r1', type: 'relay', name: 'R-01', x: 705, y: 365 },
        { id: 's3', type: 'shelter', icon: 'home', name: 'HAB', x: 930, y: 365 },
      ],
      hazards: [
        { kind: 'fire', x: 335, y: 210, r: 34 },
        { kind: 'rock', x: 380, y: 520, r: 36 },
        { kind: 'fire', x: 575, y: 365, r: 32 },
      ],
      zones: [
        { kind: 'danger', x: 375, y: 365, rx: 92, ry: 68, rot: 0, label: 'RADIATION' },
        { kind: 'blocked', x: 745, y: 215, rx: 86, ry: 48, rot: 0.16, label: 'COLLAPSED' },
        { kind: 'acid', x: 775, y: 518, rx: 84, ry: 48, rot: -0.14, label: 'ACID ZONE' },
        { kind: 'ice', x: 820, y: 365, rx: 56, ry: 38, rot: 0 },
      ],
      movers: [],
      caches: [
        { id: 'c1', x: 555, y: 452, bonusType: 'time', amount: 8 },
      ],
    },

    // LEVEL 4: Moving Hazards (moving barriers + moving danger zones + 5 simultaneous target shelters + increased time)
    {
      id: 4,
      code: 'LEVEL 4',
      name: 'MOVING HAZARDS',
      timeLimit: 95,
      cableBudget: 2360,
      instruction: 'Watch the patrol tracks! Time your paths past moving barriers & danger zones.',
      nodes: [
        { id: 'hub', type: 'hub', name: 'ALPHA', x: 550, y: 365 },
        { id: 's1', type: 'shelter', icon: 'med', name: 'MED', x: 175, y: 200 },
        { id: 's2', type: 'shelter', icon: 'hydro', name: 'HYDRO', x: 175, y: 535 },
        { id: 's3', type: 'shelter', icon: 'bio', name: 'BIO', x: 925, y: 200 },
        { id: 's4', type: 'shelter', icon: 'power', name: 'SOLAR', x: 925, y: 365 },
        { id: 's5', type: 'shelter', icon: 'comms', name: 'COMMS', x: 925, y: 535 },
      ],
      hazards: [
        { kind: 'rock', x: 695, y: 365, r: 34 },
      ],
      zones: [],
      movers: [
        { kind: 'zone_mover', x1: 295, y1: 190, x2: 295, y2: 540, r: 36, speed: 0.30, phase: 0.0 },
        { kind: 'zone_mover', x1: 805, y1: 540, x2: 805, y2: 190, r: 36, speed: 0.30, phase: 0.5 },
        { kind: 'barrier', x1: 410, y1: 245, x2: 690, y2: 245, r: 26, speed: 0.42, phase: 0.2 },
        { kind: 'barrier', x1: 690, y1: 485, x2: 410, y2: 485, r: 26, speed: 0.42, phase: 0.7 },
        { kind: 'storm', x1: 350, y1: 365, x2: 448, y2: 365, r: 24, speed: 0.48, phase: 0.35 },
      ],
      caches: [
        { id: 'c1', x: 550, y: 175, bonusType: 'time', amount: 8 },
        { id: 'c2', x: 550, y: 555, bonusType: 'time', amount: 8 },
      ],
    },

    // LEVEL 5: ULTIMATE SURVIVAL (Larger 1320x790 map, 7 shelters + 2 relays, ALL static & dynamic hazards, challenging timer!)
    {
      id: 5,
      code: 'LEVEL 5',
      name: 'ULTIMATE SURVIVAL',
      isFinal: true,
      boardW: 1320,
      boardH: 790,
      timeLimit: 84,
      cableBudget: 3040,
      instruction: 'FINAL LEVEL! Expanded map — link all 7 shelters before the storm consumes all!',
      nodes: [
        { id: 'hub', type: 'hub', name: 'ALPHA', x: 660, y: 425 },
        { id: 'r1', type: 'relay', name: 'R-N', x: 660, y: 215 },
        { id: 'r2', type: 'relay', name: 'R-S', x: 660, y: 635 },
        { id: 's1', type: 'shelter', icon: 'med', name: 'MED', x: 150, y: 200 },
        { id: 's2', type: 'shelter', icon: 'hydro', name: 'HYDRO', x: 145, y: 425 },
        { id: 's3', type: 'shelter', icon: 'home', name: 'HAB', x: 155, y: 650 },
        { id: 's4', type: 'shelter', icon: 'bio', name: 'BIO', x: 1165, y: 200 },
        { id: 's5', type: 'shelter', icon: 'power', name: 'SOLAR', x: 1170, y: 425 },
        { id: 's6', type: 'shelter', icon: 'comms', name: 'COMMS', x: 1160, y: 650 },
      ],
      hazards: [
        { kind: 'rock', x: 405, y: 285, r: 44 },
        { kind: 'fire', x: 410, y: 560, r: 36 },
        { kind: 'toxic', x: 910, y: 285, r: 44 },
        { kind: 'rock', x: 910, y: 565, r: 44 },
      ],
      zones: [
        { kind: 'blocked', x: 445, y: 165, rx: 68, ry: 34, rot: 0, label: 'COLLAPSED' },
        { kind: 'acid', x: 875, y: 678, rx: 68, ry: 34, rot: 0, label: 'ACID ZONE' },
        { kind: 'ice', x: 410, y: 425, rx: 68, ry: 40, rot: 0 },
        { kind: 'ice', x: 910, y: 425, rx: 68, ry: 40, rot: 0 },
      ],
      movers: [
        { kind: 'zone_mover', x1: 275, y1: 185, x2: 275, y2: 665, r: 34, speed: 0.34, phase: 0.0 },
        { kind: 'zone_mover', x1: 1045, y1: 665, x2: 1045, y2: 185, r: 34, speed: 0.34, phase: 0.5 },
        { kind: 'barrier', x1: 505, y1: 315, x2: 815, y2: 315, r: 24, speed: 0.44, phase: 0.15 },
        { kind: 'barrier', x1: 815, y1: 535, x2: 505, y2: 535, r: 24, speed: 0.44, phase: 0.65 },
        { kind: 'drone', x1: 745, y1: 195, x2: 960, y2: 195, r: 22, speed: 0.58, phase: 0.25 },
        { kind: 'storm', x1: 355, y1: 650, x2: 565, y2: 650, r: 24, speed: 0.50, phase: 0.75 },
      ],
      caches: [
        { id: 'c1', x: 520, y: 425, bonusType: 'time', amount: 8 },
        { id: 'c2', x: 800, y: 425, bonusType: 'time', amount: 8 },
        { id: 'c3', x: 660, y: 145, bonusType: 'cable', amount: 200 },
      ],
    },
  ];

  // Procedural bonus mode after the 5 core levels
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
      code: `BONUS ${t}`,
      name: 'LIVE SECTOR',
      isProcedural: true,
      instruction: 'Bonus procedural grid — connect every shelter before zero!',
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
