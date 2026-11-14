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

function mockSpotify({ failShuffle = false } = {}) {
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    const path = new URL(url).pathname;
    calls.push({ url: new URL(url), options });
    if (path === '/v1/me/player/devices') {
      return Response.json({ devices: [{ id: 'device-1', is_active: true }] });
    }
    if (path === '/v1/me/player/shuffle' && failShuffle) {
      return Response.json({ error: { message: 'Shuffle unavailable' } }, { status: 403 });
    }
    return new Response(null, { status: 204 });
  };
  return calls;
}

for (const shuffle of [true, false]) {
  test(`playlist playback sets shuffle to ${shuffle}`, async () => {
    const calls = mockSpotify();
    await api.playPlaylistTrackAtPosition('spotify:playlist:p', 'spotify:track:t', 12000, shuffle);

    assert.deepEqual(calls.map(({ url }) => url.pathname), [
      '/v1/me/player/devices',
      '/v1/me/player',
      '/v1/me/player/play',
      '/v1/me/player/shuffle',
      '/v1/me/player/repeat',
    ]);
    assert.deepEqual(JSON.parse(calls[2].options.body), {
      context_uri: 'spotify:playlist:p',
      offset: { uri: 'spotify:track:t' },
      position_ms: 12000,
    });
    assert.equal(calls[3].options.method, 'PUT');
    assert.equal(calls[3].url.searchParams.get('state'), String(shuffle));
    assert.equal(calls[3].url.searchParams.get('device_id'), 'device-1');
    assert.equal(calls[4].url.searchParams.get('state'), 'context');
  });
}

test('shuffle failures are reported', async () => {
  mockSpotify({ failShuffle: true });
  await assert.rejects(
    api.playPlaylistTrackAtPosition('spotify:playlist:p', 'spotify:track:t', 0, true),
    /Shuffle unavailable/,
  );
});

test('resuming playback does not change shuffle', async () => {
  const calls = mockSpotify();
  await api.play();
  assert.equal(calls.some(({ url }) => url.pathname === '/v1/me/player/shuffle'), false);
});
