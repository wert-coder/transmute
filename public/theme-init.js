(function () {
  try {
    var stored = localStorage.getItem('transmute-theme-v2');
    // Light is the default. Dark is opt-in so first-time visitors get the
    // bright, trustworthy look regardless of their operating system theme.
    document.documentElement.dataset.theme = stored === 'dark' ? 'dark' : 'light';
  } catch (_) {
    document.documentElement.dataset.theme = 'light';
  }
})();
