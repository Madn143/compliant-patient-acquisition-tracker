import { getApiClient } from '../../../lib/api';

export const dynamic = 'force-dynamic';

export default async function AuditPage() {
  const rows = await getApiClient().getAudit();
  return (
    <section>
      <h1>Audit log</h1>
      <div className="tableWrap">
        <table>
          <thead>
            <tr>
              <th>Table</th>
              <th>Action</th>
              <th>Record</th>
              <th>Changed</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.table_name}</td>
                <td>{row.action}</td>
                <td>{row.record_id}</td>
                <td>{row.changed_at}</td>
                <td>{row.details ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
