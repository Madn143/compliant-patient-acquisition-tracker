import { notFound } from 'next/navigation';
import { getPublishedContentBySlug } from '../../../../lib/public-content';
import { contentShareImage } from '../../../../lib/share-image';

export const alt = 'Fictional general health education content';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const content = await getPublishedContentBySlug(slug);
  if (!content) notFound();

  return contentShareImage(content.title, content.category);
}
