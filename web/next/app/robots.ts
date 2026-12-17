import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import { absoluteUrl } from '../lib/public-content';

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: '/admin',
    },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
