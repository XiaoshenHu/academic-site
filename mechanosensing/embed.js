(() => {
  const frame = document.querySelector('[data-mechanosensing-embed]');
  if (!frame) return;
  const root = document.documentElement;
  const origin = window.location.origin;

  function sendTheme() {
    const theme = root.dataset.theme === 'dark' ? 'dark' : 'light';
    frame.contentWindow?.postMessage({ type: 'bjmr:mechanosensing-theme', theme }, origin);
  }

  window.addEventListener('message', (event) => {
    if (event.origin !== origin || event.source !== frame.contentWindow) return;
    if (event.data?.type !== 'bjmr:mechanosensing-height') return;
    const height = event.data.height;
    if (!Number.isFinite(height) || height < 1 || height > 12000) return;
    frame.height = String(Math.ceil(height));
  });
  frame.addEventListener('load', sendTheme);
  new MutationObserver(sendTheme).observe(root, { attributeFilter: ['data-theme'] });
  sendTheme();
})();
