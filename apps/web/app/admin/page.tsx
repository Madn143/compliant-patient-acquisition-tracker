import { getApiClient } from '../../lib/api';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const rows = await getApiClient().getFunnel();
  return (
    <section>
      <h1>Dashboard</h1>
      <div className="tableWrap">
        <table>
          <thead>
            <tr>
              <th>Content</th>
              <th>Visits</th>
              <th>Signups</th>
              <th>Bookings</th>
              <th>Cost</th>
              <th>Cost per booking</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.content_id}>
                <td>{row.title}</td>
                <td>{row.visits}</td>
                <td>{row.signups}</td>
                <td>{row.bookings}</td>
                <td>${row.cost_spent.toFixed(2)}</td>
                <td>
                  {row.cost_per_booking === null ? '—' : `$${row.cost_per_booking.toFixed(2)}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
