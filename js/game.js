/* Shelter Network - Core Game Engine, Canvas Renderer & requestAnimationFrame Loop */
(function (global) {
  'use strict';

  const L = global.SNP.Levels;
  const Sh = global.SNP.Shelter;
  const Obs = global.SNP.Obstacles;
  const Hz = global.SNP.Hazards;
  const Pl = global.SNP.Player;
  const Sound = global.SNP.Sound;
  const UIController = global.SNP.UI;

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.sound = new Sound();
      this.ui = new UIController();

      this.boardW = L.BOARD_W;
      this.boardH = L.BOARD_H;
      this.dpr = 1;
      this.view = { scale: 1, offsetX: 0, offsetY: 0, w: L.BOARD_W, h: L.BOARD_H };
      this.bgCanvas = this._buildBgCanvas(this.boardW, this.boardH);
      this.snow = Array.from({ length: 120 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.9 + Math.random() * 2.2,
        s: 0.06 + Math.random() * 0.2,
        a: 0.2 + Math.random() * 0.5,
      }));

      this.levelIndex = 0;
      this.proceduralTier = 1;
      this.level = L.LEVELS[0];
      this.mode = 'title'; // 'title' | 'playing' | 'paused' | 'won' | 'lost'
      this.howWasPlaying = false;

      this.time = 0;
      this.moverTime = 0;
      this.timeLeft = this.level.timeLimit;
      this.cableBudget = this.level.cableBudget;
      this.score = 0;
      this.hazardHits = 0;
      this.lastTickSec = -1;

      this.paths = [];
      this.claimedCaches = new Set();
      this.drawing = null;
      this.activePointerId = null;
      this.net = Sh.solveNetwork(this.level, this.paths);

      this.hoveredNodeId = null;
      this.hoveredPathIdx = -1;
      this.particles = [];
      this.floats = [];
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this.hazardFlash = 0;
      this.stormLevel = 0.25;

      this._bindUI();
      this._bindInput();
      this.resize(window.innerWidth, window.innerHeight);
      this._loadPreviewScene();
      this.ui.updateTitleProgress();

      this.lastFrame = performance.now();
      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    // --- Canvas Sizing & Pre-Baked Arctic Terrain ---
    setBoardSize(bw, bh) {
      const nw = bw || L.BOARD_W;
      const nh = bh || L.BOARD_H;
      if (nw === this.boardW && nh === this.boardH) return;
      this.boardW = nw;
      this.boardH = nh;
      this.bgCanvas = this._buildBgCanvas(nw, nh);
      this.resize(this.view.w, this.view.h);
    }

    resize(w, h) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.dpr = dpr;
      this.canvas.width = Math.max(1, Math.floor(w * dpr));
      this.canvas.height = Math.max(1, Math.floor(h * dpr));
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';

      const scale = Math.min(w / this.boardW, h / this.boardH);
      this.view = {
        scale,
        offsetX: (w - this.boardW * scale) * 0.5,
        offsetY: (h - this.boardH * scale) * 0.5,
        w,
        h,
      };
    }

    screenToBoard(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - this.view.offsetX) / this.view.scale,
        y: (clientY - rect.top - this.view.offsetY) / this.view.scale,
      };
    }

    _buildBgCanvas(W, H) {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d');

      const grad = g.createRadialGradient(W * 0.5, H * 0.52, 80, W * 0.5, H * 0.52, Math.max(W, H) * 0.64);
      grad.addColorStop(0, '#1d2b38');
      grad.addColorStop(0.65, '#131e28');
      grad.addColorStop(1, '#0c141c');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);

      for (let i = 0; i < 30; i++) {
        const x = Math.random() * W;
        const y = Math.random() * H;
        const r = 60 + Math.random() * 145;
        const rg = g.createRadialGradient(x, y, 8, x, y, r);
        rg.addColorStop(0, 'rgba(130, 168, 196, 0.06)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }

      g.strokeStyle = 'rgba(140, 185, 212, 0.05)';
      g.lineWidth = 1.2;
      const hills = [
        { x: W * 0.2, y: H * 0.38, r: 90 },
        { x: W * 0.78, y: H * 0.64, r: 120 },
        { x: W * 0.5, y: H * 0.46, r: 145 },
      ];
      for (const h of hills) {
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          g.ellipse(h.x, h.y, h.r + k * 42, (h.r + k * 42) * 0.68, 0.25, 0, Math.PI * 2);
          g.stroke();
        }
      }

      g.strokeStyle = 'rgba(130, 178, 206, 0.06)';
      g.lineWidth = 1;
      for (let x = 50; x < W; x += 50) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 50; y < H; y += 50) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }

      g.strokeStyle = 'rgba(56, 242, 194, 0.14)';
      g.lineWidth = 1.5;
      g.setLineDash([10, 10]);
      g.strokeRect(64, 118, W - 128, H - 178);
      g.setLineDash([]);
      return c;
    }

    // --- UI & Input Wiring ---
    _bindUI() {
      this.ui.bindEvents({
        onPlay: () => this.startLevel(this.ui.getNextPlayIndex()),
        onOpenLevels: () => this._openLevels(),
        onCloseLevels: () => {
          this.ui.showScreen('game');
          if (this.mode === 'paused') this.mode = 'playing';
        },
        onOpenHow: () => this._openHow(),
        onCloseHow: () => this._closeHow(),
        onStartProcedural: () => this.startProcedural(1),
        onToggleUnlockAll: () => {
          this.sound.unlock();
          this.ui.toggleUnlockAll();
          this._openLevels();
        },
        onUndo: () => this.undoPath(),
        onClear: () => this.clearPaths(),
        onRestart: () => this.restartCurrent(),
        onToggleMute: () => {
          this.sound.unlock();
          this.ui.setMuteIcon(this.sound.toggleMute());
        },
        onPause: () => this.setPaused(true),
        onResume: () => this.setPaused(false),
        onMenu: () => this.returnToTitle(),
        onEndPrimary: () => this._handleEndPrimary(),
      });
    }

    _bindInput() {
      window.addEventListener('resize', () => this.resize(window.innerWidth, window.innerHeight));

      window.addEventListener('keydown', (e) => {
        const k = e.key.toLowerCase();
        if (k === 'm') {
          this.sound.unlock();
          this.ui.setMuteIcon(this.sound.toggleMute());
          return;
        }
        if (this.mode === 'playing') {
          if (k === 'escape') this.setPaused(true);
          else if (k === 'z') this.undoPath();
          else if (k === 'c') this.clearPaths();
          else if (k === '?' || k === 'h') this._openHow();
          else if (k === 'r') this.restartCurrent();
        } else if (this.mode === 'paused' && k === 'escape') {
          if (!document.getElementById('howModal').classList.contains('hidden')) {
            this._closeHow();
          } else if (!document.getElementById('levelsModal').classList.contains('hidden')) {
            this.ui.showScreen('game');
            this.mode = 'playing';
          } else {
            this.setPaused(false);
          }
        }
      });

      this.canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e));
      window.addEventListener('pointermove', (e) => this._onPointerMove(e));
      window.addEventListener('pointerup', (e) => this._onPointerUp(e));
      window.addEventListener('pointercancel', (e) => this._onPointerUp(e));
      this.canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    // --- Level & Screen Management ---
    _loadPreviewScene() {
      this.level = L.LEVELS[1];
      this.setBoardSize(L.BOARD_W, L.BOARD_H);
      this.paths = [];
      this.claimedCaches = new Set();
      this.net = Sh.solveNetwork(this.level, this.paths);
      this.stormLevel = 0.3;
    }

    startLevel(index) {
      this.sound.unlock();
      this.levelIndex = Math.max(0, Math.min(L.LEVELS.length - 1, index));
      this._beginSector(L.LEVELS[this.levelIndex]);
    }

    startProcedural(tier) {
      this.sound.unlock();
      this.proceduralTier = tier || this.proceduralTier;
      this._beginSector(L.generateProceduralSector(this.proceduralTier));
    }

    restartCurrent() {
      if (this.level.isProcedural) this.startProcedural(this.proceduralTier);
      else this.startLevel(this.levelIndex);
    }

    _beginSector(levelData) {
      this.level = levelData;
      this.setBoardSize(levelData.boardW || L.BOARD_W, levelData.boardH || L.BOARD_H);
      this.mode = 'playing';
      this.timeLeft = levelData.timeLimit;
      this.cableBudget = levelData.cableBudget;
      this.score = 0;
      this.hazardHits = 0;
      this.lastTickSec = -1;
      this.moverTime = 0;
      this.paths = [];
      this.claimedCaches = new Set();
      this.drawing = null;
      this.activePointerId = null;
      this.particles = [];
      this.floats = [];
      this.hoveredNodeId = null;
      this.hoveredPathIdx = -1;
      this.hazardFlash = 0;
      this.shakeMag = 0;
      this.net = Sh.solveNetwork(this.level, this.paths);

      this.ui.showScreen('game');
      this.ui.setSectorHeader(levelData);
      this.ui.updateHUD(this);
      this.ui.showToast(levelData.instruction || 'Drag from ALPHA Hub to connect every shelter!', 'normal', levelData.tutorial ? 5.5 : 3.0);
    }

    _openLevels() {
      this.sound.unlock();
      if (this.mode === 'playing') this.mode = 'paused';
      this._cancelActiveDraw();
      this.ui.renderLevelSelect((idx) => this.startLevel(idx));
    }

    _openHow() {
      this.sound.unlock();
      this.howWasPlaying = (this.mode === 'playing');
      if (this.mode === 'playing') this.mode = 'paused';
      this._cancelActiveDraw();
      this.ui.showHowModal();
    }

    _closeHow() {
      this.ui.hideHowModal();
      if (this.howWasPlaying) {
        this.howWasPlaying = false;
        this.mode = 'playing';
      }
    }

    setPaused(flag) {
      if (this.mode !== 'playing' && this.mode !== 'paused') return;
      this.mode = flag ? 'paused' : 'playing';
      this._cancelActiveDraw();
      this.ui.setPausedModal(flag);
    }

    returnToTitle() {
      this.mode = 'title';
      this._cancelActiveDraw();
      this._loadPreviewScene();
      this.ui.showScreen('title');
      this.ui.updateTitleProgress();
    }

    _handleEndPrimary() {
      if (this.mode === 'won') {
        if (this.level.isProcedural) this.startProcedural(this.proceduralTier + 1);
        else if (this.levelIndex + 1 < L.LEVELS.length) this.startLevel(this.levelIndex + 1);
        else this.startProcedural(1);
      } else {
        this.restartCurrent();
      }
    }

    // --- Pointer / Touch Path Drawing ---
    _cancelActiveDraw() {
      this.drawing = null;
      this.activePointerId = null;
      this.sound.setDrawTone(false);
    }

    _onPointerDown(e) {
      this.sound.unlock();
      if (this.mode !== 'playing') return;
      const pt = this.screenToBoard(e.clientX, e.clientY);

      if (e.button === 2) {
        if (this.drawing) {
          this._cancelActiveDraw();
          return;
        }
        const idx = Pl.findPathAt(pt.x, pt.y, this.paths, 14);
        if (idx >= 0) this._removePath(idx);
        return;
      }

      if (e.button !== 0) return;
      if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;

      const node = Sh.findAt(pt.x, pt.y, this.level.nodes, 18);
      if (node) {
        this.activePointerId = e.pointerId;
        this.drawing = {
          fromId: node.id,
          points: [{ x: node.x, y: node.y }],
          cost: 0,
          nearDanger: false,
          overBudget: false,
          claimedTemp: new Set(),
        };
        this.sound.startDraw();
      } else if (Pl.findPathAt(pt.x, pt.y, this.paths, 12) >= 0) {
        this.ui.showToast('Right-click a path (or press Undo) to remove it', 'normal', 2.0);
      }
    }

    _onPointerMove(e) {
      if (this.mode !== 'playing') return;
      if (this.drawing && this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

      const raw = this.screenToBoard(e.clientX, e.clientY);
      const x = Math.max(40, Math.min(this.boardW - 40, raw.x));
      const y = Math.max(105, Math.min(this.boardH - 52, raw.y));

      const hoverNode = Sh.findAt(x, y, this.level.nodes, 14);
      this.hoveredNodeId = hoverNode ? hoverNode.id : null;

      if (!this.drawing) {
        this.hoveredPathIdx = Pl.findPathAt(x, y, this.paths, 13);
        return;
      }
      this.hoveredPathIdx = -1;

      const d = this.drawing;
      const tail = d.points[d.points.length - 1];
      const segLen = Obs.dist(tail.x, tail.y, x, y);
      if (segLen < 6) return;

      const steps = Math.max(1, Math.ceil(segLen / 10));
      let prevX = tail.x;
      let prevY = tail.y;

      for (let i = 1; i <= steps; i++) {
        const nx = tail.x + ((x - tail.x) * i) / steps;
        const ny = tail.y + ((y - tail.y) * i) / steps;

        const safety = Hz.checkSegmentSafety(prevX, prevY, nx, ny, this.level, this.moverTime);
        if (safety.hit) {
          this._triggerHazardFail(safety.x, safety.y, safety.kind);
          return;
        }

        d.nearDanger = safety.near;
        d.cost += Pl.segmentCost(prevX, prevY, nx, ny, this.level.zones);
        d.points.push({ x: nx, y: ny });

        for (const c of this.level.caches) {
          if (!this.claimedCaches.has(c.id) && !d.claimedTemp.has(c.id) && Obs.dist(nx, ny, c.x, c.y) <= 24) {
            d.claimedTemp.add(c.id);
            this._spawnBurst(c.x, c.y, c.bonusType === 'time' ? '#ffd45c' : '#63d4ff', 10);
          }
        }

        if (this.net.totalUsed + d.cost > this.cableBudget) {
          d.overBudget = true;
          this._spawnFloat(nx, ny - 14, 'OUT OF CABLE', '#ff6b78');
          this.ui.showToast('Cable limit reached! Try a shorter route or remove a path.', 'danger', 2.0);
          this._cancelActiveDraw();
          return;
        }

        prevX = nx;
        prevY = ny;

        const snapNode = Sh.findAt(nx, ny, this.level.nodes, 8);
        if (snapNode && snapNode.id !== d.fromId && d.points.length >= 4) {
          this._completeConnection(snapNode);
          return;
        }
      }

      this.sound.setDrawTone(true, (this.net.totalUsed + d.cost) / this.cableBudget, d.nearDanger);
    }

    _onPointerUp(e) {
      if (!this.drawing || this.mode !== 'playing') return;
      if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

      const d = this.drawing;
      const pt = this.screenToBoard(e.clientX, e.clientY);
      const target = Sh.findAt(pt.x, pt.y, this.level.nodes, 18);

      if (target && target.id !== d.fromId && d.points.length >= 2) {
        const tail = d.points[d.points.length - 1];
        const safety = Hz.checkSegmentSafety(tail.x, tail.y, target.x, target.y, this.level, this.moverTime);
        if (!safety.hit) {
          this._completeConnection(target);
          return;
        }
        this._triggerHazardFail(safety.x, safety.y, safety.kind);
        return;
      }

      this._cancelActiveDraw();
    }

    _completeConnection(targetNode) {
      const d = this.drawing;
      this._cancelActiveDraw();

      const dup = this.paths.some(
        (p) => (p.fromId === d.fromId && p.toId === targetNode.id) ||
               (p.fromId === targetNode.id && p.toId === d.fromId)
      );
      if (dup) {
        this.ui.showToast('Those shelters are already linked!', 'normal', 1.8);
        return;
      }

      const finalPts = Pl.simplifyPath([...d.points, { x: targetNode.x, y: targetNode.y }], 8);
      const exactCost = Pl.computePathCost(finalPts, this.level.zones);
      const cacheIds = Array.from(d.claimedTemp);

      this.paths.push({ fromId: d.fromId, toId: targetNode.id, points: finalPts, cost: exactCost, cacheIds });

      for (const cid of cacheIds) {
        const c = this.level.caches.find((x) => x.id === cid);
        if (!c || this.claimedCaches.has(cid)) continue;
        this.claimedCaches.add(cid);
        this.score += 150;
        if (c.bonusType === 'time') {
          this.timeLeft = Math.min(this.level.timeLimit + 25, this.timeLeft + c.amount);
          this._spawnFloat(c.x, c.y - 10, `+${c.amount}s +150`, '#ffd45c');
          this.ui.showToast(`Supply cache secured! +${c.amount}s & +150 pts`, 'bonus', 2.2);
        } else {
          this.cableBudget += c.amount;
          this._spawnFloat(c.x, c.y - 10, `+${c.amount}m +150`, '#63d4ff');
          this.ui.showToast(`Insulated spool recovered! +${c.amount}m & +150 pts`, 'bonus', 2.2);
        }
        this.sound.bonusCache();
      }

      const prevLinked = this.net.linkedShelters;
      this.net = Sh.solveNetwork(this.level, this.paths);

      this._spawnBurst(targetNode.x, targetNode.y, '#38f2c2', 16);
      this.sound.connectShelter(this.net.linkedShelters);
      if (this.net.linkedShelters > prevLinked) {
        const gained = (this.net.linkedShelters - prevLinked) * 250;
        this.score += gained;
        this._spawnFloat(targetNode.x, targetNode.y - 32, `LINKED! +${gained}`, '#9effe5');
      }

      this.ui.updateHUD(this);
      if (this.net.allLinked) this._finishSector(true);
    }

    _triggerHazardFail(x, y, kind) {
      this._cancelActiveDraw();
      this.sound.hazardHit();
      this.hazardHits++;

      const penalty = 3;
      this.score = Math.max(0, this.score - 50);
      this.timeLeft = Math.max(0, this.timeLeft - penalty);
      this.ui.triggerPenaltyBadge();
      this.hazardFlash = 0.78;
      this.shakeMag = 9;

      const col = kind === 'acid' ? '#a5eb48' : kind === 'fire' || kind === 'barrier' ? '#ff9933' : '#ff4d5a';
      const tag = kind === 'blocked' ? 'BLOCKED' : kind === 'fire' ? 'VENT' : kind === 'acid' ? 'ACID' : kind === 'barrier' ? 'BARRIER' : 'DANGER';
      this._spawnBurst(x, y, col, 20);
      this._spawnFloat(x, y - 16, `-${penalty}s ${tag}!`, '#ff6b78');
      this.ui.showToast(Hz.getPenaltyMessage(kind), 'danger', 2.4);

      if (this.timeLeft <= 0) this._finishSector(false);
    }

    _removePath(idx) {
      const removed = this.paths.splice(idx, 1)[0];
      if (!removed) return;
      this.net = Sh.solveNetwork(this.level, this.paths);
      this.sound.undo();
      const mid = removed.points[Math.floor(removed.points.length / 2)];
      if (mid) this._spawnFloat(mid.x, mid.y, 'REMOVED', '#ffaa3b');
      this.ui.updateHUD(this);
    }

    undoPath() {
      if (this.mode !== 'playing') return;
      if (this.drawing) { this._cancelActiveDraw(); return; }
      if (this.paths.length > 0) this._removePath(this.paths.length - 1);
    }

    clearPaths() {
      if (this.mode !== 'playing') return;
      this._cancelActiveDraw();
      if (this.paths.length === 0) return;
      this.paths = [];
      this.net = Sh.solveNetwork(this.level, this.paths);
      this.sound.undo();
      this.ui.updateHUD(this);
      this.ui.showToast('All paths cleared', 'normal', 1.4);
    }

    // --- Win / Lose & Score Calculation ---
    _finishSector(won) {
      this.mode = won ? 'won' : 'lost';
      this._cancelActiveDraw();

      let stars = 0;
      let cleanBonus = 0;
      if (won) {
        this.sound.victory();
        const ratio = this.timeLeft / this.level.timeLimit;
        stars = ratio >= 0.45 && this.hazardHits === 0 ? 3 : ratio >= 0.25 ? 2 : 1;

        const timeBonus = Math.round(this.timeLeft * 25);
        const effBonus = Math.round(Math.max(0, 1 - this.net.totalUsed / Math.max(1, this.cableBudget)) * 400);
        cleanBonus = this.hazardHits === 0 ? 300 : 0;
        this.score += 400 + timeBonus + effBonus + cleanBonus;

        this.ui.recordWin(this.level, stars, this.timeLeft, this.score);
      } else {
        this.sound.fail();
      }

      this.ui.showEndModal({
        won,
        level: this.level,
        levelIndex: this.levelIndex,
        stars,
        cleanBonus,
        score: this.score,
        timeLeft: this.timeLeft,
        net: this.net,
        hazardHits: this.hazardHits,
      });
    }

    // --- Visual Effects ---
    _spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 145;
        this.particles.push({
          x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          life: 0, maxLife: 0.35 + Math.random() * 0.4,
          size: 2 + Math.random() * 3.8, color,
        });
      }
    }

    _spawnFloat(x, y, text, color) {
      this.floats.push({ x, y, vy: -34, text, color, life: 0, maxLife: 1.15 });
    }

    // --- Main requestAnimationFrame Loop ---
    _loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.time += dt;

      if (this.mode === 'playing') {
        this.timeLeft = Math.max(0, this.timeLeft - dt);
        const tRatio = this.timeLeft / Math.max(1, this.level.timeLimit);
        this.stormLevel = Math.min(1, 0.18 + (1 - tRatio) * 0.82);
        this.moverTime += dt * (1 + Math.max(0, this.stormLevel - 0.25) * 0.45);
        this.sound.updateWind(this.stormLevel);

        const secCeil = Math.ceil(this.timeLeft);
        if (secCeil <= 12 && secCeil > 0 && secCeil !== this.lastTickSec) {
          this.lastTickSec = secCeil;
          this.sound.tick(secCeil <= 5);
        }

        if (this.drawing && this.drawing.points.length >= 2) {
          const pts = this.drawing.points;
          for (let i = 0; i < pts.length - 1; i++) {
            const safety = Hz.checkSegmentSafety(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, this.level, this.moverTime);
            if (safety.hit) {
              this._triggerHazardFail(safety.x, safety.y, safety.kind);
              break;
            }
          }
        }

        if (this.timeLeft <= 0 && this.mode === 'playing') this._finishSector(false);
        this.ui.tickTimers(dt);
        this.ui.updateHUD(this);
      } else {
        this.moverTime += dt * 0.8;
        this.sound.updateWind(0.28);
      }

      // Decay FX
      if (this.hazardFlash > 0) this.hazardFlash = Math.max(0, this.hazardFlash - dt * 2.2);
      if (this.shakeMag > 0.15) {
        this.shakeX = (Math.random() - 0.5) * this.shakeMag * 2;
        this.shakeY = (Math.random() - 0.5) * this.shakeMag * 2;
        this.shakeMag *= Math.pow(0.02, dt);
      } else {
        this.shakeMag = 0; this.shakeX = 0; this.shakeY = 0;
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life += dt;
        pt.x += pt.vx * dt; pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.18, dt); pt.vy *= Math.pow(0.18, dt);
        if (pt.life >= pt.maxLife) this.particles.splice(i, 1);
      }

      for (let i = this.floats.length - 1; i >= 0; i--) {
        const ft = this.floats[i];
        ft.life += dt;
        ft.y += ft.vy * dt;
        ft.vy *= 0.94;
        if (ft.life >= ft.maxLife) this.floats.splice(i, 1);
      }

      this._render(dt);
      requestAnimationFrame(this._loop);
    }

    _render(dt) {
      const ctx = this.ctx;
      const { w, h, scale, offsetX, offsetY } = this.view;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.fillStyle = '#091017';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(offsetX + this.shakeX, offsetY + this.shakeY);
      ctx.scale(scale, scale);

      ctx.drawImage(this.bgCanvas, 0, 0);

      for (const z of this.level.zones || []) Obs.drawZone(ctx, z, this.time);
      for (const m of this.level.movers || []) Hz.drawTrack(ctx, m);
      for (const hObj of this.level.hazards || []) Obs.drawStaticObstacle(ctx, hObj, this.time);

      if (this.level.tutorial && this.paths.length === 0 && !this.drawing && this.mode === 'playing') {
        Sh.drawTutorialGuide(ctx, this.level, this.time);
      }

      for (const c of this.level.caches || []) {
        if (!this.claimedCaches.has(c.id)) Sh.drawCache(ctx, c, this.time);
      }

      this.paths.forEach((p, idx) => {
        const powered = this.net.powered.has(p.fromId) && this.net.powered.has(p.toId);
        Pl.drawCompletedPath(ctx, p.points, powered, this.hoveredPathIdx === idx, this.time);
      });

      if (this.drawing) {
        Pl.drawActivePath(ctx, this.drawing, this.cableBudget, this.net.totalUsed);
      }

      for (const m of this.level.movers || []) {
        Hz.drawHazard(ctx, m, Hz.getPosition(m, this.moverTime), this.time);
      }

      for (const n of this.level.nodes) {
        Sh.drawNode(
          ctx, n,
          this.net.powered.has(n.id),
          this.hoveredNodeId === n.id,
          !!(this.drawing && this.drawing.fromId === n.id),
          this.time
        );
      }

      for (const pt of this.particles) {
        const a = Math.max(0, 1 - pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const ft of this.floats) {
        const a = Math.max(0, 1 - ft.life / ft.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = 'bold 14px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      ctx.restore();

      // Atmospheric blowing snow overlay
      const vx = 48 + this.stormLevel * 240;
      const vy = 52 + this.stormLevel * 145;
      const count = Math.floor(42 + this.stormLevel * 78);
      for (let i = 0; i < count; i++) {
        const f = this.snow[i];
        f.x = (f.x + (vx * f.s * dt) / w) % 1;
        f.y = (f.y + (vy * f.s * dt) / h) % 1;
        const px = f.x * w;
        const py = f.y * h;
        const alpha = f.a * (0.55 + this.stormLevel * 0.45);
        ctx.strokeStyle = `rgba(220, 238, 250, ${alpha})`;
        ctx.fillStyle = `rgba(220, 238, 250, ${alpha})`;
        if (this.stormLevel > 0.4) {
          ctx.lineWidth = f.r * 0.65;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - 14 * this.stormLevel * f.s * 3, py - 8 * this.stormLevel * f.s * 3);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(px, py, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  global.SNP = global.SNP || {};
  global.SNP.Game = Game;
})(window);
