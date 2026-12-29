/* Delta Aqueduct Gyroscope - Phase 2: Main Loop & Environment Render */
(function (global) {
  'use strict';

  const Env = global.DAG.Environment;
  const WORLD_W = Env.WORLD_W;
  const WORLD_H = Env.WORLD_H;

  const state = {
    time: 0,
    dpr: 1,
    platforms: Env.createDefaultPlatforms(),
    view: { width: WORLD_W, height: WORLD_H, scale: 1, offsetX: 0, offsetY: 0 },
  };

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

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

    // Outer viewport backdrop
    ctx.fillStyle = '#07131a';
    ctx.fillRect(0, 0, width, height);

    // Scaled virtual world space (1200 x 720)
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Phase 2 environment layers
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
  global.DAG.canvas = canvas;
  global.DAG.ctx = ctx;
})(window);
