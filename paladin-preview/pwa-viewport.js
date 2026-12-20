(() => {
  if (!window.matchMedia('(display-mode: standalone)').matches) return;

  const viewport = window.visualViewport;
  const root = document.documentElement;
  let frame, settled, late;

  function align() {
    // Don't fight keyboard panning or pinch zoom. The sheet owns its own scroll.
    if (viewport && Math.abs(viewport.scale - 1) > 0.01) return;
    if (document.activeElement?.matches('input, textarea, [contenteditable="true"]')) return;

    const height = Math.round(viewport?.height || window.innerHeight);
    if (!height) return;
    root.style.setProperty('--app-height', height + 'px');
    if (window.scrollY || window.scrollX || viewport?.offsetTop || viewport?.offsetLeft) {
      window.scrollTo(0, 0);
    }
  }

  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(align);
    // iOS can report pre-rotation geometry until the system animation finishes.
    clearTimeout(settled);
    clearTimeout(late);
    settled = setTimeout(align, 300);
    late = setTimeout(align, 850);
  }

  window.addEventListener('orientationchange', schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  viewport?.addEventListener('resize', schedule);
  document.addEventListener('focusout', schedule);
  schedule();
})();
