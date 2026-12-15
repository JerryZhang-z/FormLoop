// Apply the saved appearance before loading styles, including on a cold refresh.
(() => {
  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');
  function read(key) {
    try { return localStorage.getItem('xunlian.' + key); } catch { return null; }
  }
  function update() {
    const { mode } = root.dataset;
    root.dataset.theme = mode === 'system' ? (system.matches ? 'dark' : 'light') : mode;
    document.querySelector('meta[name="theme-color"]').content =
      root.dataset.theme === 'dark' ? '#101c21' : '#edf3f2';
  }
  function restore() {
    const mode = read('mode');
    root.dataset.mode = ['system', 'light', 'dark'].includes(mode) ? mode : 'system';
    root.dataset.motion = read('motion') === 'reduced' ? 'reduced' : 'auto';
    update();
  }
  restore();
  system.addEventListener('change', update);
  window.addEventListener('storage', event => {
    if (!event.key || ['xunlian.mode', 'xunlian.motion'].includes(event.key)) restore();
  });
  window.addEventListener('xunlian:theme', update);
})();
