import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import type { AuditRow } from '@cpat/shared';
import { client } from '../src/client';
import { Card, Shell, State, Title } from '../src/ui';
export default function Audit() {
  const [rows, setRows] = useState<AuditRow[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  useEffect(() => {
    client.getAudit()
      .then(setRows)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  return (
    <Shell>
      <Title>Audit log</Title>
      <State loading={loading} error={error} empty={!rows.length} />
      {rows.map((r) => (
        <Card key={r.id}>
          <Text style={{ fontWeight: '700' }}>
            {r.table_name} · {r.action} · #{r.record_id}
          </Text>
          <Text>{r.changed_at}</Text>
          <Text>{r.details}</Text>
        </Card>
      ))}
    </Shell>
  );
}
