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
        if (!response.ok) {
          console.warn('Web API request returned an error', {
            path: pathname,
            status: response.status,
          });
        }
        // The published-slugs route is required by the public content pages. A 404 here means
        // the configured endpoint isn't serving the expected API, rather than an empty result.
        if (response.status === 404 && pathname.endsWith('/content/slugs')) {
          throw new ApiUnavailableError();
        }
        if (response.status === 503) throw new ApiWakingError();
        if (response.status >= 500) throw new ApiUnavailableError();
        return response;
      })
      .catch((error: unknown) => {
        if (error instanceof ApiWakingError || error instanceof ApiUnavailableError) throw error;
        const cause = error instanceof Error && 'cause' in error ? error.cause : undefined;
        const causeRecord = typeof cause === 'object' && cause !== null
          ? cause as { code?: unknown; name?: unknown }
          : undefined;
        console.error('Web API request failed before receiving a response', {
          path: pathname,
          errorName: error instanceof Error ? error.name : 'UnknownError',
          causeName: typeof causeRecord?.name === 'string' ? causeRecord.name : undefined,
          causeCode: typeof causeRecord?.code === 'string' ? causeRecord.code : undefined,
        });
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
