import { ApiClientError } from '@cpat/api-client';
import { slugSchema, type Content, type Slug } from '@cpat/shared';
import { ApiUnavailableError, ApiWakingError, createServerApiClient } from './server-api';
import { demoFallbackContent } from './demo-fallback-content';

export const SITE_NAME = 'Patient Acquisition Demo';

export function getSiteUrl() {
  return process.env.SITE_URL ?? 'http://localhost:3000';
}

export function absoluteUrl(path: string) {
  return new URL(path, getSiteUrl()).toString();
}

export async function getPublishedContentBySlug(slug: Slug): Promise<Content | null> {
  if (!slugSchema.safeParse(slug).success) return null;

  try {
    return await createServerApiClient().getContentBySlug(slug);
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) return null;
    throw error;
  }
}

export async function getPublishedContent(): Promise<Content[]> {
  const slugs = await createServerApiClient().listPublishedSlugs();
  const entries = await Promise.all(slugs.map((slug) => getPublishedContentBySlug(slug)));
  return entries.filter((entry): entry is Content => entry !== null);
}

export async function getPublicContentForDisplay(): Promise<{
  content: Content[];
  isOfflinePreview: boolean;
}> {
  try {
    return { content: await getPublishedContent(), isOfflinePreview: false };
  } catch (error) {
    if (error instanceof ApiUnavailableError || error instanceof ApiWakingError) {
      return { content: demoFallbackContent, isOfflinePreview: true };
    }
    throw error;
  }
}
