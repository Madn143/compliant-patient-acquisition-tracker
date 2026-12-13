'use client';

import { useEffect, useState } from 'react';
import type { Content } from '@cpat/shared';
import { getApiClient } from '../../../lib/api';

export default function LeadPage() {
  const [contents, setContents] = useState<Content[]>([]);
  const [contentId, setContentId] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    getApiClient()
      .listContent()
      .then((rows) => {
        setContents(rows);
        if (rows[0]) setContentId(String(rows[0].id));
      })
      .catch((e) => setError((e as Error).message));
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await getApiClient().createLead({
        content_id: Number(contentId),
        name,
        email,
        consent_given: consent,
      });
      setMessage('Demo lead saved with consent.');
      setName('');
      setEmail('');
      setConsent(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <section>
      <h1>Capture demo lead</h1>
      {error && <p className="error">{error}</p>}
      {message && <p>{message}</p>}
      <div className="card">
        <form onSubmit={submit}>
          <label>
            Content
            <select required value={contentId} onChange={(e) => setContentId(e.target.value)}>
              {contents.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Demo name
            <input required value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Demo email
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            <span>
              <input
                required
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />{' '}
              Consent to be contacted for this demo
            </span>
          </label>
          <button type="submit" disabled={!consent}>
            Save lead
          </button>
        </form>
      </div>
    </section>
  );
}
