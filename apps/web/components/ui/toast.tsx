'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Toaster, toast } from 'sonner';

export { toast };

export function Toast() {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  return (
    <Toaster
      closeButton
      position="top-right"
      richColors
      theme={mounted && resolvedTheme === 'dark' ? 'dark' : 'light'}
    />
  );
}
