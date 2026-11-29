import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../paladin-preview/tools.js', import.meta.url), 'utf8');

function editorContext({ cloud = {}, draft, pagesDraft, offline = false } = {}) {
  const elements = new Map();
  const values = new Map();
  const writes = [];
  if (draft !== undefined) values.set('alden_notes_draft', draft);
  if (pagesDraft) values.set('alden_notes_pages_draft_v1', JSON.stringify(pagesDraft));
  function element() {
    return {
      value: '', innerHTML: '', disabled: false,
      addEventListener() {}, focus() {},
      replaceChildren(...children) { this.children = children; }
    };
  }
  const context = vm.createContext({
    document: {
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
      },
      createElement: element,
      addEventListener() {}
    },
    window: { addEventListener() {} },
    localStorage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key)
    },
    sessionStorage: { setItem() {} },
    localPreview: false,
    EDIT_TOKEN_KEY: 'token',
    characterApi: path => path,
    clearTimeout() {},
    setTimeout() {},
    Intl,
    fetch: async (_, options) => {
      if (offline) throw new Error('offline');
      if (options.method === 'POST') {
        writes.push(JSON.parse(options.body));
        return { ok: true, json: async () => ({ updatedAt: '2026-11-29T00:00:00Z' }) };
      }
      return { ok: true, json: async () => cloud };
    }
  });
  vm.runInContext(source.slice(source.indexOf('const NOTES_DRAFT_KEY')), context);
  vm.runInContext('sanitizeNotesHtml = value => String(value || "");', context);
  elements.get('notes-password').value = 'test';
  return { context, values, elements, writes, run: code => vm.runInContext(code, context) };
}

test('legacy cloud note becomes first page without writing on load', async () => {
  const c = editorContext({ cloud: { notes: '<p>Existing adventure</p>' } });
  await c.run('loadNotes()');
  assert.equal(c.elements.get('notes-editor').innerHTML, '<p>Existing adventure</p>');
  assert.equal(c.writes.length, 0);
  c.run('captureNotePage(); notePages.push(""); switchNotePage(1);');
  c.elements.get('notes-editor').innerHTML = '<p>Second session</p>';
  c.run('markNotesChanged(); switchNotePage(0)');
  assert.equal(c.elements.get('notes-editor').innerHTML, '<p>Existing adventure</p>');
  await c.run('saveNotes()');
  assert.deepEqual(c.writes, [{ pages: ['<p>Existing adventure</p>', '<p>Second session</p>'] }]);
});

test('different local draft is kept alongside cloud pages', async () => {
  const c = editorContext({
    cloud: { notes: 'Original', pages: { pages: ['Original', 'Cloud page'] } },
    pagesDraft: ['Original', 'Local page'],
    draft: 'Legacy backup'
  });
  await c.run('loadNotes()');
  assert.deepEqual(JSON.parse(c.run('JSON.stringify(notePages)')), ['Original', 'Cloud page', 'Local page']);
  await c.run('saveNotes()');
  assert.equal(c.values.get('alden_notes_draft'), 'Legacy backup');
});

test('failed cloud read never allows a cloud write', async () => {
  const c = editorContext({ offline: true, draft: 'Keep me' });
  await c.run('loadNotes()');
  await c.run('saveNotes()');
  assert.equal(c.writes.length, 0);
  assert.equal(c.values.get('alden_notes_draft'), 'Keep me');
  assert.deepEqual(JSON.parse(c.values.get('alden_notes_pages_draft_v1')), ['Keep me']);
});

test('backend writes pages only to the separate key, not the original note', async () => {
  const writes = [];
  globalThis.__notesTestStore = {
    setJSON: async (...args) => writes.push(args)
  };
  globalThis.Netlify = { env: { get: () => 'test' } };
  const server = (await readFile(new URL('../netlify/functions/save-notes.mjs', import.meta.url), 'utf8'))
    .replace('import { getStore } from "@netlify/blobs";', 'const getStore = () => globalThis.__notesTestStore;');
  const { default: save } = await import('data:text/javascript;base64,' + Buffer.from(server).toString('base64'));
  const response = await save(new Request('https://example.com/save?character=alden-vale', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-upload-token': 'test' },
    body: JSON.stringify({ pages: ['Original', 'New page'] })
  }));
  assert.equal(response.status, 200);
  assert.equal(writes.length, 1);
  assert.equal(writes[0][0], 'alden-vale-pages-v1');
  assert.deepEqual(writes[0][1].pages, ['Original', 'New page']);
  delete globalThis.__notesTestStore;
  delete globalThis.Netlify;
});
