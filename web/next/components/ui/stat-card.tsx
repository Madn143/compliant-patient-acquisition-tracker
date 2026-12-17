import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './card';

export function StatCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
        {icon && <span className="text-primary">{icon}</span>}
      </CardHeader>
      <CardContent>
        <p className="font-display text-3xl font-bold tabular-nums">{value}</p>
        {detail && <p className="mt-1 text-sm text-muted-foreground">{detail}</p>}
      </CardContent>
    </Card>
  );
}
