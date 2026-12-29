/* Delta Aqueduct Gyroscope - Phase 1: Project Setup & Canvas Engine */
(function (global) {
  'use strict';

  const WORLD_W = 1200;
  const WORLD_H = 720;

  const state = {
    time: 0,
    dpr: 1,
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

    // Outer viewport background
    ctx.fillStyle = '#07131a';
    ctx.fillRect(0, 0, width, height);

    // Enter scaled virtual world space (1200 x 720)
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Base slate playfield
    const bg = ctx.createRadialGradient(
      WORLD_W * 0.5, WORLD_H * 0.5, 60,
      WORLD_W * 0.5, WORLD_H * 0.5, 760
    );
    bg.addColorStop(0, '#102b36');
    bg.addColorStop(1, '#081820');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle engineering reference grid
    ctx.strokeStyle = 'rgba(56, 232, 242, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 60; x < WORLD_W; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_H);
      ctx.stroke();
    }
    for (let y = 60; y < WORLD_H; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y);
      ctx.stroke();
    }

    // Playfield boundary frame
    ctx.strokeStyle = 'rgba(56, 232, 242, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, WORLD_W - 48, WORLD_H - 48);

    // Animated center calibration pulse to prove the loop is live
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 2.4);
    ctx.strokeStyle = `rgba(217, 164, 65, ${0.35 + pulse * 0.35})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(WORLD_W * 0.5, WORLD_H * 0.5, 78 + pulse * 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f0ca72';
    ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DELTA AQUEDUCT GYROSCOPE', WORLD_W * 0.5, WORLD_H * 0.5 - 8);

    ctx.fillStyle = '#8cb0bd';
    ctx.font = '14px "Cascadia Code", Consolas, monospace';
    ctx.fillText(
      `Canvas ${WORLD_W}×${WORLD_H} • DPR ${state.dpr.toFixed(1)} • Running`,
      WORLD_W * 0.5,
      WORLD_H * 0.5 + 22
    );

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

  global.DAG = { WORLD_W, WORLD_H, state, canvas, ctx };
})(window);
