(() => {
  let expanded = null;
  let trigger = null;
  let scrollY = 0;
  let bodyStyle = '';

  function closeMap() {
    if (!expanded) return;
    expanded.classList.remove('map-expanded', 'tools-open');
    expanded.querySelector('.map-expand-button').setAttribute('aria-expanded', 'false');
    expanded.querySelector('.map-fullscreen-bar').hidden = true;
    expanded = null;
    document.body.style.cssText = bodyStyle;
    document.documentElement.classList.remove('map-fullscreen-open');
    window.scrollTo(0, scrollY);
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  }

  document.querySelectorAll('.tab-panel.faerun').forEach(panel => {
    const expand = document.createElement('button');
    expand.type = 'button';
    expand.className = 'map-expand-button';
    expand.textContent = '⛶';
    expand.setAttribute('aria-label', 'Открыть карту на весь экран');
    expand.setAttribute('aria-expanded', 'false');
    expand.setAttribute('aria-controls', panel.id);
    panel.querySelector('.faerun-controls').prepend(expand);
    const bar = document.createElement('div');
    bar.className = 'map-fullscreen-bar';
    bar.hidden = true;
    const tools = panel.querySelector('.map-marker-tools');
    if (tools) {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.textContent = 'Метки';
      tools.id = 'fullscreen-marker-tools';
      toggle.setAttribute('aria-controls', tools.id);
      function showTools(open) {
        toggle.setAttribute('aria-expanded', String(open));
        panel.classList.toggle('tools-open', open);
        if (!open && tools.contains(document.activeElement)) toggle.focus({ preventScroll: true });
      }
      expand.addEventListener('click', () => showTools(false));
      toggle.addEventListener('click', () => showTools(!panel.classList.contains('tools-open')));
      panel.addEventListener('map-focus', () => {
        if (expanded === panel) showTools(false);
      });
      panel.querySelector('#map-add-marker').addEventListener('click', () => {
        if (expanded === panel && panel.classList.contains('map-placing')) showTools(false);
      });
      panel.querySelector('.barovia-canvas').addEventListener('pointerdown', () => {
        if (expanded === panel) showTools(false);
      });
      bar.append(toggle);
    }
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Выйти из полноэкранной карты');
    close.addEventListener('click', closeMap);
    bar.append(close);
    panel.prepend(bar);
    expand.addEventListener('click', () => {
      if (expanded) closeMap();
      trigger = expand;
      expanded = panel;
      scrollY = window.scrollY;
      bodyStyle = document.body.style.cssText;
      document.body.style.position = 'fixed';
      document.body.style.top = -scrollY + 'px';
      document.body.style.width = '100%';
      document.documentElement.classList.add('map-fullscreen-open');
      panel.classList.add('map-expanded');
      expand.setAttribute('aria-expanded', 'true');
      bar.hidden = false;
      close.focus({ preventScroll: true });
    });
  });
  window.addEventListener('hashchange', closeMap);
  document.addEventListener('keydown', event => {
    if (!expanded || expanded.querySelector('dialog[open]')) return;
    if (event.key === 'Escape') { event.preventDefault(); closeMap(); }
    if (event.key === 'Tab') {
      const controls = [...expanded.querySelectorAll('button, input, select, summary, [tabindex="0"]')]
        .filter(el => !el.disabled && el.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    }
  });
})();
