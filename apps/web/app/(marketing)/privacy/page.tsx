import type { Metadata } from 'next';
import { connection } from 'next/server';
import { publicPageMetadata } from '../../../lib/page-metadata';

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return publicPageMetadata(
    'Demo privacy policy',
    'A plain-language explanation of fictional data and consent in this software prototype.',
    '/privacy',
  );
}

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl">
      <p className="text-sm font-bold uppercase tracking-wider text-primary">Plain-language notice</p>
      <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">Demo privacy policy</h1>
      <p className="mt-5 text-lg leading-8 text-muted-foreground">
        This page explains the intended demo behavior. It is not a legal privacy notice and this
        prototype is not approved for real patient data.
      </p>
      <div className="mt-8 grid gap-5">
        <section className="rounded-2xl border bg-card p-6">
          <h2 className="font-display text-xl font-semibold">Use fictional data only</h2>
          <p className="mt-3 leading-7 text-muted-foreground">
            Do not enter real names, contact details, health details, or other personal information.
            The visible form asks for an email ending in <code>@example.com</code> and a fictional
            name. This client-side check is a demo guard, not a production safety barrier.
          </p>
        </section>
        <section className="rounded-2xl border bg-card p-6">
          <h2 className="font-display text-xl font-semibold">Consent is a clear choice</h2>
          <p className="mt-3 leading-7 text-muted-foreground">
            The optional demo form starts unchecked. If you choose consent, the fictional name,
            example.com email, associated content item, and consent status are sent to the
            prototype API and may be stored in its demo database to demonstrate lead tracking.
            Submitting the form does not create an appointment or initiate contact.
          </p>
        </section>
        <section className="rounded-2xl border bg-card p-6">
          <h2 className="font-display text-xl font-semibold">Prototype limitations</h2>
          <p className="mt-3 leading-7 text-muted-foreground">
            Do not rely on this prototype for privacy, security, retention, or healthcare
            compliance. It does not provide a patient portal or medical service. No third-party
            analytics SDK or tracking script is added to these public pages.
          </p>
        </section>
      </div>
    </article>
  );
}
