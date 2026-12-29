/* Shelter Network - Application Bootstrap Entry Point */
(function (global) {
  'use strict';

  function boot() {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) {
      console.error('Shelter Network: #gameCanvas element not found.');
      return;
    }
    global.SNP.instance = new global.SNP.Game(canvas);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
