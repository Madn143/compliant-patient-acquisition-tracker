import { AlertCircle } from 'lucide-react';
import type { ReactNode } from 'react';

export function ErrorState({
  title = 'Something went wrong',
  description,
  action,
}: {
  title?: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <section
      className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-card px-6 py-10 text-center"
      role="alert"
      aria-label={title}
    >
      <AlertCircle aria-hidden="true" className="text-destructive" size={28} />
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      {action}
    </section>
  );
}
