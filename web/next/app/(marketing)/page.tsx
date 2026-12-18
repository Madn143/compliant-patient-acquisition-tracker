import Link from 'next/link';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import {
  ArrowRight,
  BookOpenCheck,
  ClipboardCheck,
  HeartHandshake,
  ShieldCheck,
} from 'lucide-react';
import { JsonLd } from '../../components/json-ld';
import { PublicContentCard } from '../../components/public-content-card';
import { DemoLoginButton } from '../../components/demo-login-button';
import { getPublicContentForDisplay, absoluteUrl, SITE_NAME } from '../../lib/public-content';
import { publicPageMetadata } from '../../lib/page-metadata';
import { OfflineDemoNotice } from '../../components/offline-demo-notice';

const description =
  'Browse fictional, general health education and see how a prototype demonstrates consent-aware content journeys.';

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return publicPageMetadata('Home', description, '/');
}

const categoryDescriptions = [
  ['General Health', 'Everyday health topics explained in plain language.'],
  ['Diabetes', 'General education about habits and self-management.'],
  ['Heart Health', 'Learn about common heart-health concepts.'],
  ['Mental Wellness', 'Explore everyday wellbeing and stress topics.'],
  ['Child Health', 'General information for caregivers.'],
  ['Skin Care', 'Learn about sun protection and everyday skin checks.'],
  ['Sleep', 'Simple education about sleep routines.'],
] as const;

