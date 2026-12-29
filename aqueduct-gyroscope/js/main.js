/* Delta Aqueduct Gyroscope - Phase 3: Main Loop + Menu & UI Integration */
(function (global) {
  'use strict';

  const Env = global.DAG.Environment;
  const UIModule = global.DAG.UI;
  const WORLD_W = Env.WORLD_W;
  const WORLD_H = Env.WORLD_H;

  const state = {
    mode: 'menu', // 'menu' | 'playing'
    currentLevel: 1,
    time: 0,
    dpr: 1,
    platforms: Env.createDefaultPlatforms(),
    view: { width: WORLD_W, height: WORLD_H, scale: 1, offsetX: 0, offsetY: 0 },
  };

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // Switch preview platforms cleanly when switching between Level 1 & Level 2
  function buildPlatformsForLevel(levelNum) {
    if (levelNum === 2) {
      return [
        { id: 'north-deck', x: WORLD_W * 0.5, y: 265, width: 290, height: 40, angle: 0, angularVel: 0, stability: 100 },
        { id: 'south-deck', x: WORLD_W * 0.5, y: 465, width: 290, height: 40, angle: 0, angularVel: 0, stability: 100 },
      ];
    }
    return Env.createDefaultPlatforms();
  }

  const ui = UIModule.createUI({
    onStartLevel: (levelNum) => {
      state.currentLevel = levelNum;
      state.platforms = buildPlatformsForLevel(levelNum);
      state.mode = 'playing';
      ui.hideMainMenu();
    },
    onReturnToMenu: () => {
      state.mode = 'menu';
      ui.showMainMenu();
    },
  });

  function resizeCanvas() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    state.dpr = dpr;
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';

    const scale = Math.min(w / WORLD_W, h / WORLD_H);
    state.view = {
      width: w,
      height: h,
      scale,
      offsetX: (w - WORLD_W * scale) * 0.5,
      offsetY: (h - WORLD_H * scale) * 0.5,
    };
  }

  function drawFrame() {
    const { width, height, scale, offsetX, offsetY } = state.view;

    ctx.save();
    ctx.scale(state.dpr, state.dpr);

    ctx.fillStyle = '#07131a';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    Env.drawBackground(ctx);
    Env.drawCanals(ctx, state.time);
    Env.drawPlatforms(ctx, state.platforms);
    Env.drawBoundaries(ctx);

    ctx.restore();
    ctx.restore();
  }

  let lastTime = performance.now();
  function gameLoop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    state.time += dt;

    drawFrame();
    requestAnimationFrame(gameLoop);
  }

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  requestAnimationFrame(gameLoop);

  global.DAG.state = state;
  global.DAG.ui = ui;
  global.DAG.canvas = canvas;
  global.DAG.ctx = ctx;
})(window);
