'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { ComplianceCheck } from '@cpat/shared';
import { getApiClient } from '../../../../lib/api';

const rules = [
  'No guaranteed results',
  'No patient data in ads',
  'Consent before contact',
  'No pay-per-referral',
  'No misleading testimonials',
  'Doctor-reviewed',
  'Disclaimer present',
  'No cold messaging without permission',
];

export default function CompliancePage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [checks, setChecks] = useState<ComplianceCheck[]>([]);
  const [passed, setPassed] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    getApiClient()
      .getContentCompliance(id)
      .then((rows) => {
        setChecks(rows);
        setPassed(
          Object.fromEntries(
            rules.map((rule) => [rule, rows.find((row) => row.rule === rule)?.passed ?? false]),
          ),
        );
      })
      .catch((e) => setError((e as Error).message));
  }, [id]);

  async function save() {
    try {
      await getApiClient().saveContentCompliance(
        id,
        rules.map((rule) => ({ rule, passed: passed[rule] ?? false })),
      );
      setMessage('Checklist saved.');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function publish() {
    try {
      await getApiClient().publishContent(id);
      setMessage('Content published.');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <section>
      <h1>Compliance checklist</h1>
      {error && <p className="error">{error}</p>}
      {message && <p>{message}</p>}
      <div className="card">
        {rules.map((rule) => (
          <label key={rule}>
            <span>
              <input
                type="checkbox"
                checked={passed[rule] ?? false}
                onChange={(e) => setPassed((current) => ({ ...current, [rule]: e.target.checked }))}
              />{' '}
              {rule}
            </span>
          </label>
        ))}
        <button type="button" onClick={save}>
          Save checks
        </button>{' '}
        <button type="button" disabled={rules.some((rule) => !passed[rule])} onClick={publish}>
          Publish
        </button>
      </div>
      {checks.length > 0 && <p className="muted">Existing checklist rows loaded.</p>}
    </section>
  );
}
