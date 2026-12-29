/* Delta Aqueduct Gyroscope - Phase 4: Main Menu, Level Select, Instructions & Game HUD */
(function (global) {
  'use strict';

  const LEVEL_INFO = {
    1: { code: 'LEVEL 1', name: 'SINGLE BASIN LOCK', timeLimit: 60 },
    2: { code: 'LEVEL 2', name: 'SPLIT AQUEDUCT LANES', timeLimit: 75 },
  };

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function createUI(handlers) {
    const els = {
      mainMenu: document.getElementById('mainMenu'),
      levelModal: document.getElementById('levelModal'),
      instructionsModal: document.getElementById('instructionsModal'),
      selectedLevelLabel: document.getElementById('selectedLevelLabel'),
      playBtn: document.getElementById('playBtn'),
      levelSelectBtn: document.getElementById('levelSelectBtn'),
      instructionsBtn: document.getElementById('instructionsBtn'),
      closeLevelBtn: document.getElementById('closeLevelBtn'),
      closeInstructionsBtn: document.getElementById('closeInstructionsBtn'),
      gotItBtn: document.getElementById('gotItBtn'),
      startSelectedBtn: document.getElementById('startSelectedBtn'),
      backToMenuBtn: document.getElementById('backToMenuBtn'),
      levelCards: Array.from(document.querySelectorAll('.level-card')),
      // Phase 4 HUD elements
      gameHud: document.getElementById('gameHud'),
      hudLevelCode: document.getElementById('hudLevelCode'),
      hudLevelName: document.getElementById('hudLevelName'),
      hudStabilityVal: document.getElementById('hudStabilityVal'),
      hudStabilityBar: document.getElementById('hudStabilityBar'),
      hudTimer: document.getElementById('hudTimer'),
      hudBarrier: document.getElementById('hudBarrier'),
      hudBarrierLabel: document.getElementById('hudBarrierLabel'),
      hudScore: document.getElementById('hudScore'),
      hudPauseBtn: document.getElementById('hudPauseBtn'),
      hudRestartBtn: document.getElementById('hudRestartBtn'),
    };

    let selectedLevel = 1;

    function updateSelectedLabel() {
      const info = LEVEL_INFO[selectedLevel] || LEVEL_INFO[1];
      els.selectedLevelLabel.textContent = `SELECTED: ${info.code} • ${info.name}`;
      els.levelCards.forEach((card) => {
        card.classList.toggle('active', Number(card.dataset.level) === selectedLevel);
      });
    }

    function showMainMenu() {
      els.mainMenu.classList.remove('hidden');
      els.levelModal.classList.add('hidden');
      els.instructionsModal.classList.add('hidden');
      els.gameHud.classList.add('hidden');
    }

    function hideMainMenu() {
      els.mainMenu.classList.add('hidden');
      els.levelModal.classList.add('hidden');
      els.instructionsModal.classList.add('hidden');
      els.gameHud.classList.remove('hidden');
    }

    function updateHud(state) {
      const info = LEVEL_INFO[state.currentLevel] || LEVEL_INFO[1];
      els.hudLevelCode.textContent = info.code;
      els.hudLevelName.textContent = info.name;

      const stab = Math.max(0, Math.min(100, Math.round(state.stability)));
      els.hudStabilityVal.textContent = `${stab}%`;
      els.hudStabilityBar.style.width = `${stab}%`;
      els.hudStabilityBar.className = 'meter-fill ' + (stab >= 60 ? 'cyan' : stab >= 30 ? 'amber' : 'red');

      els.hudTimer.textContent = formatTime(state.timeLeft);
      els.hudScore.textContent = Math.round(state.score).toLocaleString();

      const phase = state.barrierPhase || 'cyan';
      els.hudBarrier.className = `barrier-pill ${phase}`;
      els.hudBarrierLabel.textContent = `BARRIER: ${phase.toUpperCase()}`;

      els.hudPauseBtn.textContent = state.paused ? '▶ RESUME' : '⏸ PAUSE';
    }

    function openLevelModal() {
      els.levelModal.classList.remove('hidden');
      els.instructionsModal.classList.add('hidden');
    }

    function closeLevelModal() {
      els.levelModal.classList.add('hidden');
    }

    function openInstructions() {
      els.instructionsModal.classList.remove('hidden');
      els.levelModal.classList.add('hidden');
    }

    function closeInstructions() {
      els.instructionsModal.classList.add('hidden');
    }

    // Bind button events
    els.playBtn.addEventListener('click', () => handlers.onStartLevel(selectedLevel));
    els.startSelectedBtn.addEventListener('click', () => handlers.onStartLevel(selectedLevel));
    els.levelSelectBtn.addEventListener('click', openLevelModal);
    els.closeLevelBtn.addEventListener('click', closeLevelModal);
    els.instructionsBtn.addEventListener('click', openInstructions);
    els.closeInstructionsBtn.addEventListener('click', closeInstructions);
    els.gotItBtn.addEventListener('click', closeInstructions);
    els.backToMenuBtn.addEventListener('click', () => handlers.onReturnToMenu());
    els.hudPauseBtn.addEventListener('click', () => handlers.onTogglePause());
    els.hudRestartBtn.addEventListener('click', () => handlers.onRestartLevel());

    els.levelCards.forEach((card) => {
      card.addEventListener('click', () => {
        selectedLevel = Number(card.dataset.level) || 1;
        updateSelectedLabel();
      });
    });

    updateSelectedLabel();

    return {
      getSelectedLevel: () => selectedLevel,
      showMainMenu,
      hideMainMenu,
      updateHud,
      openLevelModal,
      closeLevelModal,
      openInstructions,
      closeInstructions,
    };
  }

  global.DAG = global.DAG || {};
  global.DAG.UI = { createUI, LEVEL_INFO, formatTime };
})(window);
