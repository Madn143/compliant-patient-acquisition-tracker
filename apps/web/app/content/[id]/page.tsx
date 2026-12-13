import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getApiClient } from '../../../lib/api';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const item = (await getApiClient().listContent()).find((row) => String(row.id) === id);
  if (!item || item.status !== 'Published') return { title: 'Content not found' };
  return {
    title: item.title,
    description: `${item.type} by ${item.author_doctor}`,
  };
}

export default async function PublicContentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = (await getApiClient().listContent()).find((row) => String(row.id) === id);
  if (!item || item.status !== 'Published') notFound();
  return (
    <article>
      <h1>{item.title}</h1>
      <p className="muted">
        {item.type} · {item.author_doctor}
      </p>
      {item.publish_date && <p>Published {item.publish_date}</p>}
    </article>
  );
}
