'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from './ui';

export function DemoLoginButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function enterDemo() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/demo', { method: 'POST' });
      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? 'Demo access is unavailable.');
      }
      router.push('/admin');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Demo access is unavailable.');
      setBusy(false);
    }
  }

  return (
    <div>
      <Button disabled={busy} onClick={() => void enterDemo()}>
        {busy ? 'Opening demo…' : 'Explore the live demo'}
      </Button>
      {error ? <p className="mt-2 text-sm text-destructive" role="alert">{error}</p> : null}
    </div>
  );
}
