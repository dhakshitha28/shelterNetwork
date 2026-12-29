/* Delta Aqueduct Gyroscope - Phase 2: Braided Delta Aqueduct Environment */
(function (global) {
  'use strict';

  const WORLD_W = 1200;
  const WORLD_H = 720;

  // Deterministic helper for natural delta island texture dots
  function seededRandom(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // Pre-rendered static stone islands and silt banks for silky-smooth FPS
  let terrainCache = null;

  function buildTerrainCache() {
    const c = document.createElement('canvas');
    c.width = WORLD_W;
    c.height = WORLD_H;
    const g = c.getContext('2d');
    const rand = seededRandom(4021);

    // Deep delta basin water base
    const baseGrad = g.createLinearGradient(0, 0, WORLD_W, WORLD_H);
    baseGrad.addColorStop(0, '#0a2531');
    baseGrad.addColorStop(0.5, '#0e3746');
    baseGrad.addColorStop(1, '#08202a');
    g.fillStyle = baseGrad;
    g.fillRect(0, 0, WORLD_W, WORLD_H);

    // Braided sediment shoals under shallow water
    const shoals = [
      { x: 250, y: 180, rx: 220, ry: 95, rot: -0.18 },
      { x: 960, y: 540, rx: 240, ry: 105, rot: -0.14 },
      { x: 280, y: 575, rx: 190, ry: 75, rot: 0.16 },
      { x: 940, y: 175, rx: 210, ry: 85, rot: 0.12 },
      { x: 600, y: 360, rx: 290, ry: 155, rot: 0 },
    ];
    for (const s of shoals) {
      g.save();
      g.translate(s.x, s.y);
      g.rotate(s.rot);
      const rg = g.createRadialGradient(0, 0, 20, 0, 0, s.rx);
      rg.addColorStop(0, 'rgba(34, 98, 114, 0.45)');
      rg.addColorStop(1, 'rgba(14, 55, 70, 0)');
      g.fillStyle = rg;
      g.beginPath();
      g.ellipse(0, 0, s.rx, s.ry, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // Carved stone delta islands framing the aqueduct lanes
    const islands = [
      // Top-left silt & masonry pier bank
      [
        [30, 30], [340, 30], [310, 128], [240, 178], [135, 196], [30, 170],
      ],
      // Top-right bank
      [
        [860, 30], [1170, 30], [1170, 165], [1055, 192], [935, 168], [890, 112],
      ],
      // Bottom-left bank
      [
        [30, 555], [140, 526], [260, 548], [330, 610], [350, 690], [30, 690],
      ],
      // Bottom-right bank
      [
        [875, 615], [965, 552], [1075, 532], [1170, 560], [1170, 690], [845, 690],
      ],
      // North aqueduct divider island
      [
        [455, 86], [745, 86], [775, 132], [720, 168], [480, 168], [425, 132],
      ],
      // South aqueduct divider island
      [
        [480, 552], [720, 552], [775, 592], [745, 636], [455, 636], [425, 592],
      ],
    ];

    for (const poly of islands) {
      // Soft wet shoreline drop shadow
      g.save();
      g.fillStyle = 'rgba(3, 12, 17, 0.52)';
      g.beginPath();
      g.moveTo(poly[0][0] + 6, poly[0][1] + 9);
      for (let i = 1; i < poly.length; i++) g.lineTo(poly[i][0] + 6, poly[i][1] + 9);
      g.closePath();
      g.fill();

      // Damp silt rim
      g.fillStyle = '#1c3b42';
      g.strokeStyle = 'rgba(92, 200, 212, 0.28)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(poly[0][0], poly[0][1]);
      for (let i = 1; i < poly.length; i++) g.lineTo(poly[i][0], poly[i][1]);
      g.closePath();
      g.fill();
      g.stroke();

      // Dressed limestone inner slab
      g.clip();
      const slabGrad = g.createLinearGradient(0, 0, WORLD_W, WORLD_H);
      slabGrad.addColorStop(0, '#2a4149');
      slabGrad.addColorStop(1, '#1d2f36');
      g.fillStyle = slabGrad;
      g.fillRect(0, 0, WORLD_W, WORLD_H);

      // Subtle masonry seams
      g.strokeStyle = 'rgba(10, 22, 28, 0.45)';
      g.lineWidth = 1.5;
      for (let x = 0; x < WORLD_W; x += 48) {
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x, WORLD_H); g.stroke();
      }
      for (let y = 0; y < WORLD_H; y += 36) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(WORLD_W, y); g.stroke();
      }

      // Moss / silt speckles
      for (let k = 0; k < 220; k++) {
        g.fillStyle = rand() > 0.5 ? 'rgba(98, 165, 145, 0.14)' : 'rgba(217, 164, 65, 0.08)';
        g.fillRect(rand() * WORLD_W, rand() * WORLD_H, 2 + rand() * 4, 2 + rand() * 4);
      }
      g.restore();
    }

    // Subtle stone aqueduct arch ribs crossing the north & south braided lanes
    const bridges = [
      { x1: 315, y1: 140, x2: 455, y2: 140 },
      { x1: 745, y1: 140, x2: 885, y2: 140 },
      { x1: 315, y1: 580, x2: 455, y2: 580 },
      { x1: 745, y1: 580, x2: 885, y2: 580 },
    ];
    for (const b of bridges) {
      g.strokeStyle = 'rgba(217, 164, 65, 0.25)';
      g.lineWidth = 10;
      g.beginPath(); g.moveTo(b.x1, b.y1); g.lineTo(b.x2, b.y2); g.stroke();
      g.strokeStyle = 'rgba(12, 26, 34, 0.55)';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(b.x1, b.y1); g.lineTo(b.x2, b.y2); g.stroke();
    }

    return c;
  }

  // Animated braided current flow paths across the delta
  const CANAL_PATHS = [
    // Upper braided channel
    { yBase: 225, amp: 24, freq: 0.0085, speed: 1.0, phase: 0.0, width: 32 },
    // Main central aqueduct stream
    { yBase: 360, amp: 14, freq: 0.0065, speed: 1.25, phase: 1.4, width: 42 },
    // Lower braided channel
    { yBase: 495, amp: 24, freq: 0.0085, speed: 0.95, phase: 2.8, width: 32 },
    // Narrow outer north spill
    { yBase: 64, amp: 6, freq: 0.012, speed: 0.8, phase: 0.5, width: 12 },
    // Narrow outer south spill
    { yBase: 656, amp: 6, freq: 0.012, speed: 0.8, phase: 2.1, width: 12 },
  ];

  // Current level platforms (Level 1 default: central basin platform)
  function createDefaultPlatforms() {
    return [
      {
        id: 'center-deck',
        x: WORLD_W * 0.5,
        y: WORLD_H * 0.5,
        width: 340,
        height: 44,
        angle: 0,
        angularVel: 0,
        stability: 100,
      },
    ];
  }

  function drawBackground(ctx) {
    if (!terrainCache) terrainCache = buildTerrainCache();
    ctx.drawImage(terrainCache, 0, 0);
  }

  function drawCanals(ctx, time) {
    ctx.save();
    ctx.lineCap = 'round';

    // Flowing glowing current lanes
    for (const c of CANAL_PATHS) {
      // Soft illuminated stream core
      ctx.strokeStyle = 'rgba(28, 134, 158, 0.24)';
      ctx.lineWidth = c.width;
      ctx.beginPath();
      for (let x = 24; x <= WORLD_W - 24; x += 28) {
        const y = c.yBase + Math.sin(x * c.freq + c.phase) * c.amp;
        if (x === 24) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Animated dashed water streaks moving left-to-right
      ctx.strokeStyle = 'rgba(92, 232, 245, 0.28)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([28, 44]);
      ctx.lineDashOffset = -time * 58 * c.speed;
      ctx.beginPath();
      for (let x = 24; x <= WORLD_W - 24; x += 24) {
        const y = c.yBase + Math.sin(x * c.freq + c.phase) * c.amp - 5;
        if (x === 24) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(185, 246, 255, 0.16)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([16, 56]);
      ctx.lineDashOffset = -time * 42 * c.speed - 25;
      ctx.beginPath();
      for (let x = 24; x <= WORLD_W - 24; x += 24) {
        const y = c.yBase + Math.sin(x * c.freq + c.phase) * c.amp + 7;
        if (x === 24) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Gentle concentric ripples around central stone foundation piers
    const piers = [
      { x: WORLD_W * 0.5, y: WORLD_H * 0.5 + 115 },
    ];
    for (const p of piers) {
      for (let k = 0; k < 2; k++) {
        const prog = (time * 0.38 + k * 0.5) % 1;
        ctx.strokeStyle = `rgba(110, 232, 242, ${(1 - prog) * 0.28})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 48 + prog * 95, 16 + prog * 28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function drawPlatforms(ctx, platforms) {
    for (const p of platforms) {
      // Heavy submerged stone support pedestal underneath
      ctx.save();
      ctx.translate(p.x, p.y);

      ctx.fillStyle = 'rgba(4, 14, 20, 0.48)';
      ctx.beginPath();
      ctx.ellipse(0, 96, 62, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Masonry support pylon
      const pylonGrad = ctx.createLinearGradient(-22, 0, 22, 0);
      pylonGrad.addColorStop(0, '#1f333a');
      pylonGrad.addColorStop(0.5, '#3b5760');
      pylonGrad.addColorStop(1, '#18282e');
      ctx.fillStyle = pylonGrad;
      ctx.fillRect(-20, 8, 40, 88);
      ctx.strokeStyle = 'rgba(217, 164, 65, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-20, 8, 40, 88);

      // Pivot bearing socket
      ctx.fillStyle = '#24363d';
      ctx.strokeStyle = '#d9a441';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotated stabilization platform deck
      ctx.rotate(p.angle || 0);
      const hw = p.width * 0.5;
      const hh = p.height * 0.5;

      // Deck shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(-hw + 4, -hh + 8, p.width, p.height);

      // Stone & steel beam deck
      const deckGrad = ctx.createLinearGradient(0, -hh, 0, hh);
      deckGrad.addColorStop(0, '#3e5862');
      deckGrad.addColorStop(0.35, '#2b3f47');
      deckGrad.addColorStop(1, '#1b282e');
      ctx.fillStyle = deckGrad;
      ctx.fillRect(-hw, -hh, p.width, p.height);

      // Brass trim rails along top and bottom edge
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(-hw, -hh, p.width, 5);
      ctx.fillRect(-hw, hh - 5, p.width, 5);

      // Riveted deck plate divisions
      ctx.strokeStyle = 'rgba(10, 22, 28, 0.55)';
      ctx.lineWidth = 2;
      for (let x = -hw + 42; x < hw; x += 42) {
        ctx.beginPath(); ctx.moveTo(x, -hh + 5); ctx.lineTo(x, hh - 5); ctx.stroke();
      }

      // Leveling sightline indicator strips on left & right ends
      ctx.fillStyle = '#38e8f2';
      ctx.fillRect(-hw + 8, -4, 24, 8);
      ctx.fillRect(hw - 32, -4, 24, 8);

      // Center brass mounting pin
      ctx.fillStyle = '#f0ca72';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function drawBoundaries(ctx) {
    ctx.save();

    // Heavy stone aqueduct retaining wall border
    ctx.strokeStyle = '#182b33';
    ctx.lineWidth = 28;
    ctx.strokeRect(14, 14, WORLD_W - 28, WORLD_H - 28);

    // Brass inner engineering trim
    ctx.strokeStyle = 'rgba(217, 164, 65, 0.58)';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, WORLD_W - 56, WORLD_H - 56);

    // Sluice inflow/outflow gate markers on left & right walls
    const lanes = [225, 360, 495];
    for (const ly of lanes) {
      // Left inflow grate
      ctx.fillStyle = '#0c232d';
      ctx.fillRect(0, ly - 32, 30, 64);
      ctx.strokeStyle = '#38e8f2';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, ly - 30, 26, 60);

      // Right outflow grate
      ctx.fillStyle = '#0c232d';
      ctx.fillRect(WORLD_W - 30, ly - 32, 30, 64);
      ctx.strokeRect(WORLD_W - 28, ly - 30, 26, 60);
    }

    // Corner brass mooring bollards
    const corners = [
      [34, 34],
      [WORLD_W - 34, 34],
      [34, WORLD_H - 34],
      [WORLD_W - 34, WORLD_H - 34],
    ];
    for (const [cx, cy] of corners) {
      ctx.fillStyle = '#253840';
      ctx.strokeStyle = '#f0ca72';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  global.DAG = global.DAG || {};
  global.DAG.Environment = {
    WORLD_W,
    WORLD_H,
    createDefaultPlatforms,
    drawBackground,
    drawCanals,
    drawPlatforms,
    drawBoundaries,
  };
})(window);
