import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../paladin-preview/pwa-viewport.js', import.meta.url), 'utf8');

function simulate(standalone = true) {
  const events = {}, timers = new Map(), styles = {};
  const listen = (name, handler) => { events[name] = handler; };
  const viewport = { height: 960, scale: 1, offsetTop: 0, addEventListener: listen };
  const window = {
    innerWidth: 626, innerHeight: 960, matchMedia: () => ({ matches: standalone }), visualViewport: viewport,
    addEventListener: listen, scrollY: 0,
    scrollTo(x, y) { this.scrollY = y; viewport.offsetTop = 0; }
  };
  const meta = { content: 'viewport-fit=cover' };
  const writes = [];
  const sheet = { scrollTop: 140, scrollLeft: 0, scrollTo(x, y) { this.scrollTop = y; } };
  const document = {
    createElement: () => ({ style: {}, offsetHeight: 0 }),
    body: { append() {} },
    querySelector: () => ({ get content() { return meta.content; },
      set content(value) { writes.push(value); meta.content = value; } }),
    getElementById: id => id === 'sheet-scroll' ? sheet : null,
    documentElement: { clientHeight: 0, style: { removeProperty(key) { delete styles[key]; }, setProperty(key, value) { styles[key] = value; } } },
    addEventListener: listen
  };
  vm.runInNewContext(source, {
    window, document, requestAnimationFrame: fn => fn(), cancelAnimationFrame() {},
    setTimeout(fn, delay) { timers.set(delay, fn); return delay; },
    clearTimeout(id) { timers.delete(id); }
  });
  return { window, document, viewport, timers, events, styles, writes, sheet };
}

test('standalone remeasures after late rotation geometry and clears root displacement', () => {
  const { window, events, viewport, timers, styles } = simulate();
  events.orientationchange();
  timers.get(300)();
  viewport.height = 675;
  window.scrollY = -82;
  viewport.offsetTop = 82;
  timers.get(850)();
  assert.equal(styles['--app-height'], '675px');
  assert.equal(window.scrollY, 0);
  assert.equal(viewport.offsetTop, 0);
});

test('keyboard and pinch zoom can pan independently until normal view resumes', () => {
  const { document, events, viewport, styles } = simulate();
  viewport.height = 420;
  viewport.offsetTop = 100;
  document.activeElement = { matches: () => true };
  events.resize();
  document.activeElement = null;
  viewport.scale = 2;
  events.resize();
  assert.equal(viewport.offsetTop, 100);
  assert.equal(styles['--app-height'], '960px');
  viewport.scale = 1;
  viewport.height = 675;
  events.focusout();
  assert.equal(styles['--app-height'], '675px');
  assert.equal(viewport.offsetTop, 0);
});

test('browser tabs keep native viewport handling', () => {
  assert.deepEqual(simulate(false).events, {});
});

test('landscape status strip triggers one fit refresh without losing the sheet position', () => {
  const { window, viewport, timers, events, styles, writes, sheet } = simulate();
  window.innerWidth = 960;
  window.innerHeight = 675;
  viewport.height = 593;
  events.orientationchange();
  timers.get(850)();
  timers.get(850)();
  assert.deepEqual(writes, ['viewport-fit=auto', 'viewport-fit=cover']);
  assert.equal(sheet.scrollTop, 140);
  assert.equal(styles['--status-gap'], '82px');
  viewport.height = 675;
  events.resize();
  timers.get(850)();
  assert.equal(styles['--status-gap'], undefined);
  assert.equal(styles['--app-height'], '675px');
});
