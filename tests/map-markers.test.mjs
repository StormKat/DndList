import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = (await readFile(new URL('../netlify/functions/map-markers.mjs', import.meta.url), 'utf8'))
  .replace('import { getStore } from "@netlify/blobs";', 'const getStore = () => globalThis.__mapStore;');
const { default: handler } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const marker = (id, name = id) => ({ id, name, x: 0.4, y: 0.6 });
const request = (ops, token = 'test') => new Request('https://example.com/map?character=alden-vale', {
  method: 'POST',
  headers: { 'x-upload-token': token, 'content-type': 'application/json' },
  body: JSON.stringify({ ops })
});

test('map markers validate, merge, retry and delete without touching notes', async () => {
  globalThis.Netlify = { env: { get: () => 'test' } };
  let data = { markers: [marker('one')] }, writes = 0, collision = false;
  globalThis.__mapStore = {
    get: async key => { assert.equal(key, 'alden-vale-barovia'); return data; },
    getWithMetadata: async () => ({ data, etag: 'current' }),
    setJSON: async (key, next, options) => {
      assert.equal(key, 'alden-vale-barovia');
      assert.equal(options.onlyIfMatch, 'current');
      writes++;
      if (collision) {
        data = { markers: [...data.markers, marker('other-device')] };
        collision = false;
        return { modified: false };
      }
      data = next;
      return { modified: true };
    }
  };
  try {
    assert.equal((await handler(request([{ type: 'put', ...marker('two') }], 'bad'))).status, 401);
    assert.equal((await handler(request([{ type: 'put', ...marker('two'), x: 2 }]))).status, 400);
    assert.equal(writes, 0);
    collision = true;
    const response = await handler(request([{ type: 'put', ...marker('two', '<script>alert(1)</script>') }]));
    assert.equal(response.status, 200);
    assert.deepEqual(data.markers.map(m => m.id), ['one', 'other-device', 'two']);
    assert.equal(writes, 2);
    assert.equal((await handler(request([{ type: 'delete', id: 'one' }]))).status, 200);
    assert.deepEqual(data.markers.map(m => m.id), ['other-device', 'two']);
    const get = await handler(new Request('https://example.com/map?character=alden-vale'));
    assert.deepEqual((await get.json()).markers, data.markers);
  } finally {
    delete globalThis.__mapStore;
    delete globalThis.Netlify;
  }
});

test('first save uses conditional creation', async () => {
  globalThis.Netlify = { env: { get: () => 'test' } };
  globalThis.__mapStore = {
    getWithMetadata: async () => null,
    setJSON: async (_, data, options) => {
      assert.deepEqual(options, { onlyIfNew: true });
      assert.equal(data.markers.length, 1);
      return { modified: true };
    }
  };
  try {
    assert.equal((await handler(request([{ type: 'put', ...marker('new') }]))).status, 200);
  } finally {
    delete globalThis.__mapStore;
    delete globalThis.Netlify;
  }
});
