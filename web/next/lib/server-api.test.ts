import assert from 'node:assert/strict';
import test from 'node:test';
import { getApiBaseUrl } from './api-base-url';
import { ApiUnavailableError, ApiWakingError, createServerFetch } from './server-api';

test('requires an internal API URL in production', () => {
  assert.throws(() => getApiBaseUrl('', 'production'), /API_URL must be set/);
  assert.equal(getApiBaseUrl('http://custom-api', 'production'), 'http://custom-api');
});

test('uses localhost as the development API default', () => {
  assert.equal(getApiBaseUrl('', 'development'), 'http://localhost:4000');
});

test('maps a server API timeout to ApiUnavailableError', async () => {
  const fetcher: typeof fetch = (_input, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true });
  });
  await assert.rejects(createServerFetch(5, fetcher)('http://api.test/content'), ApiUnavailableError);
});

test('distinguishes network errors, server failures, and database waking responses', async () => {
  await assert.rejects(
    createServerFetch(100, async () => { throw new TypeError('network down'); })('http://api.test/content'),
    ApiUnavailableError,
  );
  await assert.rejects(
    createServerFetch(100, async () => new Response('{}', { status: 503 }))('http://api.test/content'),
    ApiWakingError,
  );
  await assert.rejects(
    createServerFetch(100, async () => new Response('{}', { status: 500 }))('http://api.test/content'),
    ApiUnavailableError,
  );
});

test('passes client errors through to the API client', async () => {
  const response = await createServerFetch(100, async () => new Response('{}', { status: 404 }))(
    'http://api.test/content',
  );
  assert.equal(response.status, 404);
});
