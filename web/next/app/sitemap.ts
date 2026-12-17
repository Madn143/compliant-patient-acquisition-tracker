import type { MetadataRoute } from 'next';
import type { Content } from '@cpat/shared';
import { connection } from 'next/server';
import { absoluteUrl, getPublishedContent } from '../lib/public-content';
import { ApiUnavailableError, ApiWakingError } from '../lib/server-api';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  let content: Content[];
  try {
    content = await getPublishedContent();
  } catch (error) {
    if (!(error instanceof ApiWakingError) && !(error instanceof ApiUnavailableError)) throw error;
    content = [];
  }
  const staticPages = ['/', '/content', '/about', '/privacy'].map((path) => ({
    url: absoluteUrl(path),
    changeFrequency: 'weekly' as const,
    priority: path === '/' ? 1 : 0.6,
  }));
  const articles = content.map((item) => ({
    url: absoluteUrl(`/content/${item.slug}`),
    lastModified: item.last_reviewed ?? item.publish_date ?? undefined,
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));
  return [...staticPages, ...articles];
}
