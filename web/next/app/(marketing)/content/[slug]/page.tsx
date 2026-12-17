import type { Metadata } from 'next';
import { connection } from 'next/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArticleBody, ArticleTableOfContents } from '../../../../components/article-body';
import { JsonLd } from '../../../../components/json-ld';
import { LeadForm } from '../../../../components/lead-form';
import { PublicContentCard } from '../../../../components/public-content-card';
import { VisitLogger } from '../../../../components/visit-logger';
import { Badge } from '../../../../components/ui';
import type { Content } from '@cpat/shared';
import { DatabaseWakingState } from '../../../../components/database-waking-state';
import { ApiUnavailableError, ApiWakingError } from '../../../../lib/server-api';
import {
  absoluteUrl,
  getPublishedContent,
  getPublishedContentBySlug,
  SITE_NAME,
} from '../../../../lib/public-content';

export const dynamicParams = true;

type PageProps = { params: Promise<{ slug: string }> };

async function getPageContent(slug: string) {
  const content = await getPublishedContentBySlug(slug);
  if (!content) notFound();
  return content;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  let content;
  try {
    content = await getPublishedContentBySlug(slug);
  } catch (error) {
    if (error instanceof ApiWakingError || error instanceof ApiUnavailableError) {
      return { robots: { index: false, follow: false } };
    }
    throw error;
  }
  if (!content) notFound();

  const url = absoluteUrl(`/content/${content.slug}`);
  const description = content.summary;
  return {
    title: content.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      siteName: SITE_NAME,
      title: content.title,
      description,
      url,
      publishedTime: content.publish_date ?? undefined,
      modifiedTime: content.last_reviewed ?? undefined,
      section: content.category,
    },
    twitter: {
      card: 'summary_large_image',
      title: content.title,
      description,
    },
  };
}

export default async function PublicContentDetail({ params }: PageProps) {
  await connection();
  const { slug } = await params;
  let content: Content;
  let related: Content[];
  try {
    content = await getPageContent(slug);
    related = (await getPublishedContent())
    .filter((item) => item.id !== content.id && item.category === content.category)
    .slice(0, 3);
  } catch (error) {
    if (error instanceof ApiWakingError) return <DatabaseWakingState />;
    if (error instanceof ApiUnavailableError) return <DatabaseWakingState apiUnavailable />;
    throw error;
  }
  const articleUrl = absoluteUrl(`/content/${content.slug}`);
  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'MedicalWebPage',
      name: content.title,
      description: content.summary,
      url: articleUrl,
      about: { '@type': 'Thing', name: content.category },
      lastReviewed: content.last_reviewed ?? undefined,
      reviewedBy: { '@type': 'Person', name: content.reviewed_by },
      audience: { '@type': 'Audience', audienceType: 'General public' },
      publisher: { '@type': 'Organization', name: SITE_NAME, url: absoluteUrl('/') },
      datePublished: content.publish_date ?? undefined,
      inLanguage: 'en',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
        { '@type': 'ListItem', position: 2, name: 'Education', item: absoluteUrl('/content') },
        { '@type': 'ListItem', position: 3, name: content.title, item: articleUrl },
      ],
    },
  ];

  return (
    <article className="mx-auto max-w-5xl">
      <VisitLogger contentId={content.id} />
      <JsonLd data={structuredData} />
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted-foreground">
        <ol className="flex flex-wrap gap-2">
          <li><Link href="/">Home</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link href="/content">Education</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{content.title}</li>
        </ol>
      </nav>
      <header className="rounded-3xl border bg-card p-6 shadow-card sm:p-10">
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">{content.category}</Badge>
          <Badge variant="outline">{content.type}</Badge>
        </div>
        <h1 className="mt-5 max-w-4xl font-display text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
          {content.title}
        </h1>
        <p className="mt-4 max-w-3xl text-lg leading-8 text-muted-foreground">{content.summary}</p>
        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm text-muted-foreground">
          <div>
            <dt className="inline font-semibold text-foreground">Reading time: </dt>
            <dd className="inline">{content.reading_minutes} minutes</dd>
          </div>
          <div>
            <dt className="inline font-semibold text-foreground">Last reviewed: </dt>
            <dd className="inline">{content.last_reviewed ?? 'Not listed'}</dd>
          </div>
        </dl>
        <p className="mt-4 text-sm text-muted-foreground">
          Reviewed by <span className="font-semibold text-foreground">{content.reviewed_by}</span>
        </p>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0">
          <ArticleBody markdown={content.body} />
          <aside className="mt-10 rounded-xl border border-warning/40 bg-warning/10 p-5">
            <h2 className="font-semibold">Important disclaimer</h2>
            <p className="mt-2 leading-7">
              Demo content for a software prototype. This is not medical advice.
            </p>
          </aside>
        </div>
        <aside className="order-first lg:order-last">
          <ArticleTableOfContents markdown={content.body} />
        </aside>
      </div>

      <section aria-labelledby="lead-heading" className="mt-12 rounded-2xl border bg-secondary/50 p-6 sm:p-8">
        <h2 className="font-display text-2xl font-bold" id="lead-heading">
          Try the consent demo
        </h2>
        <p className="mt-2 max-w-2xl leading-7 text-muted-foreground">
          This optional form demonstrates consent-aware lead capture. It does not book an
          appointment or contact anyone.
        </p>
        <LeadForm contentId={content.id} />
      </section>

      {related.length > 0 ? (
        <section aria-labelledby="related-heading" className="mt-14">
          <h2 className="font-display text-2xl font-bold" id="related-heading">
            Related education
          </h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => <PublicContentCard content={item} key={item.id} />)}
          </div>
        </section>
      ) : null}
    </article>
  );
}
