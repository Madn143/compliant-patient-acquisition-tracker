'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { useIsFetching } from '@tanstack/react-query';
import {
  columnVisibilityFeature,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
} from '@tanstack/react-table';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import type {
  AnalyticsDays,
  AuditSummary,
  ChannelPerformanceRow,
  ContentScorecardRow,
  DashboardKpis,
  FunnelRow,
  RuleMatrixRow,
  TimeSeriesRow,
} from '@cpat/shared';
import {
  useAuditSummary,
  useChannels,
  useFunnel,
  useKpis,
  useRuleMatrix,
  useScorecard,
  useTimeSeries,
} from '../lib/query-hooks';
import { queryKeys } from '../lib/query-keys';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, ErrorState, Skeleton, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui';
import type { ChannelChartRow } from './dashboard-charts';

const DashboardCharts = dynamic(() => import('./dashboard-charts'), {
  ssr: false,
  loading: () => <Skeleton className="h-72 w-full" />,
});

type Trend = { value: number; direction: 'up' | 'down' | 'flat' };

function getTrend(values: number[]): Trend | null {
  if (values.length < 2) return null;
  const split = Math.floor(values.length / 2);
  const earlier = values.slice(0, split).reduce((sum, value) => sum + value, 0);
  const later = values.slice(split).reduce((sum, value) => sum + value, 0);
  if (earlier === 0) return later === 0 ? { value: 0, direction: 'flat' } : null;
  const value = ((later - earlier) / earlier) * 100;
  return {
    value,
    direction: value > 0.05 ? 'up' : value < -0.05 ? 'down' : 'flat',
  };
}

