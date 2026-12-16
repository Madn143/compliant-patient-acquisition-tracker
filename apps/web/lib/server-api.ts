import { createClient } from '@cpat/api-client';
import { getApiBaseUrl } from './api-base-url';

const publicContentTag = 'published-content';

const timeoutSetting = process.env.WEB_API_TIMEOUT_MS ?? '15000';
if (!/^\d+$/.test(timeoutSetting) || !Number.isSafeInteger(Number(timeoutSetting)) || Number(timeoutSetting) <= 0) {
  throw new Error('WEB_API_TIMEOUT_MS must be a positive integer.');
}
const timeoutMs = Number(timeoutSetting);

export class ApiWakingError extends Error {
  constructor() {
    super('The demo database is waking up.');
    this.name = 'ApiWakingError';
  }
}

export class ApiUnavailableError extends Error {
  constructor() {
    super('The demo API is unavailable.');
    this.name = 'ApiUnavailableError';
  }
}

export function createServerFetch(
  timeoutMs = Number(timeoutSetting),
  fetcher: typeof fetch = fetch,
): typeof fetch {
  return (input, init) => {
  const baseUrl = getApiBaseUrl();
  const requestUrl =
    typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const { pathname } = new URL(requestUrl, baseUrl);

  const cacheInit = (cache: RequestCache, next?: RequestInit['next']) => ({
    ...init,
    signal: AbortSignal.timeout(timeoutMs),
    cache,
    ...(next ? { next } : {}),
  });
  const cached = (cache: RequestCache, next?: RequestInit['next']): Promise<Response> =>
    fetcher(input, cacheInit(cache, next))
      .then((response) => {
        if (response.status === 503) throw new ApiWakingError();
        if (response.status >= 500) throw new ApiUnavailableError();
        return response;
      })
      .catch((error: unknown) => {
        if (error instanceof ApiWakingError || error instanceof ApiUnavailableError) throw error;
        throw new ApiUnavailableError();
      });

  if ((init?.method ?? 'GET').toUpperCase() !== 'GET') return cached('no-store');

  if (pathname.endsWith('/content/slugs')) {
    return cached('no-store');
  }

  const slugMatch = pathname.match(/\/content\/slug\/([^/]+)$/);
  if (slugMatch?.[1]) {
    const slug = decodeURIComponent(slugMatch[1]);
    return cached('force-cache', {
      revalidate: 300,
      tags: [publicContentTag, `published-content:${slug}`],
    });
  }

  return cached('no-store');
  };
}

const nextFetch = createServerFetch(timeoutMs);

export function createServerApiClient(accessToken?: string) {
  const authenticatedFetch: typeof fetch = (input, init) => {
    const headers = new Headers(init?.headers);
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
    return nextFetch(input, { ...init, headers });
  };
  return createClient(getApiBaseUrl(), authenticatedFetch);
}
