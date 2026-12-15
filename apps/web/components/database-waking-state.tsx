'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export function DatabaseWakingState() {
  const router = useRouter();
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    if (attempts >= 20) return;
    const timer = window.setTimeout(() => {
      setAttempts((count) => count + 1);
      router.refresh();
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [attempts, router]);

  return (
    <section className="mx-auto max-w-3xl rounded-2xl border bg-card p-6 shadow-card" role="status" aria-live="polite">
      <h1 className="font-display text-2xl font-bold">The demo database is waking up</h1>
      <p className="mt-3 leading-7 text-muted-foreground">
        The demo database is waking up. This can take up to a minute on the first visit. Retrying automatically.
      </p>
      {attempts >= 20 ? (
        <button className="mt-5 min-h-11 rounded-md bg-primary px-5 font-semibold text-primary-foreground" onClick={() => { setAttempts(0); router.refresh(); }} type="button">
          Retry
        </button>
      ) : null}
    </section>
  );
}
