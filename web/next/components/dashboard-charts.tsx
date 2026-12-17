'use client';

import type { ReactNode } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Pie,
  PieChart,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ChannelPerformanceRow, TimeSeriesRow } from '@cpat/shared';

const chartColors = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

const tooltipStyle = {
  border: '1px solid hsl(var(--border))',
  borderRadius: '0.5rem',
  background: 'hsl(var(--popover))',
  color: 'hsl(var(--popover-foreground))',
};

function ChartFrame({
  label,
  summary,
  children,
}: {
  label: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <div aria-label={label} className="dashboard-chart" role="img">
      {children}
      <p className="sr-only">{summary}</p>
    </div>
  );
}

function dateLabel(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function GrowthChart({ data }: { data: TimeSeriesRow[] }) {
  const summary = data.length
    ? `Daily counts for ${data.length} days. Totals: ${data.reduce((sum, row) => sum + row.visits, 0)} visits, ${data.reduce((sum, row) => sum + row.leads, 0)} signups, and ${data.reduce((sum, row) => sum + row.bookings, 0)} bookings.`
    : 'No activity data is available for this range.';

  return (
    <ChartFrame label="Area chart of visits, signups, and bookings by day" summary={summary}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="4 4" vertical={false} />
          <XAxis
            axisLine={false}
            dataKey="activity_date"
            minTickGap={24}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
            tickFormatter={dateLabel}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
            tickLine={false}
            width={38}
          />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(value) => dateLabel(String(value))} />
          <Legend />
          <Area
            dataKey="visits"
            fill={chartColors[0]}
            fillOpacity={0.12}
            name="Visits"
            stroke={chartColors[0]}
            strokeWidth={2}
            type="monotone"
          />
          <Area
            dataKey="leads"
            fill={chartColors[1]}
            fillOpacity={0.12}
            name="Signups"
            stroke={chartColors[1]}
            strokeWidth={2}
            type="monotone"
          />
          <Area
            dataKey="bookings"
            fill={chartColors[2]}
            fillOpacity={0.12}
            name="Bookings"
            stroke={chartColors[2]}
            strokeWidth={2}
            type="monotone"
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export type ChannelChartRow = ChannelPerformanceRow & { cost_per_booking: number | null };

export function ChannelChart({ data }: { data: ChannelChartRow[] }) {
  const summary = data.length
    ? data
        .map(
          (row) =>
            `${row.type}: ${row.bookings} bookings, ${row.cost_per_booking === null ? 'no cost per booking available' : `$${row.cost_per_booking.toFixed(2)} per booking`}`,
        )
        .join('. ')
    : 'No channel data is available for this range.';

  return (
    <ChartFrame label="Grouped channel bookings and cost per booking chart" summary={summary}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 8, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="4 4" vertical={false} />
          <XAxis
            axisLine={false}
            dataKey="type"
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
            tickLine={false}
            yAxisId="bookings"
            width={38}
          />
          <YAxis
            axisLine={false}
            orientation="right"
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
            tickFormatter={(value) => `$${value}`}
            tickLine={false}
            yAxisId="cost"
            width={48}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value, name) =>
              name === 'Cost per booking'
                ? (value === null ? 'Not available' : `$${Number(value).toFixed(2)}`)
                : value
            }
          />
          <Legend />
          <Bar dataKey="bookings" fill={chartColors[0]} name="Bookings" radius={[4, 4, 0, 0]} yAxisId="bookings" />
          <Bar
            dataKey="cost_per_booking"
            fill={chartColors[3]}
            name="Cost per booking"
            radius={[4, 4, 0, 0]}
            yAxisId="cost"
          />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function ComplianceGauge({ score }: { score: number | null }) {
  if (score === null) {
    return (
      <div aria-label="Compliance score unavailable" className="flex h-full items-center justify-center">
        <p className="text-sm text-muted-foreground">No compliance checks recorded.</p>
      </div>
    );
  }

  const boundedScore = Math.min(100, Math.max(0, score));
  return (
    <ChartFrame
      label={`Radial compliance gauge: ${boundedScore.toFixed(1)} percent`}
      summary={`Average compliance pass rate is ${boundedScore.toFixed(1)} percent.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart
          barSize={18}
          data={[{ name: 'Compliance', score: boundedScore, fill: chartColors[2] }]}
          endAngle={-270}
          innerRadius="76%"
          outerRadius="96%"
          startAngle={90}
        >
          <RadialBar background dataKey="score" cornerRadius={12} />
          <text
            dominantBaseline="middle"
            textAnchor="middle"
            x="50%"
            y="46%"
            className="fill-foreground"
            fontSize="28"
            fontWeight="700"
          >
            {boundedScore.toFixed(0)}%
          </text>
          <text
            dominantBaseline="middle"
            textAnchor="middle"
            x="50%"
            y="59%"
            className="fill-muted-foreground"
            fontSize="12"
          >
            pass rate
          </text>
        </RadialBarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function ConsentTrendChart({ data }: { data: TimeSeriesRow[] }) {
  const total = data.reduce((sum, row) => sum + row.leads, 0);
  return (
    <ChartFrame
      label="Consent-required demo lead records by day"
      summary={`${total} demo lead records were recorded across ${data.length} days. Lead capture requires consent in this prototype.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 10, bottom: 2, left: 0 }}>
          <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="4 4" vertical={false} />
          <XAxis
            axisLine={false}
            dataKey="activity_date"
            minTickGap={28}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
            tickFormatter={dateLabel}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
            tickLine={false}
            width={32}
          />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(value) => dateLabel(String(value))} />
          <Area
            dataKey="leads"
            fill={chartColors[1]}
            fillOpacity={0.2}
            name="Consent-required demo leads"
            stroke={chartColors[1]}
            strokeWidth={2}
            type="monotone"
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function AuditDonut({ data }: { data: Array<{ action: string; count: number }> }) {
  const summary = data.length
    ? data.map((item) => `${item.action}: ${item.count}`).join('. ')
    : 'No audit events are recorded for this range.';
  return (
    <ChartFrame label="Audit event counts by action" summary={summary}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip contentStyle={tooltipStyle} />
          <Legend />
          <Pie
            data={data}
            dataKey="count"
            innerRadius="54%"
            nameKey="action"
            outerRadius="78%"
            paddingAngle={3}
          >
            {data.map((entry, index) => (
              <Cell fill={chartColors[index % chartColors.length]} key={entry.action} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export type DashboardChartProps =
  | { kind: 'growth' | 'consent'; data: TimeSeriesRow[] }
  | { kind: 'channels'; channelData: ChannelChartRow[] }
  | { kind: 'gauge'; score: number | null }
  | { kind: 'audit'; actionData: Array<{ action: string; count: number }> };

export default function DashboardChart(props: DashboardChartProps) {
  switch (props.kind) {
    case 'growth':
      return <GrowthChart data={props.data} />;
    case 'consent':
      return <ConsentTrendChart data={props.data} />;
    case 'channels':
      return <ChannelChart data={props.channelData} />;
    case 'gauge':
      return <ComplianceGauge score={props.score} />;
    case 'audit':
      return <AuditDonut data={props.actionData} />;
  }
}
