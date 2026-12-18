import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let server;
let api;

before(async () => {
  globalThis.window = { location: { origin: 'http://localhost', pathname: '/' } };
  globalThis.localStorage = {
    getItem: () => JSON.stringify({ accessToken: 'test-token', expiresAt: Date.now() + 3600000 }),
  };
  server = await createServer({
    configFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
  });
  api = await server.ssrLoadModule('/src/spotify/api.ts');
});

after(async () => {
  await server?.close();
});

test('accepts a Spotify profile without the removed product field', async () => {
  globalThis.fetch = async () => Response.json({ id: 'user-id', display_name: 'User' });
  assert.deepEqual(await api.getUserProfile(), { id: 'user-id', displayName: 'User' });
});

test('reports Spotify profile errors instead of accepting an invalid login', async () => {
  globalThis.fetch = async () =>
    Response.json({ error: { message: 'Invalid access token' } }, { status: 401 });
  await assert.rejects(api.getUserProfile(), /Invalid access token/);
});
