'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TimeSeriesRow } from '@cpat/shared';

export function ChartCanvas({ data }: { data: TimeSeriesRow[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart accessibilityLayer data={data} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
        <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="4 4" vertical={false} />
        <XAxis
          axisLine={false}
          dataKey="activity_date"
          minTickGap={24}
          tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
          tickLine={false}
          tickFormatter={(value: string) =>
            new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            })
          }
        />
        <YAxis
          axisLine={false}
          allowDecimals={false}
          tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
          tickLine={false}
          width={36}
        />
        <Tooltip
          contentStyle={{
            border: '1px solid hsl(var(--border))',
            borderRadius: '0.5rem',
            background: 'hsl(var(--popover))',
            color: 'hsl(var(--popover-foreground))',
          }}
          labelFormatter={(value) => String(value)}
        />
        <Line
          dataKey="visits"
          dot={false}
          name="Visits"
          stroke="hsl(var(--primary))"
          strokeWidth={2}
          type="monotone"
        />
        <Line
          dataKey="leads"
          dot={false}
          name="Leads"
          stroke="var(--color-accent-foreground)"
          strokeWidth={2}
          type="monotone"
        />
        <Line
          dataKey="bookings"
          dot={false}
          name="Bookings"
          stroke="hsl(var(--success))"
          strokeWidth={2}
          type="monotone"
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
