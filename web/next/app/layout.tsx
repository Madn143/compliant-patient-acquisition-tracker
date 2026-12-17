import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import { Inter, Manrope } from 'next/font/google';
import { Providers } from '../components/providers';
import { getSiteUrl, SITE_NAME } from '../lib/public-content';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return {
    metadataBase: new URL(getSiteUrl()),
    title: {
      default: SITE_NAME,
      template: `%s | ${SITE_NAME}`,
    },
    description:
      'General health education and transparent consent demonstrations using fictional data only.',
    applicationName: SITE_NAME,
    keywords: ['general health education', 'demo content', 'consent-aware lead capture'],
    authors: [{ name: SITE_NAME }],
    robots: { index: true, follow: true },
    icons: {
      icon: '/icon.svg',
      apple: '/icon.svg',
    },
    manifest: '/manifest.webmanifest',
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      title: SITE_NAME,
      description: 'General health education and a software prototype using fictional data only.',
      url: '/',
    },
    twitter: {
      card: 'summary_large_image',
      title: SITE_NAME,
      description: 'General health education and a software prototype using fictional data only.',
    },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0c817a' },
    { media: '(prefers-color-scheme: dark)', color: '#10202b' },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${manrope.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="font-sans">
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
