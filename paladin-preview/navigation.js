(() => {
  const nav = document.querySelector('.paladin-nav');
  const buttons = [...nav.querySelectorAll('button[data-panel]')];
  const panels = [...document.querySelectorAll('.tab-panel')];
  const current = document.getElementById('section-current');
  let active = 'sheet';

  function openSection() {
    const hash = location.hash.slice(1);
    const story = hash === 'character-story';
    const previous = active;
    const button = buttons.find(item => item.dataset.panel === hash) || buttons[0];
    active = button.dataset.panel;
    buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    panels.forEach(panel => panel.classList.toggle('active', panel.id === 'panel-' + active));
    current.textContent = story ? 'Предыстория' : (button.ariaLabel || button.textContent.trim());
    document.title = current.textContent + ' · Палыч Каратау';
    if (active === 'inventory') initInventory();
    if (previous !== active && !story) {
      document.getElementById('sheet-scroll').scrollTop = 0;
      window.scrollTo?.(0, 0);
    }
    if (story) {
      const details = document.getElementById('character-story');
      details.open = true;
      requestAnimationFrame(() => details.scrollIntoView({ block: 'start' }));
    }
  }

  nav.addEventListener('click', event => {
    const button = event.target.closest('button[data-panel]');
    if (!button) return;
    const next = '#' + button.dataset.panel;
    if (location.hash === next) openSection();
    else location.hash = next;
  });
  window.addEventListener('hashchange', openSection);
  window.addEventListener('popstate', openSection);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', openSection);
  else openSection();
})();
