(() => {
  if (!window.matchMedia('(display-mode: standalone)').matches) return;

  const viewport = window.visualViewport;
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="viewport"]');
  const ruler = document.createElement('div');
  ruler.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100dvh;visibility:hidden;pointer-events:none';
  document.body.append(ruler);
  const scroller = document.getElementById('sheet-scroll');
  let frame, settled, late, refreshing = false, retried = false;
  let previousWidth = window.innerWidth;

  function editing() {
    return (viewport && Math.abs(viewport.scale - 1) > 0.01) ||
      document.activeElement?.matches('input, textarea, [contenteditable="true"]');
  }

  // Request a new safe-area calculation from WebKit without reloading the page.
  function refreshFit() {
    if (!meta || refreshing || editing()) return;
    refreshing = true;
    const original = meta.content;
    const { scrollTop, scrollLeft } = scroller;
    meta.content = original.replace('viewport-fit=cover', 'viewport-fit=auto');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      meta.content = original;
      refreshing = false;
      scroller.scrollTo(scrollLeft, scrollTop);
      schedule();
    }));
  }

  function checkFit() {
    if (refreshing || editing()) return;
    align();
    const available = Math.max(window.innerHeight, root.clientHeight, ruler.offsetHeight);
    const gap = Math.round(available - (viewport?.height || available));
    const landscape = window.innerWidth >= 600 && window.innerWidth > available;
    // Ignore fractional rounding, keyboard-sized changes and ordinary browser tabs.
    if (!landscape || gap < 24 || gap > available * 0.25) {
      root.style.removeProperty('--status-gap');
      return;
    }
    if (!retried) {
      retried = true;
      refreshFit();
    } else {
      // If iOS reserves the status strip outside the page, don't reserve it twice.
      root.style.setProperty('--status-gap', gap + 'px');
    }
  }

  function align() {
    // Don't fight keyboard panning or pinch zoom. The sheet owns its own scroll.
    if (refreshing || editing()) return;

    const height = Math.round(viewport?.height || window.innerHeight);
    if (!height) return;
    root.style.setProperty('--app-height', height + 'px');
    if (window.scrollY || window.scrollX || viewport?.offsetTop || viewport?.offsetLeft) {
      window.scrollTo(0, 0);
    }
  }

  function schedule() {
    if (refreshing) return;
    if (window.innerWidth !== previousWidth) {
      previousWidth = window.innerWidth;
      retried = false;
      root.style.removeProperty('--status-gap');
    }
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(align);
    // iOS can report pre-rotation geometry until the system animation finishes.
    clearTimeout(settled);
    clearTimeout(late);
    settled = setTimeout(align, 300);
    late = setTimeout(checkFit, 850);
  }

  window.addEventListener('orientationchange', () => {
    retried = false;
    schedule();
  });
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  viewport?.addEventListener('resize', schedule);
  document.addEventListener('focusout', schedule);
  const trigger = document.getElementById('screen-info');
  if (trigger) {
    const dialog = document.getElementById('screen-report');
    trigger.hidden = false;
    trigger.addEventListener('click', () => {
      const rail = document.querySelector('.paladin-nav').getBoundingClientRect();
      const bounds = document.body.getBoundingClientRect();
      const size = value => Math.round(value ?? 0);
      dialog.querySelector('pre').textContent = [
        'PWA · 3',
        'Окно ' + innerWidth + ' × ' + innerHeight + '   CSS ' + ruler.offsetHeight,
        'Видимая высота ' + size(viewport?.height) + '   Y ' + size(viewport?.offsetTop),
        'Лист Y ' + size(bounds.top) + '   Меню Y ' + size(rail.top),
        'Отступ листа ' + getComputedStyle(scroller).paddingTop,
        'Прокрутка ' + size(scrollY) + ' / ' + size(scroller.scrollTop),
        'Повторный расчёт ' + (retried ? 'да' : 'нет')
      ].join('\n');
      dialog.showModal();
    });
    dialog.querySelector('[data-fit]').addEventListener('click', () => {
      dialog.close();
      retried = true;
      refreshFit();
    });
  }
  schedule();
})();
