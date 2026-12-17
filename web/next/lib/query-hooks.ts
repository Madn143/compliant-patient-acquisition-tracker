'use client';

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import type {
  AnalyticsDays,
  AuditRow,
  Booking,
  ComplianceCheck,
  Content,
  ContentScorecardRow,
  CreateBookingInput,
  CreateContentInput,
  CreateLeadInput,
  CreateVisitInput,
  DashboardKpis,
  Id,
  Lead,
  SaveComplianceChecksInput,
  Slug,
  TimeSeriesRow,
  UpdateContentInput,
} from '@cpat/shared';
import { toast } from '../components/ui/toast';
import { revalidatePublicContent } from '../app/admin/actions';
import { getApiClient } from './api';
import { queryKeys } from './query-keys';

export { queryKeys } from './query-keys';

export function useKpis(days: AnalyticsDays = 90) {
  return useQuery({
    queryKey: queryKeys.analytics.kpisFor(days),
    queryFn: () => getApiClient().getAnalyticsKpis(days),
  });
}

export function useTimeSeries(days: AnalyticsDays = 90) {
  return useQuery({
    queryKey: queryKeys.analytics.timeSeriesFor(days),
    queryFn: () => getApiClient().getTimeSeries(days),
  });
}

export function useChannels(days: AnalyticsDays = 90) {
  return useQuery({
    queryKey: queryKeys.analytics.channelsFor(days),
    queryFn: () => getApiClient().getChannelPerformance(days),
  });
}

export function useScorecard(days: AnalyticsDays = 90) {
  return useQuery({
    queryKey: queryKeys.analytics.scorecardFor(days),
    queryFn: () => getApiClient().getContentScorecard(days),
  });
}

export function useRuleMatrix(days: AnalyticsDays = 90) {
  return useQuery({
    queryKey: queryKeys.analytics.ruleMatrixFor(days),
    queryFn: () => getApiClient().getRuleMatrix(days),
  });
}

export function useAuditSummary(days: AnalyticsDays = 90) {
  return useQuery({
    queryKey: queryKeys.analytics.auditSummaryFor(days),
    queryFn: () => getApiClient().getAuditSummary(days),
  });
}

export function useFunnel() {
  return useQuery({
    queryKey: queryKeys.analytics.funnel,
    queryFn: () => getApiClient().getFunnel(),
  });
}

export function useContentList() {
  return useQuery({
    queryKey: queryKeys.content.list,
    queryFn: () => getApiClient().listContent(),
  });
}

export function usePublishedSlugs() {
  return useQuery({
    queryKey: queryKeys.content.slugs,
    queryFn: () => getApiClient().listPublishedSlugs(),
  });
}

export function useContentBySlug(slug: Slug) {
  return useQuery({
    queryKey: queryKeys.content.slug(slug),
    queryFn: () => getApiClient().getContentBySlug(slug),
  });
}

export function useContentCompliance(id: Id, enabled = true) {
  return useQuery({
    queryKey: queryKeys.content.compliance(id),
    queryFn: () => getApiClient().getContentCompliance(id),
    enabled,
  });
}

export function useLeads() {
  return useQuery<Lead[]>({
    queryKey: queryKeys.admin.leads,
    queryFn: () => getApiClient().listLeads(),
  });
}

export function useBookings() {
  return useQuery<Booking[]>({
    queryKey: queryKeys.admin.bookings,
    queryFn: () => getApiClient().listBookings(),
  });
}

export function useAudit() {
  return useQuery<AuditRow[]>({
    queryKey: queryKeys.admin.audit,
    queryFn: () => getApiClient().getAudit(),
  });
}

type ActivityMetric = 'visits' | 'leads' | 'bookings';
type Snapshot = { key: QueryKey; value: unknown };
type OptimisticList<TInput> = {
  key: QueryKey;
  update: (input: TInput, current: unknown, now: string) => unknown;
};

