import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import type { FunnelRow } from '@cpat/shared';
import { client } from '../src/client';
import { Card, Shell, State, Title, colors } from '../src/ui';
export default function Dashboard() {
  const [rows, setRows] = useState<FunnelRow[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  useEffect(() => {
    client.getFunnel()
      .then(setRows)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  const best = rows.reduce<FunnelRow | undefined>(
    (a, b) => (!a || b.bookings > a.bookings ? b : a),
    undefined,
  );
  return (
    <Shell>
      <Title>Content performance</Title>
      <Text style={{ color: colors.muted }}>
        See how trust-based content moves demo visitors toward bookings.
      </Text>
      <State loading={loading} error={error} empty={!rows.length} />
      {rows.map((row) => (
        <Card key={row.content_id}>
          <Text
            style={{
              fontSize: 17,
              fontWeight: '700',
              color: row === best ? colors.accent : colors.ink,
            }}
          >
            {row.title}
            {row === best ? '  · Best performer' : ''}
          </Text>
          <Text>
            Visits {row.visits} → Signups {row.signups} → Bookings {row.bookings}
          </Text>
          <View
            style={{ height: 10, backgroundColor: '#e6eeee', borderRadius: 8, overflow: 'hidden' }}
          >
            <View
              accessibilityLabel={`${row.bookings} bookings`}
              style={{
                width: `${Math.min(100, row.visits ? (row.bookings / row.visits) * 100 : 0)}%`,
                height: 10,
                backgroundColor: colors.accent,
              }}
            />
          </View>
          <Text>
            Cost per booking:{' '}
            {row.cost_per_booking == null ? '—' : `$${row.cost_per_booking.toFixed(2)}`}
          </Text>
        </Card>
      ))}
    </Shell>
  );
}
