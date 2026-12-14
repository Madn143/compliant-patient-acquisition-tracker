import type { MetadataRoute } from 'next';
import { absoluteUrl, getPublishedContent } from '../lib/public-content';

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const content = await getPublishedContent();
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
