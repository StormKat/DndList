import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const code = await readFile(new URL('../paladin-preview/navigation.js', import.meta.url), 'utf8');
function setup(hash) {
  const ids = ['sheet', 'spells', 'inventory', 'notes', 'map', 'barovia', 'vallaki'];
  const buttons = ids.map(id => ({
    dataset: { panel: id }, textContent: id,
    setAttribute(key, value) { this[key] = value; }
  }));
  const panels = ids.map(id => ({
    id: 'panel-' + id, classList: { toggle(_, active) { this.active = active; } }
  }));
  const handlers = {};
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, { addEventListener(type, fn) { handlers[id + ':' + type] = fn; }, scrollIntoView() {} });
    return elements.get(id);
  };
  let inventoryOpened = 0, copied;
  const context = vm.createContext({
    location: { hash, protocol: 'https:', hostname: 'dnd5list.netlify.app', href: 'https://dnd5list.netlify.app/?verify=test' + hash },
    document: {
      readyState: 'complete',
      querySelector: () => ({ querySelectorAll: () => buttons, addEventListener(type, fn) { handlers['nav:' + type] = fn; } }),
      querySelectorAll: () => panels,
      getElementById: element
    },
    window: { addEventListener(type, fn) { handlers[type] = fn; } },
    initInventory() { inventoryOpened++; },
    requestAnimationFrame: fn => fn(),
    navigator: { clipboard: { async writeText(value) { copied = value; } } },
    URL
  });
  vm.runInContext(code, context);
  return { context, panels, elements, handlers, inventoryOpened: () => inventoryOpened, copied: () => copied };
}

test('every tab opens from its direct URL and browser history updates it', () => {
  for (const id of ['sheet', 'spells', 'inventory', 'notes', 'map', 'barovia', 'vallaki']) {
    const s = setup('#' + id);
    assert.equal(s.panels.find(p => p.classList.active).id, 'panel-' + id);
    s.context.location.hash = '#notes';
    s.handlers.hashchange();
    assert.equal(s.elements.get('section-current').textContent, 'notes');
    s.context.location.hash = '#inventory';
    s.handlers.popstate();
    assert.equal(s.panels.find(p => p.classList.active).id, 'panel-inventory');
    assert.ok(s.inventoryOpened() > 0);
  }
});

test('story links still open the story; invalid routes open the sheet', () => {
  const story = setup('#character-story');
  assert.equal(story.elements.get('character-story').open, true);
  assert.equal(story.panels.find(p => p.classList.active).id, 'panel-sheet');
  assert.equal(setup('#invalid').panels.find(p => p.classList.active).id, 'panel-sheet');
});

test('navigation does not request a clipboard button', () => {
  const s = setup('#barovia');
  assert.equal(s.elements.has('section-copy-link'), false);
});
