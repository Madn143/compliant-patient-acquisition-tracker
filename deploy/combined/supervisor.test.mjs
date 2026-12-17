import assert from 'node:assert/strict';
import test from 'node:test';
import { buildChildEnv } from './supervisor.mjs';

const source = {
  NODE_ENV: 'production',
  WEB_PORT: '3100',
  PORT: '9999',
  HOST: '0.0.0.0',
  HOSTNAME: 'untrusted.example',
  API_URL: 'https://api.example.invalid',
  SITE_URL: 'https://demo.example.com',
  WEB_API_TIMEOUT_MS: '25000',
  DB_SERVER: 'sql.example.invalid',
  DB_PASSWORD: 'synthetic-test-password',
  JWT_SECRET: 'synthetic-test-signing-key',
  ADMIN_USERNAME: 'demo-admin',
  ADMIN_PASSWORD: 'synthetic-test-admin-password',
  TRUST_PROXY: '1',
  CORS_ORIGIN: 'https://demo.example.com',
  RATE_LIMIT_GLOBAL_PER_MIN: '100',
  PUBLIC_WRITE_MAX_BYTES: '4096',
  JSON_BODY_LIMIT: '32kb',
  UNRELATED_VALUE: 'must-not-be-forwarded',
};

test('API receives only its allowed configuration and loopback bind settings', () => {
  const env = buildChildEnv('api', source);
  assert.equal(env.HOST, '127.0.0.1');
  assert.equal(env.PORT, '4000');
  assert.equal(env.DB_SERVER, source.DB_SERVER);
  assert.equal(env.DB_PASSWORD, source.DB_PASSWORD);
  assert.equal(env.JWT_SECRET, source.JWT_SECRET);
  assert.equal(env.ADMIN_USERNAME, source.ADMIN_USERNAME);
  assert.equal(env.ADMIN_PASSWORD, source.ADMIN_PASSWORD);
  assert.equal(env.API_URL, undefined);
  assert.equal(env.UNRELATED_VALUE, undefined);
});

test('web receives loopback API URL and no database or authentication secrets', () => {
  const env = buildChildEnv('web', source);
  assert.equal(env.PORT, '3100');
  assert.equal(env.HOSTNAME, '0.0.0.0');
  assert.equal(env.API_URL, 'http://127.0.0.1:4000');
  assert.equal(env.SITE_URL, source.SITE_URL);
  assert.equal(env.WEB_API_TIMEOUT_MS, source.WEB_API_TIMEOUT_MS);
  assert.equal(env.DB_SERVER, undefined);
  assert.equal(env.DB_PASSWORD, undefined);
  assert.equal(env.JWT_SECRET, undefined);
  assert.equal(env.ADMIN_USERNAME, undefined);
  assert.equal(env.ADMIN_PASSWORD, undefined);
  assert.equal(env.UNRELATED_VALUE, undefined);
});
