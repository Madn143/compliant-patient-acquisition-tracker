'use client';

import { useState } from 'react';
import { getApiClient } from '../../../lib/api';

export default function BookingsPage() {
  const [leadId, setLeadId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function record(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await getApiClient().createBooking({ lead_id: Number(leadId) });
      setMessage('Demo booking recorded.');
      setLeadId('');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <section>
      <h1>Bookings</h1>
      {error && <p className="error">{error}</p>}
      {message && <p>{message}</p>}
      <div className="card">
        <form onSubmit={record}>
          <label>
            Consent lead ID
            <input
              required
              type="number"
              min="1"
              value={leadId}
              onChange={(e) => setLeadId(e.target.value)}
            />
          </label>
          <button type="submit">Record booking</button>
        </form>
      </div>
    </section>
  );
}
