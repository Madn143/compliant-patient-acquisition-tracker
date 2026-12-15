import Link from 'next/link';
import { Activity } from 'lucide-react';
import { ThemeToggle } from '../../components/theme-toggle';

export default function MarketingLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <aside aria-label="Demo data notice" className="site-banner">
        Demo data only · Never enter real patient information
      </aside>
      <header className="marketing-header">
        <Link className="marketing-brand inline-flex items-center gap-2" href="/">
          <Activity aria-hidden="true" className="text-primary" size={21} />
          <span>Patient Acquisition Demo</span>
        </Link>
        <div className="marketing-nav">
          <nav aria-label="Primary navigation" className="flex items-center gap-4">
            <Link href="/">Home</Link>
            <Link href="/content">Education</Link>
            <Link href="/about">About</Link>
            <Link href="/login">Sign in</Link>
          </nav>
          <ThemeToggle />
        </div>
      </header>
      <main id="main-content" className="marketing-main" tabIndex={-1}>
        {children}
      </main>
      <footer className="border-t bg-card px-5 py-6 text-sm text-muted-foreground">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3">
          <p>Fictional demo content only. Not medical advice.</p>
          <Link className="underline underline-offset-4" href="/privacy">
            Demo privacy policy
          </Link>
        </div>
      </footer>
    </>
  );
}
