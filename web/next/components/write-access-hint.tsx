'use client';

import type { ReactNode } from 'react';
import { useAuthSession } from './auth-provider';

export function WriteAccessHint({ children }: { children: ReactNode }) {
  const { role } = useAuthSession();
  if (role === 'admin') return <>{children}</>;

  return (
    <span
      className="inline-flex"
      title="Read-only demo: admin access is required to make changes."
    >
      {children}
    </span>
  );
}
