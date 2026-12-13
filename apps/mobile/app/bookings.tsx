import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import type { Booking, Lead } from '@cpat/shared';
import { client } from '../src/client';
import { Button, Card, Field, Shell, State, Title } from '../src/ui';
export default function Bookings() {
  const [rows, setRows] = useState<Booking[]>([]),
    [leads, setLeads] = useState<Lead[]>([]),
    [leadId, setLeadId] = useState(''),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  useEffect(() => {
    Promise.all([client.listBookings(), client.listLeads()])
      .then(([b, l]) => {
        setRows(b);
        setLeads(l);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  async function record() {
    try {
      await client.createBooking({ lead_id: Number(leadId) });
      setRows(await client.listBookings());
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Shell>
      <Title>Bookings</Title>
      <Card>
        <Text>Bookings are recorded against a lead with stored consent.</Text>
        <Field
          label="Consent lead ID"
          value={leadId}
          onChangeText={setLeadId}
          keyboardType="numeric"
        />
        <Button label="Record booking" onPress={record} disabled={!leadId} />
        <Text style={{ fontWeight: '700', marginTop: 10 }}>Available demo leads</Text>
        {leads.slice(0, 12).map((lead) => (
          <Text key={lead.id}>
            #{lead.id} · {lead.name} · Content #{lead.content_id}
          </Text>
        ))}
      </Card>
      <State loading={loading} error={error} empty={!rows.length} />
      {rows.map((row) => (
        <Card key={row.id}>
          <Text>
            Booking #{row.id} · Lead #{row.lead_id} · {row.booking_date}
          </Text>
        </Card>
      ))}
    </Shell>
  );
}
