import { QueryClient, dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { cookies } from 'next/headers';
import { accessTokenCookie } from '../../lib/auth-cookie';
import type { AnalyticsDays } from '@cpat/shared';
import { AdminDashboard } from '../../components/admin-dashboard';
import { createServerApiClient } from '../../lib/server-api';
import { queryKeys } from '../../lib/query-keys';

type SearchParams = { days?: string | string[] };

function parseDays(value?: string | string[]): AnalyticsDays {
  const requested = Array.isArray(value) ? value[0] : value;
  if (requested === '7') return 7;
  if (requested === '30') return 30;
  return 90;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { days: selectedDays } = await searchParams;
  const days = parseDays(selectedDays);
  const accessToken = (await cookies()).get(accessTokenCookie)?.value;
  const api = createServerApiClient(accessToken);
  const queryClient = new QueryClient();

  const tasks: Array<{ name: string; run: () => Promise<unknown> }> = [
    {
      name: 'dashboard KPIs',
      run: () =>
        queryClient.fetchQuery({
          queryKey: queryKeys.analytics.kpisFor(days),
          queryFn: () => api.getAnalyticsKpis(days),
        }),
    },
    {
      name: 'dashboard time series',
      run: () =>
        queryClient.fetchQuery({
          queryKey: queryKeys.analytics.timeSeriesFor(days),
          queryFn: () => api.getTimeSeries(days),
        }),
    },
    {
      name: 'dashboard channels',
      run: () =>
        queryClient.fetchQuery({
          queryKey: queryKeys.analytics.channelsFor(days),
          queryFn: () => api.getChannelPerformance(days),
        }),
    },
    {
      name: 'dashboard scorecard',
      run: () =>
        queryClient.fetchQuery({
          queryKey: queryKeys.analytics.scorecardFor(days),
          queryFn: () => api.getContentScorecard(days),
        }),
    },
    {
      name: 'dashboard rule matrix',
      run: () =>
        queryClient.fetchQuery({
          queryKey: queryKeys.analytics.ruleMatrixFor(days),
          queryFn: () => api.getRuleMatrix(days),
        }),
    },
    {
      name: 'dashboard audit summary',
      run: () =>
        queryClient.fetchQuery({
          queryKey: queryKeys.analytics.auditSummaryFor(days),
          queryFn: () => api.getAuditSummary(days),
        }),
    },
    {
      name: 'dashboard content funnel',
      run: () =>
        queryClient.fetchQuery({
          queryKey: queryKeys.analytics.funnel,
          queryFn: () => api.getFunnel(),
        }),
    },
  ];

  await Promise.all(
    tasks.map(async ({ name, run }) => {
      try {
        await run();
      } catch (error) {
        console.error(`Unable to prefetch ${name}.`, error);
      }
    }),
  );

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <AdminDashboard days={days} />
    </HydrationBoundary>
  );
}
