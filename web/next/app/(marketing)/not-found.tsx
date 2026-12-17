import Link from 'next/link';

export default function PublicNotFound() {
  return (
    <section className="mx-auto max-w-2xl rounded-3xl border bg-card p-8 text-center shadow-card sm:p-12">
      <p className="text-sm font-bold uppercase tracking-wider text-primary">404</p>
      <h1 className="mt-2 font-display text-3xl font-bold">This page could not be found.</h1>
      <p className="mt-3 leading-7 text-muted-foreground">
        The address may be incorrect, or this content may not be published.
      </p>
      <Link
        className="mt-6 inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-primary-foreground no-underline hover:opacity-90"
        href="/content"
      >
        Return to education
      </Link>
    </section>
  );
}