function optimisticallyIncrementActivity(
  queryClient: ReturnType<typeof useQueryClient>,
  metric: ActivityMetric,
  contentId?: Id,
): Snapshot[] {
  const snapshots: Snapshot[] = [];
  const today = new Date().toISOString().slice(0, 10);
  const kpis = queryClient.getQueriesData<DashboardKpis>({
    queryKey: queryKeys.analytics.kpis,
  });
  const series = queryClient.getQueriesData<TimeSeriesRow[]>({
    queryKey: queryKeys.analytics.timeSeries,
  });
  const scorecards = contentId
    ? queryClient.getQueriesData<ContentScorecardRow[]>({
        queryKey: queryKeys.analytics.scorecard,
      })
    : [];

  for (const [key, value] of kpis) {
    if (!value) continue;
    snapshots.push({ key, value });
    queryClient.setQueryData<DashboardKpis>(key, { ...value, [metric]: value[metric] + 1 });
  }

  for (const [key, value] of series) {
    if (!value) continue;
    snapshots.push({ key, value });
    queryClient.setQueryData<TimeSeriesRow[]>(
      key,
      value.map((row) =>
        row.activity_date === today ? { ...row, [metric]: row[metric] + 1 } : row,
      ),
    );
  }

  for (const [key, value] of scorecards) {
    if (!value) continue;
    snapshots.push({ key, value });
    queryClient.setQueryData<ContentScorecardRow[]>(
      key,
      value.map((row) =>
        row.content_id === contentId ? { ...row, [metric]: row[metric] + 1 } : row,
      ),
    );
  }

  return snapshots;
}

function restoreSnapshots(queryClient: ReturnType<typeof useQueryClient>, snapshots: Snapshot[]) {
  for (const snapshot of snapshots) {
    if (snapshot.value === undefined) queryClient.removeQueries({ queryKey: snapshot.key, exact: true });
    else queryClient.setQueryData(snapshot.key, snapshot.value);
  }
}

function invalidateActivity(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.leads }),
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.bookings }),
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.audit }),
  ]);
}

function mutationErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message.trim() ? error.message : fallback;
}

async function revalidatePublicContentTags() {
  try {
    await revalidatePublicContent();
  } catch {
    toast.error('The public content cache could not be refreshed.');
  }
}

export function useCreateContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateContentInput) => getApiClient().createContent(input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.content.list });
      const previous = queryClient.getQueryData<Content[]>(queryKeys.content.list);
      const optimisticId = -Date.now();
      const item: Content = {
        id: optimisticId,
        title: input.title,
        type: input.type,
        author_doctor: input.author_doctor,
        slug: input.slug ?? `pending-${Math.abs(optimisticId)}`,
        summary: input.summary ?? '',
        body: input.body ?? '',
        category: input.category ?? 'General Health',
        tags: input.tags ?? '',
        reading_minutes: input.reading_minutes ?? 1,
        reviewed_by: input.reviewed_by ?? 'Dr. A. Demo',
        last_reviewed: input.last_reviewed ?? null,
        disclaimer_included: false,
        status: 'Draft',
        publish_date: null,
        cost_spent: input.cost_spent ?? 0,
      };
      queryClient.setQueryData<Content[]>(queryKeys.content.list, (rows = []) => [item, ...rows]);
      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.content.list, context.previous);
      else queryClient.removeQueries({ queryKey: queryKeys.content.list });
      toast.error(mutationErrorMessage(error, 'The demo draft could not be created.'));
    },
    onSuccess: async () => {
      toast.success('Demo draft created.');
      await revalidatePublicContentTags();
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.content.list }),
        invalidateActivity(queryClient),
      ]);
    },
  });
}

export function useUpdateContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: Id; input: UpdateContentInput }) =>
      getApiClient().updateContent(id, input),
    onMutate: async ({ id, input }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.content.list });
      const previous = queryClient.getQueryData<Content[]>(queryKeys.content.list);
      queryClient.setQueryData<Content[]>(queryKeys.content.list, (rows) =>
        rows?.map((row) => (row.id === id ? { ...row, ...input } : row)),
      );
      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.content.list, context.previous);
      else queryClient.removeQueries({ queryKey: queryKeys.content.list });
      toast.error(mutationErrorMessage(error, 'The demo draft could not be updated.'));
    },
    onSuccess: async () => {
      toast.success('Demo draft updated.');
      await revalidatePublicContentTags();
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.content.list }),
        invalidateActivity(queryClient),
      ]);
    },
  });
}

export function usePublishContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: Id) => getApiClient().publishContent(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.content.list });
      const previous = queryClient.getQueryData<Content[]>(queryKeys.content.list);
      const publishDate = new Date().toISOString().slice(0, 10);
      queryClient.setQueryData<Content[]>(queryKeys.content.list, (rows) =>
        rows?.map((row) => (row.id === id ? { ...row, status: 'Published', publish_date: publishDate } : row)),
      );
      return { previous };
    },
    onError: (error, _id, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.content.list, context.previous);
      else queryClient.removeQueries({ queryKey: queryKeys.content.list });
      toast.error(mutationErrorMessage(error, 'The demo content could not be published.'));
    },
    onSuccess: async () => {
      toast.success('Demo content published.');
      await revalidatePublicContentTags();
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.content.list }),
        queryClient.invalidateQueries({ queryKey: queryKeys.content.slugs }),
        queryClient.invalidateQueries({ queryKey: queryKeys.content.slugPrefix }),
        invalidateActivity(queryClient),
      ]);
    },
  });
}

