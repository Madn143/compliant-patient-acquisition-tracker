import Link from 'next/link';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { CONTENT_TYPES, type ContentType } from '@cpat/shared';
import { PublicContentCard } from '../../../components/public-content-card';
import { getPublishedContent } from '../../../lib/public-content';
import { publicPageMetadata } from '../../../lib/page-metadata';
import { ApiUnavailableError, ApiWakingError } from '../../../lib/server-api';
import { DatabaseWakingState } from '../../../components/database-waking-state';

const pageSize = 6;

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  try {
    await getPublishedContent();
    return publicPageMetadata('Health education library', 'Search fictional general health education articles, webinars, and posts.', '/content');
  } catch (error) {
    if (error instanceof ApiWakingError || error instanceof ApiUnavailableError) {
      return { robots: { index: false, follow: false } };
    }
    throw error;
  }
}

type SearchParams = {
  q?: string | string[];
  category?: string | string[];
  type?: string | string[];
  page?: string | string[];
};

function firstValue(value?: string | string[]) {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

function filterUrl(filters: { q: string; category: string; type: string }, page?: number) {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.category) params.set('category', filters.category);
  if (filters.type) params.set('type', filters.type);
  if (page && page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `/content?${query}` : '/content';
}

export default async function PublicContentPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();
  const params = await searchParams;
  let content;
  try {
    content = await getPublishedContent();
  } catch (error) {
    if (error instanceof ApiWakingError) return <DatabaseWakingState />;
    if (error instanceof ApiUnavailableError) return <DatabaseWakingState apiUnavailable />;
    throw error;
  }
  const query = firstValue(params.q).trim().slice(0, 100);
  const category = firstValue(params.category);
  const requestedType = firstValue(params.type);
  const type = CONTENT_TYPES.includes(requestedType as ContentType) ? requestedType : '';
  const requestedPage = Number.parseInt(firstValue(params.page), 10);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const filters = { q: query, category, type };
  const categories = [...new Set(content.map((item) => item.category))].sort((a, b) =>
    a.localeCompare(b),
  );
  const search = query.toLocaleLowerCase();
  const filtered = content.filter((item) => {
    const matchesText =
      !search ||
      [item.title, item.summary, item.category, item.tags]
        .join(' ')
        .toLocaleLowerCase()
        .includes(search);
    return (
      matchesText &&
      (!category || item.category === category) &&
      (!type || item.type === type)
    );
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div>
      <header className="max-w-3xl">
        <p className="text-sm font-bold uppercase tracking-wider text-primary">Education library</p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">Explore the topics</h1>
        <p className="mt-4 leading-7 text-muted-foreground">
          Search fictional, general health education. This library is for learning only and is not
          medical advice.
        </p>
      </header>

      <form
        action="/content"
        className="mt-8 grid max-w-none gap-4 rounded-2xl border bg-card p-5 shadow-card sm:grid-cols-2 lg:grid-cols-[minmax(12rem,2fr)_minmax(10rem,1fr)_minmax(9rem,1fr)_auto] lg:items-end"
        method="get"
      >
        <label htmlFor="content-search">
          Search content
          <input
            autoComplete="off"
            className="min-w-0"
            id="content-search"
            maxLength={100}
            name="q"
            placeholder="Try sleep or blood pressure"
            type="search"
            defaultValue={query}
          />
        </label>
        <label htmlFor="content-category">
          Category
          <select defaultValue={category} id="content-category" name="category">
            <option value="">All categories</option>
            {categories.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor="content-type">
          Content type
          <select defaultValue={type} id="content-type" name="type">
            <option value="">All types</option>
            {CONTENT_TYPES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <button
          className="min-h-11 rounded-md bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90"
          type="submit"
        >
          Apply filters
        </button>
      </form>

      <section aria-label="Filter by category" className="mt-6">
        <h2 className="text-sm font-semibold">Categories</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          <li>
            <Link
              aria-current={category ? undefined : 'page'}
              className={`inline-flex min-h-9 items-center rounded-full border px-4 text-sm no-underline ${
                category ? 'bg-card text-foreground' : 'border-primary bg-accent text-primary'
              }`}
              href={filterUrl({ ...filters, category: '' })}
            >
              All
            </Link>
          </li>
          {categories.map((option) => (
            <li key={option}>
              <Link
                aria-current={category === option ? 'page' : undefined}
                className={`inline-flex min-h-9 items-center rounded-full border px-4 text-sm no-underline ${
                  category === option
                    ? 'border-primary bg-accent text-primary'
                    : 'bg-card text-foreground'
                }`}
                href={filterUrl({ ...filters, category: option })}
              >
                {option}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Filter by content type" className="mt-6">
        <h2 className="text-sm font-semibold">Content type</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {['', ...CONTENT_TYPES].map((option) => (
            <li key={option || 'all'}>
              <Link
                aria-current={type === option ? 'page' : undefined}
                className={`inline-flex min-h-9 items-center rounded-full border px-4 text-sm no-underline ${
                  type === option
                    ? 'border-primary bg-accent text-primary'
                    : 'bg-card text-foreground'
                }`}
                href={filterUrl({ ...filters, type: option })}
              >
                {option || 'All types'}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-bold">
          {filtered.length} {filtered.length === 1 ? 'result' : 'results'}
        </h2>
        {query || category || type ? (
          <Link className="text-sm font-semibold underline underline-offset-4" href="/content">
            Clear all filters
          </Link>
        ) : null}
      </div>

      {visible.length > 0 ? (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => <PublicContentCard content={item} key={item.id} />)}
        </div>
      ) : (
        <p className="mt-5 rounded-xl border bg-card p-6 text-muted-foreground">
          No published items match these filters. Try another search or clear the filters.
        </p>
      )}

      {pageCount > 1 ? (
        <nav aria-label="Content pages" className="mt-8 flex items-center justify-center gap-4">
          {currentPage > 1 ? (
            <Link
              className="rounded-md border bg-card px-4 py-2 font-semibold no-underline"
              href={filterUrl(filters, currentPage - 1)}
              rel="prev"
            >
              Previous
            </Link>
          ) : (
            <span className="rounded-md border px-4 py-2 text-muted-foreground" aria-disabled="true">
              Previous
            </span>
          )}
          <span aria-current="page" className="text-sm text-muted-foreground">
            Page {currentPage} of {pageCount}
          </span>
          {currentPage < pageCount ? (
            <Link
              className="rounded-md border bg-card px-4 py-2 font-semibold no-underline"
              href={filterUrl(filters, currentPage + 1)}
              rel="next"
            >
              Next
            </Link>
          ) : (
            <span className="rounded-md border px-4 py-2 text-muted-foreground" aria-disabled="true">
              Next
            </span>
          )}
        </nav>
      ) : null}
    </div>
  );
}
