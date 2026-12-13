import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'Compliant Patient Acquisition Tracker',
  description: 'Demo trust-based content and patient acquisition tracking.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <div className="demoBanner">Demo data only · Never enter real patient information</div>
        <header className="shellHeader">
          <Link className="brand" href="/">
            Patient Acquisition Demo
          </Link>
          <nav aria-label="Primary">
            <Link href="/content">Published content</Link>
            <Link href="/admin">Admin</Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
