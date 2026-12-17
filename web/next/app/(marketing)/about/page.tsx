import type { Metadata } from 'next';
import { connection } from 'next/server';
import { publicPageMetadata } from '../../../lib/page-metadata';

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return publicPageMetadata(
    'About this prototype',
    'Learn what the Compliant Patient Acquisition Tracker demo is for and what it is not.',
    '/about',
  );
}

export default function AboutPage() {
  return (
    <article className="mx-auto max-w-3xl">
      <p className="text-sm font-bold uppercase tracking-wider text-primary">About the demo</p>
      <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">
        A prototype for transparent content journeys
      </h1>
      <p className="mt-5 text-lg leading-8 text-muted-foreground">
        This project demonstrates how a small software prototype can connect general educational
        content with visible review details and an explicit consent step.
      </p>
      <section className="mt-8 rounded-2xl border bg-card p-6 shadow-card">
        <h2 className="font-display text-xl font-semibold">What you can explore</h2>
        <ul className="mt-4 list-disc space-y-3 pl-6 leading-7 text-muted-foreground">
          <li>Fictional articles, webinars, and posts for broad health education.</li>
          <li>Fictional reviewer names and dates shown with published demo content.</li>
          <li>A consent-aware form that asks for fictional names and example.com emails.</li>
          <li>Prototype workflows for content review and acquisition reporting.</li>
        </ul>
      </section>
      <section className="mt-6 rounded-2xl border border-warning/40 bg-warning/10 p-6">
        <h2 className="font-display text-xl font-semibold">Important limits</h2>
        <p className="mt-3 leading-7">
          This is not a healthcare provider, medical advice service, or real patient-management
          system. Content is general education only; it does not diagnose, treat, or promise
          outcomes. Do not enter real patient information.
        </p>
      </section>
    </article>
  );
}
