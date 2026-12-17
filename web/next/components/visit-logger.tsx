'use client';

import { useEffect, useRef } from 'react';

export function VisitLogger({ contentId }: { contentId: number }) {
  const logged = useRef(false);

  useEffect(() => {
    if (logged.current) return;
    logged.current = true;

    void fetch('/api/visits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content_id: contentId, source: 'public-content' }),
      keepalive: true,
    }).catch((error: unknown) => {
      console.error('Unable to request demo visit logging.', error);
    });
  }, [contentId]);

  return null;
}
