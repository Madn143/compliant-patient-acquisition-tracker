import { spawn } from 'node:child_process';

const API_KEYS = new Set([
  'NODE_ENV',
  'TRUST_PROXY',
  'CORS_ORIGIN',
  'PUBLIC_WRITE_MAX_BYTES',
  'JSON_BODY_LIMIT',
  'JWT_SECRET',
  'ADMIN_USERNAME',
  'ADMIN_PASSWORD',
]);

const WEB_KEYS = ['NODE_ENV', 'SITE_URL', 'WEB_API_TIMEOUT_MS'];

export function buildChildEnv(role, source = process.env) {
  if (role === 'api') {
    const childEnv = {};
    for (const [key, value] of Object.entries(source)) {
      if (
        value !== undefined &&
        (key.startsWith('DB_') ||
          key.startsWith('RATE_LIMIT_') ||
          API_KEYS.has(key))
      ) {
        childEnv[key] = value;
      }
    }
    return { ...childEnv, PORT: '4000', HOST: '127.0.0.1' };
  }

  if (role === 'web') {
    const childEnv = {};
    for (const key of WEB_KEYS) {
      if (source[key] !== undefined) childEnv[key] = source[key];
    }
    return {
      ...childEnv,
      NODE_ENV: source.NODE_ENV ?? 'production',
      PORT: source.WEB_PORT ?? '3000',
      HOSTNAME: '0.0.0.0',
      API_URL: 'http://127.0.0.1:4000',
      SITE_URL: source.SITE_URL ?? 'http://localhost:3000',
      WEB_API_TIMEOUT_MS: source.WEB_API_TIMEOUT_MS ?? '15000',
    };
  }

  throw new Error(`Unknown child role: ${role}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const children = [];
let stopping = false;
let finalExitCode = 0;

function exitWhenChildrenStop() {
  if (children.every((child) => child.exitCode !== null || child.signalCode !== null)) {
    process.exit(finalExitCode);
  }
}

function stopAll(exitCode, signal = 'SIGTERM') {
  if (stopping) return;
  stopping = true;
  finalExitCode = exitCode;
  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) child.kill(signal);
  }
  const forceTimer = setTimeout(() => {
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }
    process.exit(finalExitCode);
  }, 5000);
  forceTimer.unref();
  exitWhenChildrenStop();
}

function startChild(name, script, env, cwd) {
  const child = spawn(process.execPath, [script], { cwd, env, stdio: 'inherit' });
  children.push(child);
  child.on('error', () => {
    console.error(`${name} process failed to start.`);
    stopAll(1);
  });
  child.on('exit', (code) => {
    if (!stopping) {
      console.error(`${name} process exited unexpectedly.`);
      stopAll(code && code !== 0 ? code : 1);
    } else {
      exitWhenChildrenStop();
    }
  });
  return child;
}

async function waitForApiHealth(apiChild) {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline && !stopping && apiChild.exitCode === null) {
    try {
      const response = await fetch('http://127.0.0.1:4000/health', {
        signal: AbortSignal.timeout(750),
      });
      if (response.ok) return true;
    } catch {
      // Retry quietly; the API may still be starting.
    }
    await sleep(250);
  }
  return false;
}

async function run() {
  process.on('SIGTERM', () => stopAll(0, 'SIGTERM'));
  process.on('SIGINT', () => stopAll(0, 'SIGINT'));

  const api = startChild(
    'API',
    '/app/apps/api/dist/index.js',
    buildChildEnv('api'),
    '/app/apps/api',
  );

  if (await waitForApiHealth(api)) console.log('API health check passed.');
  else if (!stopping) console.warn('API health check timed out; starting web anyway.');
  if (stopping) return;

  startChild('Web', '/opt/web/apps/web/server.js', buildChildEnv('web'), '/opt/web');
}

if (process.argv[1] && process.argv[1].endsWith('/supervisor.mjs')) void run();
