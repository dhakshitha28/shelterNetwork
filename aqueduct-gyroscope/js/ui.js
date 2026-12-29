/* Delta Aqueduct Gyroscope - Phase 3: Main Menu, Level Select & Instructions UI */
(function (global) {
  'use strict';

  const LEVEL_INFO = {
    1: { code: 'LEVEL 1', name: 'SINGLE BASIN LOCK' },
    2: { code: 'LEVEL 2', name: 'SPLIT AQUEDUCT LANES' },
  };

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
      els.backToMenuBtn.classList.add('hidden');
    }

    function hideMainMenu() {
      els.mainMenu.classList.add('hidden');
      els.levelModal.classList.add('hidden');
      els.instructionsModal.classList.add('hidden');
      els.backToMenuBtn.classList.remove('hidden');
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
      openLevelModal,
      closeLevelModal,
      openInstructions,
      closeInstructions,
    };
  }

  global.DAG = global.DAG || {};
  global.DAG.UI = { createUI, LEVEL_INFO };
})(window);
