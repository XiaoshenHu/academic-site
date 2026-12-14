(() => {
  const selector = document.querySelector('[data-game-tabs]');
  if (!selector) return;

  // The running game is temporarily hidden from the homepage.
  const showRunner = false;
  if (!showRunner) {
    document.getElementById('joint-run-tab')?.remove();
    document.getElementById('joint-run-panel')?.remove();
  }

  const games = Array.from(selector.querySelectorAll('[data-game-tab]'), (tab) => {
    const panel = document.getElementById(tab.getAttribute('aria-controls'));
    return { tab, panel, frame: panel.querySelector('[data-game-frame]'), name: tab.dataset.gameTab };
  });
  const openLink = document.querySelector('[data-game-open]');
  const root = document.documentElement;
  const origin = window.location.origin;
  let selected = games[0];

  function syncFrame(game) {
    if (origin === 'null' || !game.frame.hasAttribute('src')) return;
    const child = game.frame.contentWindow;
    const theme = root.dataset.theme === 'dark' ? 'dark' : 'light';
    child?.postMessage({ type: `bjmr:${game.name}-theme`, theme }, origin);
    child?.postMessage({
      type: `bjmr:${game.name}-visibility`, visible: selected === game && !document.hidden,
    }, origin);
  }

  function select(game, focus = false) {
    selected = game;
    for (const item of games) {
      const active = item === game;
      if (games.length > 1) {
        item.tab.setAttribute('aria-selected', String(active));
        item.tab.tabIndex = active ? 0 : -1;
        item.tab.toggleAttribute('data-game-current', active);
      }
      item.panel.hidden = !active;
    }
    if (game.frame.dataset.src && !game.frame.hasAttribute('src')) {
      game.frame.src = game.frame.dataset.src;
    }
    openLink.href = game.tab.href;
    openLink.setAttribute('aria-label', `独立打开${game.tab.textContent.trim()}`);
    games.forEach(syncFrame);
    if (focus) game.tab.focus();
  }

  if (games.length > 1) {
    selector.setAttribute('role', 'tablist');
    selector.setAttribute('aria-label', '切换小游戏');
  } else {
    selector.remove();
  }
  games.forEach((game, index) => {
    game.frame.addEventListener('load', () => syncFrame(game));
    if (games.length < 2) return;
    game.tab.setAttribute('role', 'tab');
    game.panel.setAttribute('role', 'tabpanel');
    game.panel.setAttribute('aria-labelledby', game.tab.id);
    game.tab.addEventListener('click', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      select(game);
    });
    game.tab.addEventListener('keydown', (event) => {
      const nextIndex = {
        ArrowLeft: (index - 1 + games.length) % games.length,
        ArrowRight: (index + 1) % games.length,
        Home: 0,
        End: games.length - 1,
        ' ': index,
      }[event.key];
      if (nextIndex === undefined) return;
      event.preventDefault();
      select(games[nextIndex], true);
    });
  });

  window.addEventListener('message', (event) => {
    if (origin === 'null' || event.origin !== origin) return;
    const game = games.find(({ frame }) => event.source === frame.contentWindow);
    if (!game || event.data?.type !== `bjmr:${game.name}-height`) return;
    const { height } = event.data;
    if (!Number.isFinite(height) || height < 1 || height > 12000) return;
    game.frame.style.setProperty('--game-height', `${Math.ceil(height)}px`);
  });
  const syncFrames = () => games.forEach(syncFrame);
  new MutationObserver(syncFrames).observe(root, { attributeFilter: ['data-theme'] });
  document.addEventListener('visibilitychange', syncFrames);
  select(selected);
})();
