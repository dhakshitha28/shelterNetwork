/* Shelter Network - UI Controller, Modals, HUD & Save Persistence */
(function (global) {
  'use strict';

  const L = global.SNP.Levels;
  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = 'shelter_network_puzzle_save_v1';

  class UIController {
    constructor() {
      this.save = this.loadSave();
      this.toastTimer = 0;
      this.penaltyTimer = 0;
    }

    loadSave() {
      try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        if (!raw.levels) {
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

    persistSave() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.save));
      } catch (e) {}
    }

    isLevelUnlocked(index) {
      if (index === 0 || this.save.unlockAll) return true;
      return !!this.save.levels[L.LEVELS[index - 1].id];
    }

    getTotalScore() {
      let total = 0;
      for (const lv of L.LEVELS) {
        const rec = this.save.levels[lv.id];
        if (rec && rec.bestScore) total += rec.bestScore;
      }
      return total;
    }

    getNextPlayIndex() {
      for (let i = 0; i < L.LEVELS.length; i++) {
        if (!this.save.levels[L.LEVELS[i].id]) return i;
      }
      return L.LEVELS.length - 1;
    }

    recordWin(level, stars, timeLeft, score) {
      if (level.isProcedural) return;
      const prev = this.save.levels[level.id];
      this.save.levels[level.id] = {
        stars: Math.max(stars, prev ? prev.stars : 0),
        bestTime: Math.max(Math.round(timeLeft), prev ? prev.bestTime : 0),
        bestScore: Math.max(score, prev && prev.bestScore ? prev.bestScore : 0),
      };
      this.save.bestTotal = Math.max(this.save.bestTotal || 0, this.getTotalScore());
      this.persistSave();
    }

    toggleUnlockAll() {
      this.save.unlockAll = !this.save.unlockAll;
      this.persistSave();
    }

    formatTime(sec) {
      const s = Math.max(0, Math.ceil(sec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }

    updateTitleProgress() {
      let stars = 0;
      let cleared = 0;
      for (const lv of L.LEVELS) {
        const s = this.save.levels[lv.id];
        if (s) {
          cleared++;
          stars += s.stars || 0;
        }
      }
      const total = this.getTotalScore();
      $('titleProgress').textContent = cleared > 0
        ? `PROGRESS: ${cleared}/${L.LEVELS.length} • ★ ${stars}/${L.LEVELS.length * 3} • SCORE ${total.toLocaleString()}`
        : `${L.LEVELS.length} SECTORS + PROCEDURAL MODE`;
    }

    showScreen(name) {
      const showTitle = name === 'title';
      $('titleOverlay').classList.toggle('hidden', !showTitle);
      $('hud').classList.toggle('hidden', showTitle);
      if (name !== 'levels') $('levelsModal').classList.add('hidden');
      if (name !== 'how') $('howModal').classList.add('hidden');
      if (name !== 'pause') $('pauseModal').classList.add('hidden');
      if (name !== 'end') $('endModal').classList.add('hidden');
    }

    setSectorHeader(level) {
      $('sectorCode').textContent = level.code;
      $('sectorName').textContent = level.name;
      $('timerPenalty').classList.add('hidden');
      const pipsEl = $('levelPips');
      if (level.isProcedural) {
        pipsEl.innerHTML = '';
      } else {
        pipsEl.innerHTML = L.LEVELS.map((lv) => {
          const cls = lv.id === level.id
            ? 'active'
            : this.save.levels[lv.id]
            ? 'done'
            : '';
          return `<span class="level-pip ${cls}"></span>`;
        }).join('');
      }
    }

    updateHUD(state) {
      $('shelterCount').textContent = `${state.net.linkedShelters} / ${state.net.totalShelters}`;
      $('scoreVal').textContent = state.score.toLocaleString();
      $('timerDigits').textContent = this.formatTime(state.timeLeft);

      const tRatio = Math.max(0, Math.min(1, state.timeLeft / state.level.timeLimit));
      $('timerBar').style.width = `${tRatio * 100}%`;
      const urgent = state.timeLeft <= 12;
      $('timerPanel').classList.toggle('urgent', urgent);

      $('timerPenalty').classList.toggle('hidden', this.penaltyTimer <= 0);
      $('urgentVignette').style.opacity = urgent
        ? String((1 - state.timeLeft / 12) * 0.55 + Math.sin(state.time * 7) * 0.12)
        : '0';
      $('hazardVignette').style.opacity = String(state.hazardFlash);

      const activeCost = state.drawing ? state.drawing.cost : 0;
      const used = Math.round(state.net.totalUsed + activeCost);
      $('cableText').textContent = `${used} / ${Math.round(state.cableBudget)}m`;
      const cRatio = Math.min(100, (used / Math.max(1, state.cableBudget)) * 100);
      const cBar = $('cableBar');
      cBar.style.width = `${cRatio}%`;
      cBar.classList.toggle('over', used > state.cableBudget);
    }

    tickTimers(dt) {
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) $('statusToast').classList.add('hidden');
      }
      if (this.penaltyTimer > 0) {
        this.penaltyTimer = Math.max(0, this.penaltyTimer - dt);
      }
    }

    triggerPenaltyBadge() {
      this.penaltyTimer = 1.1;
    }

    showToast(msg, kind, dur) {
      const el = $('statusToast');
      el.textContent = msg;
      el.className = 'status-toast ' + (kind === 'danger' ? 'danger' : kind === 'bonus' ? 'bonus' : '');
      el.classList.remove('hidden');
      this.toastTimer = dur || 2.2;
    }

    setMuteIcon(muted) {
      $('muteBtn').textContent = muted ? '🔇' : '🔊';
    }

    renderLevelSelect(onSelectLevel) {
      const grid = $('sectorGrid');
      grid.innerHTML = '';
      let firstUncleared = L.LEVELS.findIndex((lv) => !this.save.levels[lv.id]);
      if (firstUncleared < 0) firstUncleared = L.LEVELS.length - 1;

      L.LEVELS.forEach((lv, idx) => {
        const rec = this.save.levels[lv.id];
        const unlocked = this.isLevelUnlocked(idx);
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
          if (unlocked) onSelectLevel(idx);
        });
        grid.appendChild(btn);
      });

      $('unlockAllBtn').textContent = this.save.unlockAll ? 'RELOCK PROGRESS' : 'UNLOCK ALL';
      $('levelsModal').classList.remove('hidden');
      $('howModal').classList.add('hidden');
      $('endModal').classList.add('hidden');
      $('pauseModal').classList.add('hidden');
    }

    showHowModal() {
      $('howModal').classList.remove('hidden');
      $('levelsModal').classList.add('hidden');
      $('pauseModal').classList.add('hidden');
    }

    hideHowModal() {
      $('howModal').classList.add('hidden');
    }

    setPausedModal(show) {
      $('pauseModal').classList.toggle('hidden', !show);
    }

    showEndModal(opts) {
      const { won, level, levelIndex, stars, cleanBonus, score, timeLeft, net, hazardHits } = opts;
      if (won) {
        $('endCard').className = 'modal-card narrow victory';
        $('endEmblem').textContent = '✓';
        $('endKicker').textContent = level.isFinal ? 'CAMPAIGN COMPLETE' : `${level.code} STABILIZED`;
        $('endTitle').textContent = level.isFinal ? 'SECTOR SAVED' : 'NETWORK ONLINE';
        $('endReason').textContent = level.isFinal
          ? 'Incredible! You linked the entire Ultimate Survival grid!'
          : cleanBonus > 0
          ? 'Flawless safe routing! +300 clean-run bonus.'
          : 'Every shelter connected before conditions worsened.';
        const sr = $('starRow');
        sr.classList.remove('hidden');
        sr.innerHTML = '★'.repeat(stars) + `<span class="dim">${'★'.repeat(3 - stars)}</span>`;
        $('endPrimaryBtn').textContent = level.isProcedural
          ? 'NEXT PROCEDURAL'
          : (levelIndex + 1 < L.LEVELS.length ? 'NEXT LEVEL' : 'PROCEDURAL MODE');
      } else {
        $('endCard').className = 'modal-card narrow gameover';
        $('endEmblem').textContent = '!';
        $('endKicker').textContent = 'WHITEOUT ARRIVED';
        $('endTitle').textContent = 'GAME OVER';
        $('endReason').textContent = `${net.linkedShelters} of ${net.totalShelters} shelters were reached before zero.`;
        $('starRow').classList.add('hidden');
        $('endPrimaryBtn').textContent = 'RETRY';
      }

      const used = Math.round(net.totalUsed);
      $('endStats').innerHTML = `
        <div class="stat-box"><span>SCORE</span><b>${score.toLocaleString()}</b></div>
        <div class="stat-box"><span>TIME LEFT</span><b>${this.formatTime(timeLeft)}</b></div>
        <div class="stat-box"><span>SHELTERS</span><b>${net.linkedShelters} / ${net.totalShelters}</b></div>
        <div class="stat-box"><span>SAFE PATH</span><b>${used}m (${hazardHits} hits)</b></div>
      `;
      $('endModal').classList.remove('hidden');
    }

    bindEvents(handlers) {
      $('playBtn').addEventListener('click', handlers.onPlay);
      $('levelsBtn').addEventListener('click', handlers.onOpenLevels);
      $('sectorsHudBtn').addEventListener('click', handlers.onOpenLevels);
      $('howBtn').addEventListener('click', handlers.onOpenHow);
      $('howHudBtn').addEventListener('click', handlers.onOpenHow);
      $('closeHowBtn').addEventListener('click', handlers.onCloseHow);
      $('howStartBtn').addEventListener('click', handlers.onCloseHow);
      $('closeLevelsBtn').addEventListener('click', handlers.onCloseLevels);
      $('endlessBtn').addEventListener('click', handlers.onStartProcedural);
      $('unlockAllBtn').addEventListener('click', handlers.onToggleUnlockAll);

      $('undoBtn').addEventListener('click', handlers.onUndo);
      $('clearBtn').addEventListener('click', handlers.onClear);
      $('restartHudBtn').addEventListener('click', handlers.onRestart);
      $('muteBtn').addEventListener('click', handlers.onToggleMute);
      $('pauseBtn').addEventListener('click', handlers.onPause);
      $('resumeBtn').addEventListener('click', handlers.onResume);
      $('restartPauseBtn').addEventListener('click', handlers.onRestart);
      $('menuPauseBtn').addEventListener('click', handlers.onMenu);

      $('endPrimaryBtn').addEventListener('click', handlers.onEndPrimary);
      $('endRetryBtn').addEventListener('click', handlers.onRestart);
      $('endMenuBtn').addEventListener('click', handlers.onOpenLevels);
    }
  }

  global.SNP = global.SNP || {};
  global.SNP.UI = UIController;
})(window);
