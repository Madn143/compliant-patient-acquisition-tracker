import type { Metadata } from 'next';
import Link from 'next/link';
import { getApiClient } from '../../lib/api';

export const metadata: Metadata = { title: 'Published content' };
export const dynamic = 'force-dynamic';

export default async function PublicContentPage() {
  const content = await getApiClient().listContent();
  const published = content.filter((item) => item.status === 'Published');
  return (
    <section>
      <h1>Published content</h1>
      {published.length === 0 && <p>No published demo content.</p>}
      {published.map((item) => (
        <article className="card" key={item.id}>
          <h2>
            <Link href={`/content/${item.id}`}>{item.title}</Link>
          </h2>
          <p>
            {item.type} · {item.author_doctor}
          </p>
        </article>
      ))}
    </section>
  );
}