function MetricTrend({ trend, positiveWhenDown = false }: { trend: Trend | null; positiveWhenDown?: boolean }) {
  if (!trend) return <span className="text-xs text-muted-foreground">No comparison available</span>;
  const isPositive = trend.direction === 'flat' || (positiveWhenDown ? trend.direction === 'down' : trend.direction === 'up');
  const Icon = trend.direction === 'down' ? ArrowDownRight : ArrowUpRight;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold ${
        isPositive ? 'text-success' : 'text-warning'
      }`}
    >
      {trend.direction === 'flat' ? <TrendingUp aria-hidden="true" size={14} /> : <Icon aria-hidden="true" size={14} />}
      {Math.abs(trend.value).toFixed(0)}% vs earlier days
    </span>
  );
}

function Panel({
  title,
  description,
  children,
  className = '',
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle as="h2">{title}</CardTitle>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function QueryState({
  pending,
  error,
  empty,
  emptyTitle,
}: {
  pending: boolean;
  error: boolean;
  empty: boolean;
  emptyTitle: string;
}) {
  if (pending) return <Skeleton className="h-64 w-full" />;
  if (error) {
    return (
      <ErrorState
        action={<Button onClick={() => window.location.reload()} variant="outline">Retry</Button>}
        description="This dashboard section could not be loaded. Retry when the demo database is ready."
      />
    );
  }
  if (empty) {
    return (
      <EmptyState
        title={emptyTitle}
        description="There is no demo data to show for this selection yet."
      />
    );
  }
  return null;
}

function KpiCard({
  label,
  value,
  detail,
  values,
  sparklineLabel,
  trend,
  icon,
  variant = 'default',
}: {
  label: string;
  value: string;
  detail: string;
  values: number[];
  sparklineLabel: string;
  trend?: Trend | null;
  icon: ReactNode;
  variant?: 'default' | 'success' | 'danger';
}) {
  return (
    <Card
      className={`min-w-0 ${
        variant === 'success'
          ? 'border-success/30'
          : variant === 'danger'
            ? 'border-destructive/40'
            : ''
      }`}
    >
      <CardHeader className="flex-row items-start justify-between gap-2 pb-2">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <span
          className={`rounded-md p-2 ${
            variant === 'success'
              ? 'bg-success/10 text-success'
              : variant === 'danger'
                ? 'bg-destructive/10 text-destructive'
                : 'bg-accent text-primary'
          }`}
        >
          {icon}
        </span>
      </CardHeader>
      <CardContent>
        <div className="flex items-end justify-between gap-2">
          <p
            className={`font-display text-3xl font-bold tabular-nums ${
              variant === 'success'
                ? 'text-success'
                : variant === 'danger'
                  ? 'text-destructive'
                  : ''
            }`}
          >
            {value}
          </p>
          <KpiSparkline label={sparklineLabel} values={values} />
        </div>
        <div className="mt-2 flex min-h-5 flex-wrap items-center justify-between gap-1">
          <span className="text-xs text-muted-foreground">{detail}</span>
          {trend !== undefined ? <MetricTrend trend={trend} /> : null}
        </div>
      </CardContent>
    </Card>
  );
}

function KpiSparkline({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(1, ...values);
  const points = values.map((value, index) => {
    const x = values.length < 2 ? 48 : (index / (values.length - 1)) * 96 + 2;
    const y = 26 - (value / max) * 22;
    return `${x},${y}`;
  });
  return (
    <div aria-label={label} className="sparkline" role="img">
      <svg aria-hidden="true" viewBox="0 0 100 28">
        <polyline
          fill="none"
          points={points.join(' ')}
          stroke="hsl(var(--chart-1))"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
      <span className="sr-only">{label}</span>
    </div>
  );
}

function formatCurrency(value: number | null) {
  if (value === null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(value);
}

function splitTrend(series: TimeSeriesRow[], metric: keyof Pick<TimeSeriesRow, 'visits' | 'leads' | 'bookings'>) {
  return getTrend(series.map((row) => row[metric]));
}

function conversionValues(series: TimeSeriesRow[]) {
  return series.map((row) => (row.leads > 0 ? (row.bookings / row.leads) * 100 : 0));
}

function averageCostPerBooking(funnel: FunnelRow[]) {
  const bookings = funnel.reduce((sum, row) => sum + row.bookings, 0);
  if (!bookings) return null;
  return funnel.reduce((sum, row) => sum + row.cost_spent, 0) / bookings;
}

function typeCosts(funnel: FunnelRow[], channels: ChannelPerformanceRow[]): ChannelChartRow[] {
  const aggregate = new Map<string, { cost: number; bookings: number }>();
  for (const row of funnel) {
    const current = aggregate.get(row.type) ?? { cost: 0, bookings: 0 };
    current.cost += row.cost_spent;
    current.bookings += row.bookings;
    aggregate.set(row.type, current);
  }
  return channels.map((row) => {
    const totals = aggregate.get(row.type);
    return {
      ...row,
      cost_per_booking:
        totals && totals.bookings > 0 ? totals.cost / totals.bookings : null,
    };
  });
}

function channelInsight(channels: ChannelPerformanceRow[]) {
  if (channels.length === 0 || channels.every((item) => item.bookings === 0 && item.leads === 0)) {
    return 'No channel activity is available for this date range yet.';
  }
  const leader = [...channels].sort(
    (left, right) => right.bookings - left.bookings || right.leads - left.leads,
  )[0];
  if (leader.bookings > 0) {
    return `${leader.type} content recorded the most bookings (${leader.bookings}) in this range. This describes demo activity, not a health outcome.`;
  }
  return `${leader.type} content recorded the most signups (${leader.leads}) in this range; no channel has recorded a booking yet.`;
}

function passRateByRule(matrix: RuleMatrixRow[]) {
  const rates = new Map<string, number>();
  for (const row of matrix) {
    if (row.pass_rate_percent !== null && !rates.has(row.rule)) {
      rates.set(row.rule, row.pass_rate_percent);
    }
  }
  return [...rates.entries()].sort(([left], [right]) => left.localeCompare(right));
}

function latestActions(summary: AuditSummary) {
  const totals = new Map<string, number>();
  for (const row of summary.by_day) {
    totals.set(row.action, (totals.get(row.action) ?? 0) + row.event_count);
  }
  return [...totals.entries()]
    .map(([action, count]) => ({ action, count }))
    .sort((left, right) => right.count - left.count);
}

export function AdminDashboard({ days }: { days: AnalyticsDays }) {
  const kpisQuery = useKpis(days);
  const seriesQuery = useTimeSeries(days);
  const channelsQuery = useChannels(days);
  const scorecardQuery = useScorecard(days);
  const matrixQuery = useRuleMatrix(days);
  const auditQuery = useAuditSummary(days);
  const funnelQuery = useFunnel();
  const [now, setNow] = useState(0);
  const [refreshError, setRefreshError] = useState(false);
  const fetching = useIsFetching({ queryKey: queryKeys.analytics.all }) > 0;
  const anyFetching = fetching || funnelQuery.isFetching;

  const latestUpdatedAt = Math.max(
    kpisQuery.dataUpdatedAt,
    seriesQuery.dataUpdatedAt,
    channelsQuery.dataUpdatedAt,
    scorecardQuery.dataUpdatedAt,
    matrixQuery.dataUpdatedAt,
    auditQuery.dataUpdatedAt,
    funnelQuery.dataUpdatedAt,
  );

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function refreshDashboard() {
    setRefreshError(false);
    const results = await Promise.all([
      kpisQuery.refetch(),
      seriesQuery.refetch(),
      channelsQuery.refetch(),
      scorecardQuery.refetch(),
      matrixQuery.refetch(),
      auditQuery.refetch(),
      funnelQuery.refetch(),
    ]);
    if (results.some((result) => result.isError)) setRefreshError(true);
    setNow(Date.now());
  }

  const series = seriesQuery.data ?? [];
  const scorecard = scorecardQuery.data ?? [];
  const matrix = matrixQuery.data ?? [];
  const funnel = funnelQuery.data ?? [];
  const channels = channelsQuery.data ?? [];
  const audit = auditQuery.data;
  const kpis: DashboardKpis | undefined = kpisQuery.data;

  const channelChartRows = useMemo(() => typeCosts(funnel, channels), [funnel, channels]);
  const actionCounts = useMemo(() => (audit ? latestActions(audit) : []), [audit]);
  const ruleRates = useMemo(() => passRateByRule(matrix), [matrix]);
  const complianceDistribution = scorecard
    .map((row) => row.compliance_score)
    .filter((score): score is number => score !== null);
  const failingDistribution = scorecard
    .filter((row) => row.status === 'Published')
    .map((row) => row.failed_checks);
  const blockedDrafts = scorecard.filter((row) => row.status === 'Draft' && row.failed_checks > 0);

  const lookup = useMemo(() => {
    const byContent = new Map<number, FunnelRow>();
    for (const row of funnel) byContent.set(row.content_id, row);
    return byContent;
  }, [funnel]);

  const bestValueId = useMemo(() => {
    const eligible = scorecard.flatMap((row) => {
      const attributed = lookup.get(row.content_id);
      if (!attributed || row.compliance_score === null || row.compliance_score < 90 || attributed.cost_spent <= 0) {
        return [];
      }
      return [{ id: row.content_id, bookingsPerCost: attributed.bookings / attributed.cost_spent }];
    });
    return eligible.sort((left, right) => right.bookingsPerCost - left.bookingsPerCost)[0]?.id;
  }, [lookup, scorecard]);

  const createdAt = latestUpdatedAt > 0 ? latestUpdatedAt : now;
  const secondsAgo = Math.max(0, Math.floor((now - createdAt) / 1000));
  const conversionRate =
    kpis && kpis.leads > 0 ? (kpis.bookings / kpis.leads) * 100 : null;
  const costPerBooking = averageCostPerBooking(funnel);
  const costDistribution = channelChartRows
    .map((row) => row.cost_per_booking)
    .filter((value): value is number => value !== null);

  const metricSpecs = [
    {
      label: 'Visits',
      value: kpis ? kpis.visits.toLocaleString() : '—',
      detail: `Last ${days} days`,
      values: series.map((row) => row.visits),
      labelForSpark: 'Daily visit counts in the selected range',
      trend: splitTrend(series, 'visits'),
      icon: <TrendingUp aria-hidden="true" size={18} />,
    },
    {
      label: 'Signups',
      value: kpis ? kpis.leads.toLocaleString() : '—',
      detail: 'Consent-required demo leads',
      values: series.map((row) => row.leads),
      labelForSpark: 'Daily consent-required signup counts in the selected range',
      trend: splitTrend(series, 'leads'),
      icon: <CheckCircle2 aria-hidden="true" size={18} />,
    },
    {
      label: 'Bookings',
      value: kpis ? kpis.bookings.toLocaleString() : '—',
      detail: `Last ${days} days`,
      values: series.map((row) => row.bookings),
      labelForSpark: 'Daily booking counts in the selected range',
      trend: splitTrend(series, 'bookings'),
      icon: <CalendarDays aria-hidden="true" size={18} />,
    },
    {
      label: 'Signup → booking rate',
      value: conversionRate === null ? '—' : `${conversionRate.toFixed(1)}%`,
      detail: 'Bookings divided by signups',
      values: conversionValues(series),
      labelForSpark: 'Daily booking rate among signups in the selected range',
      trend: getTrend(conversionValues(series)),
      icon: <TrendingUp aria-hidden="true" size={18} />,
    },
    {
      label: 'Avg cost per booking',
      value: formatCurrency(costPerBooking),
      detail: 'All-time attributed spend',
      values: costDistribution,
      labelForSpark: 'Cost per booking across content types, all time',
      trend: null,
      icon: <CalendarDays aria-hidden="true" size={18} />,
    },
    {
      label: 'Average compliance score',
      value:
        kpis?.average_compliance_score === null || !kpis
          ? '—'
          : `${kpis.average_compliance_score.toFixed(0)}%`,
      detail: 'Current recorded checks',
      values: complianceDistribution,
      labelForSpark: 'Compliance scores across scored content items',
      trend: null,
      icon: <CheckCircle2 aria-hidden="true" size={18} />,
      variant: 'success' as const,
    },
    {
      label: 'Published items with failing checks',
      value: kpis ? kpis.published_items_with_failing_checks.toLocaleString() : '—',
      detail:
        kpis?.published_items_with_failing_checks === 0
          ? 'No published items flagged'
          : 'Review flagged items',
      values: failingDistribution,
      labelForSpark: 'Failed compliance checks per published content item',
      trend: null,
      icon: <ShieldAlert aria-hidden="true" size={18} />,
      variant: kpis?.published_items_with_failing_checks === 0 ? ('success' as const) : ('danger' as const),
    },
  ];

  const channelHasData = channels.length > 0;
  const scorecardRows = scorecard.map((row) => {
    const attributed = lookup.get(row.content_id);
    return {
      ...row,
      cost_spent: attributed?.cost_spent ?? 0,
      cost_per_booking: attributed?.cost_per_booking ?? null,
      best_value: row.content_id === bestValueId,
    };
  });

  return (
    <TooltipProvider>
      <div className="space-y-8">
        <header className="flex flex-col gap-5 border-b pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-primary">Overview</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Analytics dashboard</h1>
              <Badge variant="warning">Demo data only</Badge>
            </div>
            <p className="mt-2 text-muted-foreground">Content engagement, consent records, and compliance checks.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <nav aria-label="Dashboard date range" className="inline-flex min-h-10 items-center gap-1 rounded-md bg-muted p-1">
              {([7, 30, 90] as const).map((range) => (
                <Link
                  aria-current={days === range ? 'page' : undefined}
                  className={`rounded px-3 py-1.5 text-sm font-medium no-underline ${
                    days === range
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                  href={`/admin?days=${range}`}
                  key={range}
                >
                  {range} days
                </Link>
              ))}
            </nav>
            <div className="flex items-center gap-2 text-xs text-muted-foreground" aria-live="polite">
              <Clock3 aria-hidden="true" size={14} />
              <span>Updated {secondsAgo} seconds ago</span>
            </div>
            <Button
              aria-label="Refresh dashboard data"
              disabled={anyFetching}
              onClick={refreshDashboard}
              variant="outline"
            >
              <RefreshCw aria-hidden="true" className={anyFetching ? 'animate-spin' : ''} size={16} />
              Refresh
            </Button>
          </div>
        </header>

        {refreshError ? (
          <p className="text-sm text-destructive" role="status">
            One or more dashboard sections could not be refreshed.
          </p>
        ) : null}

        <section aria-label="Key performance indicators">
          {kpisQuery.isPending && !kpis ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 8 }, (_, index) => <Skeleton className="h-36 w-full" key={index} />)}
            </div>
          ) : kpisQuery.isError && !kpis ? (
            <ErrorState
              action={<Button onClick={() => void kpisQuery.refetch()} variant="outline">Retry</Button>}
              description="Dashboard metrics could not be loaded. Retry when the demo database is ready."
            />
          ) : !kpis ? (
            <EmptyState title="No KPI data" description="No dashboard metrics are available yet." />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {metricSpecs.map((metric) => (
                <KpiCard
                  detail={metric.detail}
                  icon={metric.icon}
                  key={metric.label}
                  label={metric.label}
                  sparklineLabel={metric.labelForSpark}
                  trend={metric.trend}
                  value={metric.value}
                  values={metric.values}
                  variant={metric.variant}
                />
              ))}
            </div>
          )}
        </section>

        <section aria-label="Growth and funnel" className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)]">
          <Panel title="Growth" description={`Visits, consent-required signups, and bookings over ${days} days`}>
            {QueryState({
              pending: seriesQuery.isPending && !seriesQuery.data,
              error: seriesQuery.isError && !seriesQuery.data,
              empty: !series.length,
              emptyTitle: 'No growth activity',
            }) ?? <DashboardCharts data={series} kind="growth" />}
          </Panel>
          <Panel title="Acquisition funnel" description={`Activity in the last ${days} days`}>
            {kpisQuery.isPending && !kpis ? (
              <Skeleton className="h-64 w-full" />
            ) : kpisQuery.isError && !kpis ? (
              <ErrorState
                action={<Button onClick={() => void kpisQuery.refetch()} variant="outline">Retry</Button>}
                description="Funnel metrics could not be loaded. Retry when the demo database is ready."
              />
            ) : kpis ? (
              <FunnelVisual kpis={kpis} />
            ) : (
              <EmptyState title="No funnel data" description="No funnel metrics are available yet." />
            )}
          </Panel>
        </section>

        <section aria-label="Channel insight" className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(18rem,1fr)]">
          <Panel
            title="Channel insight"
            description="Bookings use the selected date range; attributed cost per booking uses all-time funnel costs."
          >
            {QueryState({
              pending: channelsQuery.isPending && !channelsQuery.data,
              error: channelsQuery.isError && !channelsQuery.data,
              empty: !channelHasData,
              emptyTitle: 'No channel activity',
            }) ?? <DashboardCharts channelData={channelChartRows} kind="channels" />}
          </Panel>
          <Panel title="What stands out" description="Auto-generated from the selected range">
            <div className="flex min-h-48 flex-col justify-center">
              <Badge className="w-fit" variant="secondary">Channel observation</Badge>
              <p className="mt-4 text-lg font-medium leading-7">{channelInsight(channels)}</p>
              <p className="mt-3 text-sm text-muted-foreground">
                Counts describe prototype activity only; they do not represent health outcomes.
              </p>
            </div>
          </Panel>
        </section>

        <section aria-labelledby="compliance-heading" className="space-y-5">
          <div>
            <h2 className="font-display text-2xl font-bold" id="compliance-heading">Compliance centre</h2>
            <p className="mt-1 text-sm text-muted-foreground">Recorded checks are workflow signals, not clinical endorsement.</p>
          </div>
          <div className="grid gap-5 lg:grid-cols-[minmax(16rem,0.8fr)_minmax(0,1.4fr)]">
            <Panel title="Overall compliance" description="Average result across recorded checks">
              {QueryState({
                pending: kpisQuery.isPending && !kpis,
                error: kpisQuery.isError && !kpis,
                empty: kpis?.average_compliance_score === null || !kpis,
                emptyTitle: 'No compliance checks',
              }) ?? <DashboardCharts score={kpis?.average_compliance_score ?? null} kind="gauge" />}
            </Panel>
            <Panel title="Per-item compliance score" description="Green ≥90%, amber 70–89%, red <70%; unscored items are labelled">
              {QueryState({
                pending: scorecardQuery.isPending && !scorecardQuery.data,
                error: scorecardQuery.isError && !scorecardQuery.data,
                empty: scorecard.length === 0,
                emptyTitle: 'No content scores',
              }) ?? <ScoreBars rows={scorecard} />}
            </Panel>
          </div>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)]">
            <Panel title="Rule × content matrix" description="Text labels show each result; color is supplementary. Scroll horizontally on small screens.">
              {QueryState({
                pending: matrixQuery.isPending && !matrixQuery.data,
                error: matrixQuery.isError && !matrixQuery.data,
                empty: matrix.length === 0,
                emptyTitle: 'No rule checks',
              }) ?? <RuleHeatmap matrix={matrix} scorecard={scorecard} />}
            </Panel>
            <Panel title="Pass rate by rule" description="Pass rates for checks recorded in the selected range">
              {QueryState({
                pending: matrixQuery.isPending && !matrixQuery.data,
                error: matrixQuery.isError && !matrixQuery.data,
                empty: ruleRates.length === 0,
                emptyTitle: 'No rule rates',
              }) ?? <RuleRates rates={ruleRates} />}
            </Panel>
          </div>
          <Panel title="At risk" description="Drafts with recorded failed compliance checks">
            {QueryState({
              pending: scorecardQuery.isPending && !scorecardQuery.data,
              error: scorecardQuery.isError && !scorecardQuery.data,
              empty: blockedDrafts.length === 0,
              emptyTitle: 'No blocked drafts',
            }) ?? <AtRiskList drafts={blockedDrafts} matrix={matrix} />}
          </Panel>
        </section>

        <section aria-labelledby="audit-heading" className="space-y-5">
          <div>
            <h2 className="font-display text-2xl font-bold" id="audit-heading">Consent and audit</h2>
            <p className="mt-1 text-sm text-muted-foreground">Each stored demo lead requires consent.</p>
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="Consent records over time" description={`Consent-required leads in the last ${days} days`}>
              {QueryState({
                pending: seriesQuery.isPending && !seriesQuery.data,
                error: seriesQuery.isError && !seriesQuery.data,
                empty: !series.some((row) => row.leads > 0),
                emptyTitle: 'No consent records',
              }) ?? <DashboardCharts data={series} kind="consent" />}
            </Panel>
            <Panel title="Audit events by action" description={`Actions recorded in the last ${days} days`}>
              {QueryState({
                pending: auditQuery.isPending && !auditQuery.data,
                error: auditQuery.isError && !auditQuery.data,
                empty: actionCounts.length === 0,
                emptyTitle: 'No audit events',
              }) ?? <DashboardCharts actionData={actionCounts} kind="audit" />}
            </Panel>
          </div>
          <Panel title="Recent activity" description="Latest 20 audit events in the selected range">
            {QueryState({
              pending: auditQuery.isPending && !audit,
              error: auditQuery.isError && !audit,
              empty: !audit?.latest.length,
              emptyTitle: 'No recent activity',
            }) ?? <ActivityFeed events={audit?.latest ?? []} />}
          </Panel>
        </section>

        <section aria-labelledby="scorecard-heading">
          <div className="mb-4">
            <h2 className="font-display text-2xl font-bold" id="scorecard-heading">Content scorecard</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Activity columns use the selected range. Cost and best-value calculations use all-time attributed funnel data.
            </p>
          </div>
          {QueryState({
            pending: scorecardQuery.isPending && !scorecardQuery.data,
            error: scorecardQuery.isError && !scorecardQuery.data,
            empty: scorecardRows.length === 0,
            emptyTitle: 'No content in the scorecard',
          }) ?? <ContentScorecardTable rows={scorecardRows} />}
        </section>
      </div>
    </TooltipProvider>
  );
}

