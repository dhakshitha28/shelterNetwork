/* Delta Aqueduct Gyroscope - Phase 4: Main Loop, Menu & Game HUD */
(function (global) {
  'use strict';

  const Env = global.DAG.Environment;
  const UIModule = global.DAG.UI;
  const WORLD_W = Env.WORLD_W;
  const WORLD_H = Env.WORLD_H;

  const state = {
    mode: 'menu', // 'menu' | 'playing'
    paused: false,
    currentLevel: 1,
    time: 0,
    timeLeft: 60,
    score: 0,
    stability: 100,
    barrierPhase: 'cyan', // 'cyan' | 'amber' | 'red'
    dpr: 1,
    platforms: Env.createDefaultPlatforms(),
    view: { width: WORLD_W, height: WORLD_H, scale: 1, offsetX: 0, offsetY: 0 },
  };

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  function buildPlatformsForLevel(levelNum) {
    if (levelNum === 2) {
      return [
        { id: 'north-deck', x: WORLD_W * 0.5, y: 265, width: 290, height: 40, angle: 0, angularVel: 0, stability: 100 },
        { id: 'south-deck', x: WORLD_W * 0.5, y: 465, width: 290, height: 40, angle: 0, angularVel: 0, stability: 100 },
      ];
    }
    return Env.createDefaultPlatforms();
  }

  function startLevel(levelNum) {
    const info = UIModule.LEVEL_INFO[levelNum] || UIModule.LEVEL_INFO[1];
    state.currentLevel = levelNum;
    state.platforms = buildPlatformsForLevel(levelNum);
    state.mode = 'playing';
    state.paused = false;
    state.timeLeft = info.timeLimit;
    state.score = 0;
    state.stability = 100;
    state.barrierPhase = 'cyan';
    ui.hideMainMenu();
    ui.updateHud(state);
  }

  const ui = UIModule.createUI({
    onStartLevel: startLevel,
    onRestartLevel: () => startLevel(state.currentLevel),
    onTogglePause: () => {
      if (state.mode !== 'playing') return;
      state.paused = !state.paused;
      ui.updateHud(state);
    },
    onReturnToMenu: () => {
      state.mode = 'menu';
      state.paused = false;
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

    if (!state.paused) {
      state.time += dt;
      if (state.mode === 'playing') {
        state.timeLeft = Math.max(0, state.timeLeft - dt);
        ui.updateHud(state);
      }
    }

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