export function useSaveContentCompliance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, checks }: { id: Id; checks: SaveComplianceChecksInput }) =>
      getApiClient().saveContentCompliance(id, checks),
    onMutate: async ({ id, checks }) => {
      const queryKey = queryKeys.content.compliance(id);
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<ComplianceCheck[]>(queryKey);
      const changedRules = new Set(checks.map((check) => check.rule));
      const updates = checks.map((check, index) => ({
        id: previous?.find((row) => row.rule === check.rule)?.id ?? -(index + 1),
        content_id: id,
        ...check,
        checked_at: new Date().toISOString(),
      }));
      queryClient.setQueryData<ComplianceCheck[]>(queryKey, [
        ...(previous ?? []).filter((row) => !changedRules.has(row.rule)),
        ...updates,
      ]);
      return { queryKey, previous };
    },
    onError: (error, _input, context) => {
      if (!context) return;
      if (context.previous) queryClient.setQueryData(context.queryKey, context.previous);
      else queryClient.removeQueries({ queryKey: context.queryKey });
      toast.error(mutationErrorMessage(error, 'The demo checklist could not be saved.'));
    },
    onSuccess: async () => {
      toast.success('Demo checklist saved.');
      await revalidatePublicContentTags();
    },
    onSettled: async (_result, _error, input) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.content.compliance(input.id) });
      await invalidateActivity(queryClient);
    },
  });
}

function useActivityMutation<TInput>(
  metric: ActivityMetric,
  mutate: (input: TInput) => Promise<unknown>,
  contentIdFromInput?: (input: TInput) => Id | undefined,
  successMessage = 'Demo activity recorded.',
  optimisticList?: OptimisticList<TInput>,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: mutate,
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.analytics.all });
      const snapshots = optimisticallyIncrementActivity(queryClient, metric, contentIdFromInput?.(input));
      if (optimisticList) {
        await queryClient.cancelQueries({ queryKey: optimisticList.key });
        const previous = queryClient.getQueryData(optimisticList.key);
        snapshots.push({ key: optimisticList.key, value: previous });
        queryClient.setQueryData(
          optimisticList.key,
          optimisticList.update(input, previous, new Date().toISOString()),
        );
      }
      return snapshots;
    },
    onError: (error, _input, snapshots) => {
      if (snapshots) restoreSnapshots(queryClient, snapshots);
      toast.error(mutationErrorMessage(error, 'The demo activity could not be recorded.'));
    },
    onSuccess: async () => {
      toast.success(successMessage);
      await revalidatePublicContentTags();
    },
    onSettled: async () => {
      await invalidateActivity(queryClient);
    },
  });
}

export function useLogVisit() {
  return useActivityMutation<CreateVisitInput>(
    'visits',
    (input) => getApiClient().logVisit(input),
    (input) => input.content_id,
    'Demo visit recorded.',
  );
}

export function useCreateLead() {
  return useActivityMutation<CreateLeadInput>(
    'leads',
    (input) => getApiClient().createLead(input),
    (input) => input.content_id,
    'Demo lead captured with consent.',
    {
      key: queryKeys.admin.leads,
      update: (input, current, now) => {
        const rows = Array.isArray(current) ? current as Lead[] : [];
        return [
          {
            id: -Date.now(),
            content_id: input.content_id,
            name: input.name,
            email: input.email,
            consent_given: input.consent_given,
            consent_date: now,
            created_at: now,
          },
          ...rows,
        ];
      },
    },
  );
}

export function useCreateBooking() {
  return useActivityMutation<CreateBookingInput>(
    'bookings',
    (input) => getApiClient().createBooking(input),
    undefined,
    'Demo booking recorded.',
    {
      key: queryKeys.admin.bookings,
      update: (input, current, now) => {
        const rows = Array.isArray(current) ? current as Booking[] : [];
        return [{ id: -Date.now(), lead_id: input.lead_id, booking_date: now }, ...rows];
      },
    },
  );
}
