/* Shelter Network - 2D Survival Path Puzzle Game Controller */
(function (global) {
  'use strict';

  const L = global.SNP.Levels;
  const G = global.SNP.Geo;
  const Sound = global.SNP.Sound;
  const Renderer = global.SNP.Renderer;

  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = 'shelter_network_puzzle_save_v1';

  class Game {
    constructor() {
      this.canvas = $('gameCanvas');
      this.renderer = new Renderer(this.canvas);
      this.sound = new Sound();

      this.save = this._loadSave();
      this.levelIndex = 0;
      this.proceduralTier = 1;
      this.level = L.LEVELS[0];

      this.mode = 'title'; // 'title' | 'playing' | 'paused' | 'won' | 'lost'
      this.time = 0;
      this.moverTime = 0;
      this.timeLeft = this.level.timeLimit;
      this.cableBudget = this.level.cableBudget;
      this.score = 0;
      this.hazardHits = 0;
      this.lastTickSec = -1;

      this.paths = []; // { fromId, toId, points, cost, cacheIds }
      this.claimedCaches = new Set();
      this.drawing = null; // { fromId, points, cost, nearDanger, overBudget, claimedTemp: Set }
      this.net = G.solveNetwork(this.level, this.paths);

      this.hoveredNodeId = null;
      this.hoveredPathIdx = -1;

      this.particles = [];
      this.floats = [];
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this.hazardFlash = 0;
      this.stormLevel = 0.2;
      this.toastTimer = 0;
      this.penaltyTimer = 0;

      this._bindUI();
      this._bindInput();
      this._handleResize();
      this._updateTitleProgress();

      // Seed a pretty preview path on the title canvas
      this._loadPreviewScene();

      this.lastFrame = performance.now();
      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    _loadSave() {
      try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        if (!raw.levels) {
          // Migrate legacy flat save object cleanly
          const levels = {};
          for (const [k, v] of Object.entries(raw)) {
            if (v && typeof v === 'object' && 'stars' in v) levels[k] = v;
          }
          return { levels, unlockAll: false, bestTotal: 0 };
        }
        return raw;
      } catch (e) {
        return { levels: {}, unlockAll: false, bestTotal: 0 };
      }
    }

    _persistSave() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.save));
      } catch (e) {}
    }

    _isLevelUnlocked(index) {
      if (index === 0 || this.save.unlockAll) return true;
      const prevId = L.LEVELS[index - 1].id;
      return !!this.save.levels[prevId];
    }

    _totalCampaignScore() {
      let total = 0;
      for (const lv of L.LEVELS) {
        const rec = this.save.levels[lv.id];
        if (rec && rec.bestScore) total += rec.bestScore;
      }
      return total;
    }

    _updateTitleProgress() {
      let stars = 0;
      let cleared = 0;
      for (const lv of L.LEVELS) {
        const s = this.save.levels[lv.id];
        if (s) {
          cleared++;
          stars += s.stars || 0;
        }
      }
      const totalScore = this._totalCampaignScore();
      $('titleProgress').textContent = cleared > 0
        ? `PROGRESS: ${cleared}/${L.LEVELS.length} • ★ ${stars}/${L.LEVELS.length * 3} • SCORE ${totalScore.toLocaleString()}`
        : `${L.LEVELS.length} SECTORS + PROCEDURAL MODE`;
    }

    _loadPreviewScene() {
      this.level = L.LEVELS[1];
      this.paths = [
        {
          fromId: 'hub',
          toId: 's1',
          points: [{ x: 185, y: 370 }, { x: 250, y: 245 }, { x: 485, y: 215 }],
          cost: 360,
          cacheIds: [],
        },
        {
          fromId: 's1',
          toId: 's3',
          points: [{ x: 485, y: 215 }, { x: 730, y: 210 }, { x: 900, y: 345 }],
          cost: 465,
          cacheIds: [],
        },
      ];
      this.claimedCaches = new Set(['c1']);
      this.net = G.solveNetwork(this.level, this.paths);
      this.stormLevel = 0.35;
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

    _beginSector(levelData) {
      this.level = levelData;
      this.renderer.setBoardSize(levelData.boardW || L.BOARD_W, levelData.boardH || L.BOARD_H);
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
      this.particles = [];
      this.floats = [];
      this.hoveredNodeId = null;
      this.hoveredPathIdx = -1;
      this.hazardFlash = 0;
      this.shakeMag = 0;
      this.penaltyTimer = 0;
      this.net = G.solveNetwork(this.level, this.paths);

      $('titleOverlay').classList.add('hidden');
      $('levelsModal').classList.add('hidden');
      $('pauseModal').classList.add('hidden');
      $('endModal').classList.add('hidden');
      $('hud').classList.remove('hidden');
      $('timerPenalty').classList.add('hidden');

      $('sectorCode').textContent = levelData.code;
      $('sectorName').textContent = levelData.name;
      // Render 5-level progression pips indicator
      const pipsEl = $('levelPips');
      if (levelData.isProcedural) {
        pipsEl.innerHTML = '';
      } else {
        pipsEl.innerHTML = L.LEVELS.map((lv) => {
          const cls = lv.id === levelData.id
            ? 'active'
            : this.save.levels[lv.id]
            ? 'done'
            : '';
          return `<span class="level-pip ${cls}"></span>`;
        }).join('');
      }
      this._updateHUD();
      this._showToast(levelData.instruction || 'Drag from ALPHA Hub to connect every shelter!', 'normal', levelData.tutorial ? 5.5 : 3.0);
    }

    _bindUI() {
      $('playBtn').addEventListener('click', () => {
        // Jump to highest unlocked uncleared sector
        let nextIdx = 0;
        for (let i = 0; i < L.LEVELS.length; i++) {
          if (!this.save.levels[L.LEVELS[i].id]) { nextIdx = i; break; }
          nextIdx = L.LEVELS.length - 1;
        }
        this.startLevel(nextIdx);
      });

      $('levelsBtn').addEventListener('click', () => this._openLevelsModal());
      $('sectorsHudBtn').addEventListener('click', () => this._openLevelsModal());
      $('howBtn').addEventListener('click', () => this._openHowModal());
      $('howHudBtn').addEventListener('click', () => this._openHowModal());
      $('closeHowBtn').addEventListener('click', () => this._closeHowModal());
      $('howStartBtn').addEventListener('click', () => this._closeHowModal());
      $('closeLevelsBtn').addEventListener('click', () => {
        $('levelsModal').classList.add('hidden');
        if (this.mode === 'paused') this.mode = 'playing';
      });

      $('endlessBtn').addEventListener('click', () => this.startProcedural(1));
      $('unlockAllBtn').addEventListener('click', () => {
        this.sound.unlock();
        this.save.unlockAll = !this.save.unlockAll;
        this._persistSave();
        this._openLevelsModal();
      });

      $('undoBtn').addEventListener('click', () => this.undoPath());
      $('clearBtn').addEventListener('click', () => this.clearPaths());
      $('restartHudBtn').addEventListener('click', () => {
        if (this.level.isProcedural) this.startProcedural(this.proceduralTier);
        else this.startLevel(this.levelIndex);
      });
      $('muteBtn').addEventListener('click', () => {
        this.sound.unlock();
        const muted = this.sound.toggleMute();
        $('muteBtn').textContent = muted ? '🔇' : '🔊';
      });
      $('pauseBtn').addEventListener('click', () => this.setPaused(true));
      $('resumeBtn').addEventListener('click', () => this.setPaused(false));
      $('restartPauseBtn').addEventListener('click', () => {
        if (this.level.isProcedural) this.startProcedural(this.proceduralTier);
        else this.startLevel(this.levelIndex);
      });
      $('menuPauseBtn').addEventListener('click', () => this._returnToTitle());

      $('endPrimaryBtn').addEventListener('click', () => {
        if (this.mode === 'won') {
          if (this.level.isProcedural) {
            this.startProcedural(this.proceduralTier + 1);
          } else if (this.levelIndex + 1 < L.LEVELS.length) {
            this.startLevel(this.levelIndex + 1);
          } else {
            this.startProcedural(1);
          }
        } else {
          if (this.level.isProcedural) this.startProcedural(this.proceduralTier);
          else this.startLevel(this.levelIndex);
        }
      });

      $('endRetryBtn').addEventListener('click', () => {
        if (this.level.isProcedural) this.startProcedural(this.proceduralTier);
        else this.startLevel(this.levelIndex);
      });
      $('endMenuBtn').addEventListener('click', () => this._openLevelsModal());
    }

    _openLevelsModal() {
      this.sound.unlock();
      if (this.mode === 'playing') this.mode = 'paused';
      this.drawing = null;
      this.sound.setDrawTone(false);

      const grid = $('sectorGrid');
      grid.innerHTML = '';
      let firstUncleared = L.LEVELS.findIndex((lv) => !this.save.levels[lv.id]);
      if (firstUncleared < 0) firstUncleared = L.LEVELS.length - 1;

      L.LEVELS.forEach((lv, idx) => {
        const rec = this.save.levels[lv.id];
        const unlocked = this._isLevelUnlocked(idx);
        const stars = rec ? rec.stars : 0;
        const bestScore = rec && rec.bestScore ? rec.bestScore : 0;
        const shelters = lv.nodes.filter((n) => n.type === 'shelter' || n.type === 'hub').length;
        const badge = rec
          ? '<span class="st-badge done">DONE</span>'
          : lv.isFinal
          ? '<span class="st-badge next">FINAL</span>'
          : idx === firstUncleared && unlocked
          ? '<span class="st-badge next">NEXT</span>'
          : !unlocked
          ? '<span class="st-badge">🔒</span>'
          : '';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sector-tile' + (!unlocked ? ' locked' : idx === firstUncleared ? ' current' : '');
        btn.disabled = !unlocked;
        btn.innerHTML = `
          <div class="st-num">${lv.code}${badge}</div>
          <div class="st-name">${lv.name}</div>
          <div class="st-meta">${shelters} SHELTERS • ${lv.timeLimit}s</div>
          <div class="st-stars">${'★'.repeat(stars)}${'<span style="opacity:0.22">★</span>'.repeat(3 - stars)}</div>
          <div class="st-score">${bestScore > 0 ? 'BEST ' + bestScore.toLocaleString() : unlocked ? 'READY' : 'LOCKED'}</div>
        `;
        btn.addEventListener('click', () => {
          if (unlocked) this.startLevel(idx);
        });
        grid.appendChild(btn);
      });

      $('unlockAllBtn').textContent = this.save.unlockAll ? 'RELOCK PROGRESS' : 'UNLOCK ALL';
      $('levelsModal').classList.remove('hidden');
      $('howModal').classList.add('hidden');
      $('endModal').classList.add('hidden');
      $('pauseModal').classList.add('hidden');
    }

    _openHowModal() {
      this.sound.unlock();
      this.howWasPlaying = (this.mode === 'playing');
      if (this.mode === 'playing') this.mode = 'paused';
      this.drawing = null;
      this.sound.setDrawTone(false);
      $('howModal').classList.remove('hidden');
      $('levelsModal').classList.add('hidden');
      $('pauseModal').classList.add('hidden');
    }

    _closeHowModal() {
      $('howModal').classList.add('hidden');
      if (this.howWasPlaying) {
        this.howWasPlaying = false;
        this.mode = 'playing';
      }
    }

    _returnToTitle() {
      this.mode = 'title';
      this.drawing = null;
      this.sound.setDrawTone(false);
      $('hud').classList.add('hidden');
      $('pauseModal').classList.add('hidden');
      $('endModal').classList.add('hidden');
      $('levelsModal').classList.add('hidden');
      $('howModal').classList.add('hidden');
      $('titleOverlay').classList.remove('hidden');
      this._loadPreviewScene();
      this.renderer.setBoardSize(L.BOARD_W, L.BOARD_H);
      this._updateTitleProgress();
    }

    setPaused(flag) {
      if (this.mode !== 'playing' && this.mode !== 'paused') return;
      this.mode = flag ? 'paused' : 'playing';
      this.drawing = null;
      this.sound.setDrawTone(false);
      $('pauseModal').classList.toggle('hidden', !flag);
    }

    _bindInput() {
      window.addEventListener('resize', () => this._handleResize());

      window.addEventListener('keydown', (e) => {
        const k = e.key.toLowerCase();
        if (k === 'm') {
          this.sound.unlock();
          const muted = this.sound.toggleMute();
          $('muteBtn').textContent = muted ? '🔇' : '🔊';
          return;
        }
        if (this.mode === 'playing') {
          if (k === 'escape') this.setPaused(true);
          else if (k === 'z') this.undoPath();
          else if (k === 'c') this.clearPaths();
          else if (k === '?' || k === 'h') this._openHowModal();
          else if (k === 'r') {
            if (this.level.isProcedural) this.startProcedural(this.proceduralTier);
            else this.startLevel(this.levelIndex);
          }
        } else if (this.mode === 'paused' && k === 'escape') {
          if (!$('howModal').classList.contains('hidden')) {
            this._closeHowModal();
          } else if (!$('levelsModal').classList.contains('hidden')) {
            $('levelsModal').classList.add('hidden');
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
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    _handleResize() {
      this.renderer.resize(window.innerWidth, window.innerHeight);
    }

    _onPointerDown(e) {
      this.sound.unlock();
      if (this.mode !== 'playing') return;

      const pt = this.renderer.screenToBoard(e.clientX, e.clientY);

      // Right click erases hovered path
      if (e.button === 2) {
        if (this.drawing) {
          this.drawing = null;
          this.sound.setDrawTone(false);
          return;
        }
        const idx = G.findPathAt(pt.x, pt.y, this.paths, 14);
        if (idx >= 0) this._removePath(idx);
        return;
      }

      if (e.button !== 0) return;

      const node = G.findNodeAt(pt.x, pt.y, this.level.nodes, 16);
      if (node) {
        this.drawing = {
          fromId: node.id,
          points: [{ x: node.x, y: node.y }],
          cost: 0,
          nearDanger: false,
          overBudget: false,
          claimedTemp: new Set(),
        };
        this.sound.startDraw();
      } else {
        // Gentle hint if player clicks on empty snow
        const pathIdx = G.findPathAt(pt.x, pt.y, this.paths, 12);
        if (pathIdx >= 0) {
          this._showToast('Right-click a path (or press Undo) to remove it', 'normal', 2.0);
        }
      }
    }

    _onPointerMove(e) {
      if (this.mode !== 'playing') return;
      const pt = this.renderer.screenToBoard(e.clientX, e.clientY);

      // Clamp to playfield bounds (supports expanded Level 5 board)
      const bw = this.level.boardW || L.BOARD_W;
      const bh = this.level.boardH || L.BOARD_H;
      const x = Math.max(40, Math.min(bw - 40, pt.x));
      const y = Math.max(105, Math.min(bh - 52, pt.y));

      const node = G.findNodeAt(x, y, this.level.nodes, 14);
      this.hoveredNodeId = node ? node.id : null;

      if (!this.drawing) {
        this.hoveredPathIdx = G.findPathAt(x, y, this.paths, 13);
        return;
      }
      this.hoveredPathIdx = -1;

      const d = this.drawing;
      const tail = d.points[d.points.length - 1];
      const segLen = G.dist(tail.x, tail.y, x, y);
      if (segLen < 6) return;

      // Sub-step long drags so the path can never tunnel across a hazard or mover
      const steps = Math.max(1, Math.ceil(segLen / 10));
      let prevX = tail.x;
      let prevY = tail.y;

      for (let i = 1; i <= steps; i++) {
        const nx = tail.x + ((x - tail.x) * i) / steps;
        const ny = tail.y + ((y - tail.y) * i) / steps;

        const safety = G.checkSegmentSafety(prevX, prevY, nx, ny, this.level, this.moverTime);
        if (safety.hit) {
          this._triggerHazardFail(safety.x, safety.y, safety.kind);
          return;
        }

        d.nearDanger = safety.near;

        const stepCost = G.segmentCost(prevX, prevY, nx, ny, this.level.zones);
        d.cost += stepCost;
        d.points.push({ x: nx, y: ny });

        // Check bonus supply caches touched along the path
        for (const c of this.level.caches) {
          if (!this.claimedCaches.has(c.id) && !d.claimedTemp.has(c.id)) {
            if (G.dist(nx, ny, c.x, c.y) <= 24) {
              d.claimedTemp.add(c.id);
              this._spawnBurst(c.x, c.y, c.bonusType === 'time' ? '#ffd45c' : '#63d4ff', 10);
            }
          }
        }

        const totalWithTemp = this.net.totalUsed + d.cost;
        d.overBudget = totalWithTemp > this.cableBudget;
        if (d.overBudget) {
          this.sound.setDrawTone(true, 1, true);
          this._spawnFloat(nx, ny - 14, 'OUT OF CABLE', '#ff6b78');
          this._showToast('Cable limit reached! Try a shorter route or remove a path.', 'danger', 2.0);
          this.drawing = null;
          this.sound.setDrawTone(false);
          return;
        }

        prevX = nx;
        prevY = ny;

        // Magnetic snap complete if dragged onto another shelter or relay node!
        const snapNode = G.findNodeAt(nx, ny, this.level.nodes, 8);
        if (snapNode && snapNode.id !== d.fromId && d.points.length >= 4) {
          this._completeConnection(snapNode);
          return;
        }
      }

      this.sound.setDrawTone(true, (this.net.totalUsed + d.cost) / this.cableBudget, d.nearDanger);
    }

    _onPointerUp(e) {
      if (!this.drawing || this.mode !== 'playing') return;
      const d = this.drawing;
      const pt = this.renderer.screenToBoard(e.clientX, e.clientY);
      const target = G.findNodeAt(pt.x, pt.y, this.level.nodes, 18);

      if (target && target.id !== d.fromId && d.points.length >= 2) {
        const tail = d.points[d.points.length - 1];
        const safety = G.checkSegmentSafety(tail.x, tail.y, target.x, target.y, this.level, this.moverTime);
        if (!safety.hit) {
          this._completeConnection(target);
          return;
        }
        this._triggerHazardFail(safety.x, safety.y, safety.kind);
        return;
      }

      this.drawing = null;
      this.sound.setDrawTone(false);
    }

    _completeConnection(targetNode) {
      const d = this.drawing;
      this.drawing = null;
      this.sound.setDrawTone(false);

      // Avoid exact duplicate edge between the same pair unless player replaced it
      const duplicate = this.paths.some(
        (p) => (p.fromId === d.fromId && p.toId === targetNode.id) ||
               (p.fromId === targetNode.id && p.toId === d.fromId)
      );
      if (duplicate) {
        this._showToast('Those shelters are already linked!', 'normal', 1.8);
        return;
      }

      const finalPts = G.simplifyPath([...d.points, { x: targetNode.x, y: targetNode.y }], 8);
      // Recompute exact cost cleanly
      let exactCost = 0;
      for (let i = 0; i < finalPts.length - 1; i++) {
        exactCost += G.segmentCost(finalPts[i].x, finalPts[i].y, finalPts[i + 1].x, finalPts[i + 1].y, this.level.zones);
      }

      const cacheIds = Array.from(d.claimedTemp);
      this.paths.push({
        fromId: d.fromId,
        toId: targetNode.id,
        points: finalPts,
        cost: exactCost,
        cacheIds,
      });

      // Grant any caches claimed by this committed safe path!
      for (const cid of cacheIds) {
        const c = this.level.caches.find((x) => x.id === cid);
        if (!c || this.claimedCaches.has(cid)) continue;
        this.claimedCaches.add(cid);
        this.score += 150;
        if (c.bonusType === 'time') {
          this.timeLeft = Math.min(this.level.timeLimit + 25, this.timeLeft + c.amount);
          this._spawnFloat(c.x, c.y - 10, `+${c.amount}s +150`, '#ffd45c');
          this._showToast(`Supply cache secured! +${c.amount}s & +150 pts`, 'bonus', 2.2);
        } else {
          this.cableBudget += c.amount;
          this._spawnFloat(c.x, c.y - 10, `+${c.amount}m +150`, '#63d4ff');
          this._showToast(`Insulated spool recovered! +${c.amount}m & +150 pts`, 'bonus', 2.2);
        }
        this.sound.bonusCache();
      }

      const prevLinked = this.net.linkedShelters;
      this.net = G.solveNetwork(this.level, this.paths);

      this._spawnBurst(targetNode.x, targetNode.y, '#38f2c2', 16);
      this.sound.connectShelter(this.net.linkedShelters);
      if (this.net.linkedShelters > prevLinked) {
        const gained = (this.net.linkedShelters - prevLinked) * 250;
        this.score += gained;
        this._spawnFloat(targetNode.x, targetNode.y - 32, `LINKED! +${gained}`, '#9effe5');
      }

      this._updateHUD();

      // Check Sector Win Condition!
      if (this.net.allLinked) {
        this._finishSector(true);
      }
    }

    _triggerHazardFail(x, y, kind) {
      this.drawing = null;
      this.sound.setDrawTone(false);
      this.sound.hazardHit();
      this.hazardHits++;

      const penalty = 3;
      this.score = Math.max(0, this.score - 50);
      this.timeLeft = Math.max(0, this.timeLeft - penalty);
      this.penaltyTimer = 1.1;
      this.hazardFlash = 0.78;
      this.shakeMag = 9;

      const msgMap = {
        rock: 'Ridge collision! Route around obstacles (-3s)',
        blocked: 'Path unavailable! Collapsed zone blocks direct route (-3s)',
        fire: 'Geothermal vent! Reroute away from heat (-3s)',
        acid: 'Acid danger zone! Path dissolved (-3s)',
        danger: 'Radiation zone! Find a safe detour (-3s)',
        barrier: 'Moving barrier impact! Time your draw carefully (-3s)',
        zone_mover: 'Moving danger zone! Wait for a safe opening (-3s)',
        storm: 'Storm cell hit! Slip through after it passes (-3s)',
        drone: 'Patrol drone hit! Wait for clear corridor (-3s)',
      };
      this._spawnBurst(x, y, kind === 'acid' ? '#a5eb48' : kind === 'fire' || kind === 'barrier' ? '#ff9933' : '#ff4d5a', 20);
      this._spawnFloat(x, y - 16, `-${penalty}s ${kind === 'blocked' ? 'BLOCKED' : kind === 'fire' ? 'VENT' : kind === 'acid' ? 'ACID' : kind === 'rock' ? 'BLOCKED' : kind === 'barrier' ? 'BARRIER' : 'DANGER'}!`, '#ff6b78');
      this._showToast(msgMap[kind] || 'Hazard strike! Safe path severed (-3s)', 'danger', 2.4);

      if (this.timeLeft <= 0) {
        this._finishSector(false);
      }
    }

    _removePath(idx) {
      const removed = this.paths.splice(idx, 1)[0];
      if (!removed) return;
      this.net = G.solveNetwork(this.level, this.paths);
      this.sound.undo();
      const mid = removed.points[Math.floor(removed.points.length / 2)];
      if (mid) this._spawnFloat(mid.x, mid.y, 'REMOVED', '#ffaa3b');
      this._updateHUD();
    }

    undoPath() {
      if (this.mode !== 'playing') return;
      if (this.drawing) {
        this.drawing = null;
        this.sound.setDrawTone(false);
        return;
      }
      if (this.paths.length === 0) return;
      this._removePath(this.paths.length - 1);
    }

    clearPaths() {
      if (this.mode !== 'playing') return;
      this.drawing = null;
      this.sound.setDrawTone(false);
      if (this.paths.length === 0) return;
      this.paths = [];
      this.net = G.solveNetwork(this.level, this.paths);
      this.sound.undo();
      this._updateHUD();
      this._showToast('All paths cleared', 'normal', 1.4);
    }

    _spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 145;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.4,
          size: 2 + Math.random() * 3.8,
          color,
          glow: true,
        });
      }
    }

    _spawnFloat(x, y, text, color) {
      this.floats.push({ x, y, vy: -34, text, color, life: 0, maxLife: 1.15 });
    }

    _showToast(msg, kind, dur) {
      const el = $('statusToast');
      el.textContent = msg;
      el.className = 'status-toast ' + (kind === 'danger' ? 'danger' : kind === 'bonus' ? 'bonus' : '');
      el.classList.remove('hidden');
      this.toastTimer = dur || 2.2;
    }

    _finishSector(won) {
      this.mode = won ? 'won' : 'lost';
      this.drawing = null;
      this.sound.setDrawTone(false);

      if (won) {
        this.sound.victory();
        const ratio = this.timeLeft / this.level.timeLimit;
        let stars = 1;
        if (ratio >= 0.25) stars = 2;
        if (ratio >= 0.45 && this.hazardHits === 0) stars = 3;

        const timeBonus = Math.round(this.timeLeft * 25);
        const effRatio = Math.max(0, 1 - this.net.totalUsed / Math.max(1, this.cableBudget));
        const effBonus = Math.round(effRatio * 400);
        const cleanBonus = this.hazardHits === 0 ? 300 : 0;
        const clearBonus = 400;
        this.score += clearBonus + timeBonus + effBonus + cleanBonus;

        if (!this.level.isProcedural) {
          const prev = this.save.levels[this.level.id];
          this.save.levels[this.level.id] = {
            stars: Math.max(stars, prev ? prev.stars : 0),
            bestTime: Math.max(Math.round(this.timeLeft), prev ? prev.bestTime : 0),
            bestScore: Math.max(this.score, prev && prev.bestScore ? prev.bestScore : 0),
          };
          this.save.bestTotal = Math.max(this.save.bestTotal || 0, this._totalCampaignScore());
          this._persistSave();
        }

        $('endCard').className = 'modal-card narrow victory';
        $('endEmblem').textContent = '✓';
        $('endKicker').textContent = this.level.isFinal
          ? 'CAMPAIGN COMPLETE'
          : `${this.level.code} STABILIZED`;
        $('endTitle').textContent = this.level.isFinal
          ? 'SECTOR SAVED'
          : 'NETWORK ONLINE';
        $('endReason').textContent = this.level.isFinal
          ? 'Incredible! You linked the entire Ultimate Survival grid!'
          : cleanBonus > 0
          ? 'Flawless safe routing! +300 clean-run bonus.'
          : 'Every shelter connected before conditions worsened.';
        const sr = $('starRow');
        sr.classList.remove('hidden');
        sr.innerHTML = '★'.repeat(stars) + `<span class="dim">${'★'.repeat(3 - stars)}</span>`;

        $('endPrimaryBtn').textContent = this.level.isProcedural
          ? 'NEXT PROCEDURAL'
          : (this.levelIndex + 1 < L.LEVELS.length ? 'NEXT LEVEL' : 'PROCEDURAL MODE');
      } else {
        this.sound.fail();
        $('endCard').className = 'modal-card narrow gameover';
        $('endEmblem').textContent = '!';
        $('endKicker').textContent = 'WHITEOUT ARRIVED';
        $('endTitle').textContent = 'GAME OVER';
        $('endReason').textContent = `${this.net.linkedShelters} of ${this.net.totalShelters} shelters were reached before zero.`;
        $('starRow').classList.add('hidden');
        $('endPrimaryBtn').textContent = 'RETRY';
      }

      const used = Math.round(this.net.totalUsed);
      $('endStats').innerHTML = `
        <div class="stat-box"><span>SCORE</span><b>${this.score.toLocaleString()}</b></div>
        <div class="stat-box"><span>TIME LEFT</span><b>${this._fmtTime(this.timeLeft)}</b></div>
        <div class="stat-box"><span>SHELTERS</span><b>${this.net.linkedShelters} / ${this.net.totalShelters}</b></div>
        <div class="stat-box"><span>SAFE PATH</span><b>${used}m (${this.hazardHits} hits)</b></div>
      `;
      $('endModal').classList.remove('hidden');
    }

    _fmtTime(sec) {
      const s = Math.max(0, Math.ceil(sec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }

    _updateHUD() {
      $('shelterCount').textContent = `${this.net.linkedShelters} / ${this.net.totalShelters}`;
      $('scoreVal').textContent = this.score.toLocaleString();
      $('timerDigits').textContent = this._fmtTime(this.timeLeft);

      const tRatio = Math.max(0, Math.min(1, this.timeLeft / this.level.timeLimit));
      $('timerBar').style.width = `${tRatio * 100}%`;
      const urgent = this.timeLeft <= 12;
      $('timerPanel').classList.toggle('urgent', urgent);

      $('timerPenalty').classList.toggle('hidden', this.penaltyTimer <= 0);
      $('urgentVignette').style.opacity = urgent
        ? String((1 - this.timeLeft / 12) * 0.55 + Math.sin(this.time * 7) * 0.12)
        : '0';
      $('hazardVignette').style.opacity = String(this.hazardFlash);

      const activeCost = this.drawing ? this.drawing.cost : 0;
      const used = Math.round(this.net.totalUsed + activeCost);
      $('cableText').textContent = `${used} / ${Math.round(this.cableBudget)}m`;
      const cRatio = Math.min(100, (used / Math.max(1, this.cableBudget)) * 100);
      const cBar = $('cableBar');
      cBar.style.width = `${cRatio}%`;
      cBar.classList.toggle('over', used > this.cableBudget);
    }

    _loop(now) {
      const rawDt = (now - this.lastFrame) / 1000;
      this.lastFrame = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.time += dt;

      if (this.mode === 'playing') {
        this.timeLeft = Math.max(0, this.timeLeft - dt);
        const tRatio = this.timeLeft / Math.max(1, this.level.timeLimit);
        this.stormLevel = Math.min(1, 0.18 + (1 - tRatio) * 0.82);
        // Moving hazards gradually accelerate as conditions worsen (smoothly integrated, no jumps!)
        this.moverTime += dt * (1 + Math.max(0, this.stormLevel - 0.25) * 0.45);
        this.sound.updateWind(this.stormLevel);

        // Countdown ticks during final 12 seconds
        const secCeil = Math.ceil(this.timeLeft);
        if (secCeil <= 12 && secCeil > 0 && secCeil !== this.lastTickSec) {
          this.lastTickSec = secCeil;
          this.sound.tick(secCeil <= 5);
        }

        // Check if a moving storm/drone collided with the path CURRENTLY being drawn!
        if (this.drawing && this.drawing.points.length >= 2) {
          const pts = this.drawing.points;
          for (let i = 0; i < pts.length - 1; i++) {
            const safety = G.checkSegmentSafety(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, this.level, this.moverTime);
            if (safety.hit) {
              this._triggerHazardFail(safety.x, safety.y, safety.kind);
              break;
            }
          }
        }

        if (this.timeLeft <= 0 && this.mode === 'playing') {
          this._finishSector(false);
        }

        if (this.toastTimer > 0) {
          this.toastTimer -= dt;
          if (this.toastTimer <= 0) $('statusToast').classList.add('hidden');
        }
        if (this.penaltyTimer > 0) this.penaltyTimer = Math.max(0, this.penaltyTimer - dt);

        this._updateHUD();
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
        this.shakeMag = 0;
        this.shakeX = 0;
        this.shakeY = 0;
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life += dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.18, dt);
        pt.vy *= Math.pow(0.18, dt);
        if (pt.life >= pt.maxLife) this.particles.splice(i, 1);
      }

      for (let i = this.floats.length - 1; i >= 0; i--) {
        const ft = this.floats[i];
        ft.life += dt;
        ft.y += ft.vy * dt;
        ft.vy *= 0.94;
        if (ft.life >= ft.maxLife) this.floats.splice(i, 1);
      }

      this.renderer.render(this, dt);
      requestAnimationFrame(this._loop);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    global.SNP.game = new Game();
  });
})(window);
