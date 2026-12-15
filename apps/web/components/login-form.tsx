'use client';

import { useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button, Input } from './ui';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Admin login failed.');

      const requestedPath = searchParams.get('next');
      const target = requestedPath?.startsWith('/') && !requestedPath.startsWith('//')
        ? requestedPath
        : '/admin';
      router.push(target);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Admin login failed.');
      setBusy(false);
    }
  }

  return (
    <form className="mt-6 grid max-w-md gap-4" onSubmit={(event) => void submit(event)}>
      <label htmlFor="admin-username">
        Admin username
        <Input
          autoComplete="username"
          id="admin-username"
          onChange={(event) => setUsername(event.target.value)}
          required
          value={username}
        />
      </label>
      <label htmlFor="admin-password">
        Password
        <Input
          autoComplete="current-password"
          id="admin-password"
          onChange={(event) => setPassword(event.target.value)}
          required
          type="password"
          value={password}
        />
      </label>
      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
      <Button disabled={busy} type="submit">
        {busy ? 'Signing in…' : 'Admin sign in'}
      </Button>
    </form>
  );
}
