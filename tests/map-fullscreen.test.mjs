import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../paladin-preview/map-fullscreen.js', import.meta.url), 'utf8');

test('all maps expand, close with Escape and restore scroll and body styles', () => {
  const classes = () => {
    const values = new Set();
    return { add: v => values.add(v), remove: v => values.delete(v), contains: v => values.has(v) };
  };
  const element = () => ({
    children: [], events: {}, attrs: {}, isConnected: true, classList: classes(),
    append(...items) { this.children.push(...items); },
    prepend(item) { this.children.unshift(item); },
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(k, fn) { this.events[k] = fn; },
    focus() { this.focused = true; }
  });
  const panels = ['map', 'barovia', 'vallaki'].map(id => {
    const panel = element(), controls = element();
    panel.id = 'panel-' + id;
    panel.getAttribute = () => id;
    panel.querySelector = selector => selector === '.faerun-controls' ? controls
      : selector === '.map-expand-button' ? controls.children[0]
      : selector === '.map-fullscreen-bar' ? panel.children[0] : null;
    return panel;
  });
  const windowEvents = {}, documentEvents = {};
  const body = { style: { cssText: 'color: red;' } };
  let restored = null;
  vm.runInNewContext(source, {
    document: {
      body, documentElement: { classList: classes() },
      querySelectorAll: () => panels,
      createElement: element,
      addEventListener: (key, fn) => { documentEvents[key] = fn; }
    },
    window: { scrollY: 400, scrollTo: (_, y) => { restored = y; },
      addEventListener: (key, fn) => { windowEvents[key] = fn; } }
  });
  for (const panel of panels) {
    const button = panel.querySelector('.map-expand-button');
    button.events.click();
    assert.ok(panel.classList.contains('map-expanded'));
    assert.equal(button.attrs['aria-expanded'], 'true');
    documentEvents.keydown({ key: 'Escape', preventDefault() {} });
    assert.equal(panel.classList.contains('map-expanded'), false);
    assert.equal(body.style.cssText, 'color: red;');
    assert.equal(restored, 400);
    assert.ok(button.focused);
  }
  panels[0].querySelector('.map-expand-button').events.click();
  windowEvents.hashchange();
  assert.equal(panels[0].classList.contains('map-expanded'), false);
});