export default async function Home() {
  await connection();
  const { content, isOfflinePreview } = await getPublicContentForDisplay();
  const featured = content.filter((item) => item.type === 'Article').slice(0, 3);

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: SITE_NAME,
          url: absoluteUrl('/'),
          description:
            'A software prototype demonstrating fictional general health education and consent-aware content journeys.',
        }}
      />
      {isOfflinePreview ? <OfflineDemoNotice /> : null}
      <section className="relative isolate overflow-hidden rounded-3xl border bg-gradient-to-br from-accent via-card to-secondary shadow-card">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-28 size-80 rounded-full bg-primary/10 blur-3xl"
        />
        <div className="relative grid gap-10 p-7 sm:p-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(19rem,0.8fr)] lg:items-center lg:gap-12 lg:p-14">
          <div className="max-w-3xl">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border bg-card/80 px-3 py-1 text-sm font-semibold text-primary">
              <span aria-hidden="true" className="size-2 rounded-full bg-success" />
              General education · Fictional demo data
            </p>
            <h1 className="font-display text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Helpful health education, with trust built in.
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">
              See how useful education can lead to an optional, consent-aware follow-up journey.
              Every person and record in this prototype is fictional; this is not a healthcare
              service and it does not provide medical advice.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-5 font-semibold text-primary-foreground no-underline transition hover:opacity-90"
                href="/content"
              >
                Explore education <ArrowRight aria-hidden="true" size={18} />
              </Link>
              <Link
                className="inline-flex min-h-11 items-center rounded-md border bg-card px-5 font-semibold text-foreground no-underline transition hover:bg-muted"
                href="/about"
              >
                How the demo works
              </Link>
              {isOfflinePreview ? null : <DemoLoginButton />}
            </div>
          </div>

          <figure
            aria-labelledby="journey-title"
            className="rounded-3xl border bg-card/85 p-5 shadow-card backdrop-blur sm:p-6"
          >
            <figcaption className="flex items-center justify-between gap-3 border-b pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                  Prototype walkthrough
                </p>
                <h2 className="mt-1 font-display text-xl font-bold" id="journey-title">
                  A clearer journey
                </h2>
              </div>
              <span className="rounded-full bg-success/10 px-3 py-1 text-xs font-bold text-success">
                Demo only
              </span>
            </figcaption>

            <ol className="relative mt-5 space-y-3 before:absolute before:bottom-8 before:left-[1.15rem] before:top-8 before:w-px before:bg-gradient-to-b before:from-primary/50 before:via-primary/30 before:to-transparent">
              <li className="relative flex gap-4 rounded-2xl border bg-background/75 p-4">
                <span className="z-10 flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                  <BookOpenCheck aria-hidden="true" size={19} />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Step 01
                  </p>
                  <h3 className="mt-0.5 font-semibold">Explore education</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    Read fictional guides and see their review details.
                  </p>
                </div>
              </li>
              <li className="relative flex gap-4 rounded-2xl border bg-background/75 p-4">
                <span className="z-10 flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                  <HeartHandshake aria-hidden="true" size={19} />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Step 02
                  </p>
                  <h3 className="mt-0.5 font-semibold">Choose freely</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    Consent is clear, optional, and never preselected.
                  </p>
                </div>
              </li>
              <li className="relative flex gap-4 rounded-2xl border bg-background/75 p-4">
                <span className="z-10 flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                  <ClipboardCheck aria-hidden="true" size={19} />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Step 03
                  </p>
                  <h3 className="mt-0.5 font-semibold">Review the demo record</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    Follow how a fictional inquiry moves through the prototype.
                  </p>
                </div>
              </li>
            </ol>

            <div className="mt-4 flex gap-3 rounded-2xl bg-primary/5 p-4 text-sm leading-6">
              <ShieldCheck aria-hidden="true" className="mt-0.5 shrink-0 text-primary" size={19} />
              <p className="text-muted-foreground">
                <span className="font-semibold text-foreground">A visible boundary:</span> sample
                records only. Never enter real patient or health information.
              </p>
            </div>
          </figure>
        </div>
      </section>

      <section aria-labelledby="value-heading" className="py-14 sm:py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-wider text-primary">A clearer journey</p>
          <h2 className="mt-2 font-display text-3xl font-bold" id="value-heading">
            Education first. Consent always clear.
          </h2>
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: BookOpenCheck,
              title: 'Useful general education',
              copy: 'Browse fictional articles, posts, and webinar descriptions written for broad education.',
            },
            {
              icon: ShieldCheck,
              title: 'Visible review details',
              copy: 'Each published item shows fictional reviewer details and a review date.',
            },
            {
              icon: HeartHandshake,
              title: 'Consent-aware demo',
              copy: 'The sample lead form explains what is stored and requires an explicit, unchecked consent choice.',
            },
          ].map(({ icon: Icon, title, copy }) => (
            <article className="rounded-2xl border bg-card p-6 shadow-card" key={title}>
              <Icon aria-hidden="true" className="text-primary" size={26} />
              <h3 className="mt-4 font-display text-lg font-semibold">{title}</h3>
              <p className="mt-2 leading-7 text-muted-foreground">{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="featured-heading" className="py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-primary">Start exploring</p>
            <h2 className="mt-2 font-display text-3xl font-bold" id="featured-heading">
              Featured articles
            </h2>
          </div>
          <Link className="font-semibold underline underline-offset-4" href="/content">
            Browse all content
          </Link>
        </div>
        {featured.length > 0 ? (
          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {featured.map((item) => (
              <PublicContentCard content={item} key={item.id} linkEnabled={!isOfflinePreview} />
            ))}
          </div>
        ) : (
          <p className="mt-6 rounded-xl border bg-card p-5 text-muted-foreground">
            No published demo articles are available yet.
          </p>
        )}
      </section>

      <section aria-labelledby="categories-heading" className="py-14 sm:py-20">
        <p className="text-sm font-bold uppercase tracking-wider text-primary">Browse by topic</p>
        <h2 className="mt-2 font-display text-3xl font-bold" id="categories-heading">
          Categories for everyday learning
        </h2>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categoryDescriptions.map(([category, copy]) => (
            <Link
              className="rounded-xl border bg-card p-5 text-foreground no-underline shadow-card transition hover:border-primary"
              href={`/content?category=${encodeURIComponent(category)}`}
              key={category}
            >
              <h3 className="font-display font-semibold">{category}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy}</p>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="how-heading" className="rounded-3xl bg-secondary/60 p-7 sm:p-10">
        <p className="text-sm font-bold uppercase tracking-wider text-primary">A simple flow</p>
        <h2 className="mt-2 font-display text-3xl font-bold" id="how-heading">
          How this prototype works
        </h2>
        <ol className="mt-7 grid gap-6 md:grid-cols-3">
          {[
            ['Read', 'Explore general information and see who reviewed each item.'],
            ['Choose', 'If you try the sample form, review the purpose before choosing consent.'],
            ['Learn', 'See how a prototype can connect content engagement with consent records.'],
          ].map(([title, copy], index) => (
            <li className="flex gap-4" key={title}>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">
                {index + 1}
              </span>
              <div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 leading-6 text-muted-foreground">{copy}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="trust-heading"
        className="my-14 grid gap-6 rounded-3xl border bg-card p-7 shadow-card sm:p-10 md:grid-cols-[1fr_auto] md:items-center"
      >
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-primary">Trust and review</p>
          <h2 className="mt-2 font-display text-3xl font-bold" id="trust-heading">
            Clear limits are part of the design.
          </h2>
          <p className="mt-3 max-w-3xl leading-7 text-muted-foreground">
            This prototype uses fictional reviewers and sample content. Review labels describe
            demo workflow only; they are not a clinical endorsement, diagnosis, treatment
            recommendation, or guarantee.
          </p>
        </div>
        <Link className="font-semibold underline underline-offset-4" href="/privacy">
          Read the demo privacy policy
        </Link>
      </section>

      <section className="rounded-3xl bg-primary p-7 text-primary-foreground sm:p-10">
        <h2 className="font-display text-3xl font-bold">Explore the education library</h2>
        <p className="mt-2 max-w-2xl leading-7 opacity-90">
          Browse fictional content and its review details. Remember: this prototype is not medical
          advice and must never contain real patient information.
        </p>
        <Link
          className="mt-5 inline-flex min-h-11 items-center rounded-md bg-card px-5 font-semibold text-primary no-underline hover:opacity-90"
          href="/content"
        >
          View all demo content <ArrowRight aria-hidden="true" className="ml-2" size={18} />
        </Link>
      </section>
    </>
  );
}
