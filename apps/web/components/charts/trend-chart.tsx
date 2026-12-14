'use client';

import dynamic from 'next/dynamic';
import type { TimeSeriesRow } from '@cpat/shared';
import { Skeleton } from '../ui';

const ChartCanvas = dynamic(
  () => import('./chart-canvas').then((module) => module.ChartCanvas),
  {
    ssr: false,
    loading: () => <Skeleton className="h-72 w-full" />,
  },
);

export function TrendChart({ data }: { data: TimeSeriesRow[] }) {
  return (
    <div
      className="h-72 min-w-0 w-full"
      role="img"
      aria-label="Line chart showing visits, leads, and bookings by day"
    >
      <ChartCanvas data={data} />
    </div>
  );
}
