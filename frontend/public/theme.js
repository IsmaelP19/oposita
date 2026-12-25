// Runs before the first paint so that the chosen theme never flashes.
// ThemeService takes over once the app starts.
(function () {
  var theme = 'system';
  try {
    theme = localStorage.getItem('oposita.theme') || theme;
  } catch (error) {
    // Storage can be blocked. Follow the system.
  }
  var dark =
    theme === 'dark' ||
    (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