function FunnelVisual({ kpis }: { kpis: DashboardKpis }) {
  const steps = [
    { label: 'Visits', value: kpis.visits, color: 'bg-chart-1' },
    { label: 'Signups', value: kpis.leads, color: 'bg-chart-2' },
    { label: 'Bookings', value: kpis.bookings, color: 'bg-chart-3' },
  ];
  const max = Math.max(1, ...steps.map((step) => step.value));

  return (
    <ol aria-label="Visits to signups to bookings funnel" className="space-y-5 py-3">
      {steps.map((step, index) => (
        <li key={step.label}>
          <div className="mb-2 flex items-center justify-between gap-2 text-sm">
            <span className="font-medium">{step.label}</span>
            <span className="tabular-nums text-muted-foreground">{step.value.toLocaleString()}</span>
          </div>
          <div
            aria-label={`${step.label}: ${step.value}`}
            className="h-3 overflow-hidden rounded-full bg-muted"
            role="img"
          >
            <div
              className={`h-full rounded-full ${step.color}`}
              style={{ width: `${Math.max(step.value > 0 ? 2 : 0, (step.value / max) * 100)}%` }}
            />
          </div>
          {index < steps.length - 1 ? (
            <p className="mt-1 text-right text-xs text-muted-foreground">
              {step.value > 0
                ? `${((steps[index + 1].value / step.value) * 100).toFixed(1)}% to next step`
                : 'Rate unavailable'}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function ScoreBars({ rows }: { rows: ContentScorecardRow[] }) {
  return (
    <ul className="grid gap-4">
      {rows.map((row) => {
        const score = row.compliance_score;
        const color =
          score === null
            ? 'bg-muted-foreground'
            : score >= 90
              ? 'bg-success'
              : score >= 70
                ? 'bg-warning'
                : 'bg-destructive';
        const text =
          score === null
            ? 'Not checked'
            : score >= 90
              ? 'Pass range'
              : score >= 70
                ? 'Review range'
                : 'Low score';
        return (
          <li key={row.content_id}>
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="max-w-[75%] truncate font-medium">{row.title}</span>
              <span className="font-semibold tabular-nums">
                {score === null ? text : `${score.toFixed(0)}% · ${text}`}
              </span>
            </div>
            <div aria-label={`${row.title}: ${score === null ? text : `${score.toFixed(0)} percent, ${text}`}`} className="h-2.5 rounded-full bg-muted" role="img">
              <div className={`h-full rounded-full ${color}`} style={{ width: `${score ?? 0}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// The scrollable matrix needs keyboard focus so users can scroll it without a pointer.
/* eslint-disable jsx-a11y/no-noninteractive-tabindex */
function RuleHeatmap({
  matrix,
  scorecard,
}: {
  matrix: RuleMatrixRow[];
  scorecard: ContentScorecardRow[];
}) {
  const rules = [...new Set(matrix.map((row) => row.rule))].sort((a, b) => a.localeCompare(b));
  const content = scorecard.filter((item) => rules.some((rule) => matrix.some((entry) => entry.content_id === item.content_id && entry.rule === rule)));
  const checks = new Map(matrix.map((row) => [`${row.content_id}:${row.rule}`, row.passed]));
  if (rules.length === 0 || content.length === 0) {
    return <EmptyState title="No rule matrix" description="No rule and content combinations were returned." />;
  }

  return (
    <div
      aria-label="Rule by content compliance matrix"
      className="heatmap-scroll"
      role="region"
      tabIndex={0}
    >
      <div
        className="min-w-max"
        style={{ display: 'grid', gridTemplateColumns: `minmax(12rem, 1.3fr) repeat(${rules.length}, minmax(6.5rem, 1fr))` }}
      >
        <div className="sticky left-0 z-10 border-b bg-card p-3 text-sm font-semibold">Content</div>
        {rules.map((rule) => (
          <div className="border-b p-3 text-xs font-semibold" key={rule}>{rule}</div>
        ))}
        {content.map((item) => (
          <div className="contents" key={item.content_id}>
            <div className="sticky left-0 z-10 border-b bg-card p-3 text-sm">
              <span className="block max-w-48 truncate">{item.title}</span>
              <span className="text-xs text-muted-foreground">{item.status}</span>
            </div>
            {rules.map((rule) => {
              const value = checks.get(`${item.content_id}:${rule}`);
              const label = value === true ? 'Pass' : value === false ? 'Fail' : 'Not checked';
              const styles =
                value === true
                  ? 'border-success/30 bg-success/10 text-success'
                  : value === false
                    ? 'border-destructive/30 bg-destructive/10 text-destructive'
                    : 'border-border bg-muted text-muted-foreground';
              return (
                <div className="border-b p-2" key={`${item.content_id}:${rule}`}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span
                        aria-label={`${item.title}, ${rule}: ${label}`}
                        className={`inline-flex min-h-9 w-full items-center justify-center rounded-md border text-xs font-semibold ${styles}`}
                      >
                        {label}
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>{item.title} · {rule}: {label}</TooltipContent>
                  </Tooltip>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
/* eslint-enable jsx-a11y/no-noninteractive-tabindex */

function RuleRates({ rates }: { rates: Array<[string, number]> }) {
  return (
    <ul className="grid gap-4">
      {rates.map(([rule, rate]) => {
        const color = rate >= 90 ? 'bg-success' : rate >= 70 ? 'bg-warning' : 'bg-destructive';
        return (
          <li key={rule}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span>{rule}</span>
              <span className="font-semibold tabular-nums">{rate.toFixed(0)}%</span>
            </div>
            <div aria-label={`${rule}: ${rate.toFixed(0)} percent pass rate`} className="h-2 rounded-full bg-muted" role="img">
              <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, rate))}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function AtRiskList({ drafts, matrix }: { drafts: ContentScorecardRow[]; matrix: RuleMatrixRow[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {drafts.map((draft) => {
        const failed = matrix
          .filter((row) => row.content_id === draft.content_id && row.passed === false)
          .map((row) => row.rule);
        return (
          <li className="rounded-lg border border-warning/40 bg-warning/5 p-4" key={draft.content_id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{draft.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {failed.length ? `Failed: ${failed.join(', ')}` : `${draft.failed_checks} failed check(s)`}
                </p>
              </div>
              <Badge variant="warning">Draft</Badge>
            </div>
            <Link
              className="mt-3 inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4"
              href={`/admin/compliance/${draft.content_id}`}
            >
              Fix checks <ArrowUpRight aria-hidden="true" size={14} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function ActivityFeed({ events }: { events: AuditSummary['latest'] }) {
  return (
    <ol className="divide-y">
      {events.map((event) => (
        <li className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0" key={event.id}>
          <div className="min-w-0">
            <p className="font-medium">
              {event.action} · {event.table_name}
            </p>
            <p className="text-sm text-muted-foreground">Record {event.record_id}</p>
            {event.details ? <p className="mt-1 break-words text-xs text-muted-foreground">{event.details}</p> : null}
          </div>
          <time className="shrink-0 text-xs text-muted-foreground" dateTime={event.changed_at}>
            {new Date(event.changed_at).toLocaleString()}
          </time>
        </li>
      ))}
    </ol>
  );
}

type ScorecardDisplayRow = ContentScorecardRow & {
  cost_spent: number;
  cost_per_booking: number | null;
  best_value: boolean;
};

const scorecardFeatures = tableFeatures({
  columnVisibilityFeature,
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
});

const scorecardColumns: ColumnDef<typeof scorecardFeatures, ScorecardDisplayRow>[] = [
  {
    id: 'title',
    accessorFn: (row) => row.title,
    header: 'Content',
    cell: ({ row }) => (
      <span className="inline-flex items-center gap-2">
        {row.original.title}
        {row.original.best_value ? <Badge variant="success">Best value</Badge> : null}
      </span>
    ),
  },
  { id: 'type', accessorFn: (row) => row.type, header: 'Type' },
  {
    id: 'status',
    accessorFn: (row) => row.status,
    header: 'Status',
    cell: ({ row }) => (
      <Badge variant={row.original.status === 'Published' ? 'success' : 'secondary'}>
        {row.original.status}
      </Badge>
    ),
  },
  { id: 'visits', accessorFn: (row) => row.visits, header: 'Visits' },
  { id: 'leads', accessorFn: (row) => row.leads, header: 'Signups' },
  { id: 'bookings', accessorFn: (row) => row.bookings, header: 'Bookings' },
  {
    id: 'cost_spent',
    accessorFn: (row) => row.cost_spent,
    header: 'Cost',
    cell: ({ row }) => formatCurrency(row.original.cost_spent),
  },
  {
    id: 'cost_per_booking',
    accessorFn: (row) => row.cost_per_booking,
    header: 'Cost / booking',
    cell: ({ row }) => formatCurrency(row.original.cost_per_booking),
  },
  {
    id: 'compliance_score',
    accessorFn: (row) => row.compliance_score,
    header: 'Compliance',
    cell: ({ row }) =>
      row.original.compliance_score === null
        ? 'Not checked'
        : `${row.original.compliance_score.toFixed(0)}%`,
  },
  {
    id: 'best_value',
    accessorFn: (row) => row.best_value,
    header: 'Value flag',
    cell: ({ row }) => (row.original.best_value ? 'Best value' : '—'),
  },
];

function ContentScorecardTable({ rows }: { rows: ScorecardDisplayRow[] }) {
  const [filter, setFilter] = useState('');
  const filteredRows = useMemo(() => {
    const search = filter.trim().toLocaleLowerCase();
    if (!search) return rows;
    return rows.filter((row) =>
      [row.title, row.type, row.status, row.slug].join(' ').toLocaleLowerCase().includes(search),
    );
  }, [filter, rows]);
  const table = useTable({
    features: scorecardFeatures,
    columns: scorecardColumns,
    data: filteredRows,
    initialState: { pagination: { pageIndex: 0, pageSize: 8 } },
  });
  const visibleColumns = table.getVisibleLeafColumns();
  const sortedRows = table.getSortedRowModel().rows;

  function exportCsv() {
    const escape = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const csv = [
      visibleColumns.map((column) => escape(String(column.columnDef.header ?? column.id))).join(','),
      ...sortedRows.map((row) =>
        visibleColumns
          .map((column) => {
            const value = row.getValue(column.id);
            return escape(
              column.id === 'cost_spent' || column.id === 'cost_per_booking'
                ? formatCurrency(typeof value === 'number' ? value : null)
                : column.id === 'compliance_score'
                  ? typeof value === 'number'
                    ? `${value.toFixed(0)}%`
                    : 'Not checked'
                  : column.id === 'best_value'
                    ? value
                      ? 'Best value'
                      : ''
                    : String(value ?? ''),
            );
          })
          .join(','),
      ),
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'content-scorecard.csv';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <label className="w-full max-w-sm">
          Filter scorecard
          <input
            aria-label="Filter scorecard"
            className="w-full"
            onChange={(event) => {
              setFilter(event.target.value);
              table.setPageIndex(0);
            }}
            placeholder="Search title, type, status, or slug"
            type="search"
            value={filter}
          />
        </label>
        <p className="text-xs text-muted-foreground">
          Best value compares all-time bookings per cost for items scoring ≥90%.
        </p>
      </div>

      <div className="my-4 flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold">Show columns</span>
        {table.getAllLeafColumns().map((column) => (
          <label className="inline-flex items-center gap-1.5 text-xs font-normal" key={column.id}>
            <input
              aria-label={`Show ${String(column.columnDef.header ?? column.id)} column`}
              checked={column.getIsVisible()}
              onChange={column.getToggleVisibilityHandler()}
              type="checkbox"
            />
            {String(column.columnDef.header ?? column.id)}
          </label>
        ))}
        <Button className="ml-auto" onClick={exportCsv} size="sm" variant="outline">
          <Download aria-hidden="true" size={15} /> Export CSV
        </Button>
      </div>

      <div className="w-full overflow-x-auto rounded-lg border">
        <table className="min-w-[900px] w-full border-collapse text-sm">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const label =
                    typeof header.column.columnDef.header === 'string'
                      ? header.column.columnDef.header
                      : header.column.id;
                  return (
                    <th
                      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}
                      className="h-11 whitespace-nowrap px-4 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                      key={header.id}
                      scope="col"
                    >
                      {header.isPlaceholder ? null : (
                        <button
                          aria-label={`Sort by ${label}${sorted ? `, currently ${sorted === 'asc' ? 'ascending' : 'descending'}` : ''}`}
                          className="inline-flex min-h-9 items-center gap-1 rounded px-1 text-inherit hover:text-foreground"
                          onClick={header.column.getToggleSortingHandler()}
                          type="button"
                        >
                          <table.FlexRender header={header} />
                          {sorted ? <span aria-hidden="true">{sorted === 'asc' ? '↑' : '↓'}</span> : null}
                        </button>
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <tr className="border-t hover:bg-muted/50" key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <td className="whitespace-nowrap px-4 py-3" key={cell.id}>
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td className="p-8 text-center text-muted-foreground" colSpan={visibleColumns.length}>
                  No scorecard rows match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between gap-4 text-sm">
        <span className="text-muted-foreground">
          {table.getRowCount()} items · Page {table.state.pagination.pageIndex + 1} of {table.getPageCount()}
        </span>
        <div className="flex gap-2">
          <Button disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()} variant="outline">
            Previous
          </Button>
          <Button disabled={!table.getCanNextPage()} onClick={() => table.nextPage()} variant="outline">
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
