'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type AppRole = 'admin' | 'viewer';
type AuthState = { role: AppRole | null; loading: boolean };
const AuthContext = createContext<AuthState>({ role: null, loading: true });

export function AuthProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/auth/session', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return null;
        const session = (await response.json()) as { role?: AppRole };
        return session.role === 'admin' || session.role === 'viewer' ? session.role : null;
      })
      .then(setRole)
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error('Unable to load admin session.', error);
        setRole(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  const value = useMemo(() => ({ role, loading }), [loading, role]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthSession() {
  return useContext(AuthContext);
}
