import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiWakingError, createServerFetch } from './server-api';

test('maps a server API timeout to ApiWakingError', async () => {
  const fetcher: typeof fetch = (_input, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true });
  });
  await assert.rejects(createServerFetch(5, fetcher)('http://api.test/content'), ApiWakingError);
});

test('maps network errors and 503 responses to ApiWakingError', async () => {
  await assert.rejects(
    createServerFetch(100, async () => { throw new TypeError('network down'); })('http://api.test/content'),
    ApiWakingError,
  );
  await assert.rejects(
    createServerFetch(100, async () => new Response('{}', { status: 503 }))('http://api.test/content'),
    ApiWakingError,
  );
});

test('does not map a 500 response to ApiWakingError', async () => {
  const response = await createServerFetch(100, async () => new Response('{}', { status: 500 }))(
    'http://api.test/content',
  );
  assert.equal(response.status, 500);
});
