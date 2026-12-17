import { Inbox } from 'lucide-react';
import type { ReactNode } from 'react';

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <section
      className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-card px-6 py-10 text-center"
      aria-label={title}
    >
      <Inbox aria-hidden="true" className="text-muted-foreground" size={28} />
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      {action}
    </section>
  );
}
