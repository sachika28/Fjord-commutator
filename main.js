(function () {
  window.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('gameCanvas');
    window.GFC.Renderer.init(canvas);
    window.GFC.UI.init();
    window.GFC.Engine.init({
      onStateChange: (mode, state) => window.GFC.UI.onStateChange(mode, state),
      onHudTick: (state) => window.GFC.UI.onHudTick(state)
    });
    window.GFC.Engine.setMode('MENU');
  });
})();
