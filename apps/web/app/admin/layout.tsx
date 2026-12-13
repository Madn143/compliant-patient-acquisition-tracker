import Link from 'next/link';

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <section>
      <nav aria-label="Admin" className="card">
        <Link href="/admin">Dashboard</Link>
        {' · '}
        <Link href="/admin/content">Content</Link>
        {' · '}
        <Link href="/admin/bookings">Bookings</Link>
        {' · '}
        <Link href="/admin/leads">Leads</Link>
        {' · '}
        <Link href="/admin/audit">Audit</Link>
      </nav>
      {children}
    </section>
  );
}
