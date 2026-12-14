import { createClient } from '@cpat/api-client';

const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const publicContentTag = 'published-content';
const publicSlugListTag = 'published-content-slugs';

const nextFetch: typeof fetch = (input, init) => {
  const requestUrl =
    typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const { pathname } = new URL(requestUrl, apiBaseUrl);

  if ((init?.method ?? 'GET').toUpperCase() !== 'GET') {
    return fetch(input, { ...init, cache: 'no-store' });
  }

  if (pathname.endsWith('/content/slugs')) {
    return fetch(input, {
      ...init,
      cache: 'force-cache',
      next: { revalidate: 300, tags: [publicContentTag, publicSlugListTag] },
    });
  }

  const slugMatch = pathname.match(/\/content\/slug\/([^/]+)$/);
  if (slugMatch?.[1]) {
    const slug = decodeURIComponent(slugMatch[1]);
    return fetch(input, {
      ...init,
      cache: 'force-cache',
      next: { revalidate: 300, tags: [publicContentTag, `published-content:${slug}`] },
    });
  }

  return fetch(input, { ...init, cache: 'no-store' });
};

export function createServerApiClient() {
  return createClient(apiBaseUrl, nextFetch);
}
