import { Suspense } from 'react';
import type { Metadata } from 'next';
import { DemoLoginButton } from '../../../components/demo-login-button';
import { LoginForm } from '../../../components/login-form';

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <section className="mx-auto max-w-3xl rounded-2xl border bg-card p-6 shadow-card sm:p-10">
      <p className="text-sm font-bold uppercase tracking-wider text-primary">Fictional data only</p>
      <h1 className="mt-2 font-display text-3xl font-bold">Explore the admin demo</h1>
      <p className="mt-3 leading-7 text-muted-foreground">
        The recruiter demo is read-only and uses fictional data. Never enter real patient
        information.
      </p>
      <div className="mt-6">
        <DemoLoginButton />
      </div>
      <div className="my-8 border-t" />
      <h2 className="font-display text-xl font-semibold">Admin sign in</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Use the admin credentials configured in the API environment.
      </p>
      <Suspense fallback={<p className="mt-6 text-sm text-muted-foreground" role="status">Loading sign-in form…</p>}>
        <LoginForm />
      </Suspense>
    </section>
  );
}
