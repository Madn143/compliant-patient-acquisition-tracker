import type {
  AnalyticsDays,
  AuditSummary,
  AuditRow,
  Booking,
  ChannelPerformanceRow,
  ComplianceCheck,
  Content,
  ContentScorecardRow,
  CreateBookingInput,
  CreateContentInput,
  CreateLeadInput,
  CreateVisitInput,
  DashboardKpis,
  FunnelRow,
  IdResult,
  Lead,
  PublishedSlugs,
  PublishReadiness,
  RuleMatrixRow,
  SaveComplianceChecksInput,
  Slug,
  TimeSeriesRow,
  UpdateContentInput,
  Visit,
} from '@cpat/shared';

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT';
  body?: unknown;
  headers?: Record<string, string>;
};

type ApiErrorPayload = { error?: string };

export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export function createClient(baseUrl: string, fetcher: typeof fetch = fetch) {
  const base = baseUrl.replace(/\/$/, '');

  async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const response = await fetcher(`${base}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });

    const payload = (await response.json()) as T & ApiErrorPayload;
    if (!response.ok) throw new ApiClientError(response.status, payload.error ?? 'Request failed');
    return payload;
  }

  return {
    request,
    health: () => request<{ status: 'ok'; demoDataOnly: true }>('/health'),
    listContent: () => request<Content[]>('/content'),
    createContent: (input: CreateContentInput) =>
      request<IdResult>('/content', { method: 'POST', body: input }),
    updateContent: (id: number, input: UpdateContentInput) =>
      request<{ updated: true }>(`/content/${id}`, { method: 'PUT', body: input }),
    publishContent: (id: number) =>
      request<{ published: true }>(`/content/${id}/publish`, { method: 'POST' }),
    getContentBySlug: (slug: Slug) =>
      request<Content>(`/content/slug/${encodeURIComponent(slug)}`),
    listPublishedSlugs: () => request<PublishedSlugs>('/content/slugs'),
    getContentCompliance: (id: number) => request<ComplianceCheck[]>(`/content/${id}/compliance`),
    getPublishReadiness: (id: number) =>
      request<PublishReadiness>(`/content/${id}/publish-readiness`),
    saveContentCompliance: (id: number, input: SaveComplianceChecksInput) =>
      request<{ saved: number }>(`/content/${id}/compliance`, { method: 'PUT', body: input }),
    logVisit: (input: CreateVisitInput) =>
      request<IdResult>('/visits', { method: 'POST', body: input }),
    createLead: (input: CreateLeadInput) =>
      request<IdResult>('/leads', { method: 'POST', body: input }),
    listLeads: () => request<Lead[]>('/leads'),
    createBooking: (input: CreateBookingInput) =>
      request<IdResult>('/bookings', { method: 'POST', body: input }),
    listBookings: () => request<Booking[]>('/bookings'),
    getFunnel: () => request<FunnelRow[]>('/analytics/funnel'),
    getAnalyticsKpis: (days: AnalyticsDays = 90) =>
      request<DashboardKpis>(`/analytics/kpis?days=${days}`),
    getTimeSeries: (days: AnalyticsDays = 90) =>
      request<TimeSeriesRow[]>(`/analytics/timeseries?days=${days}`),
    getChannelPerformance: (days: AnalyticsDays = 90) =>
      request<ChannelPerformanceRow[]>(`/analytics/channels?days=${days}`),
    getContentScorecard: (days: AnalyticsDays = 90) =>
      request<ContentScorecardRow[]>(`/analytics/scorecard?days=${days}`),
    getRuleMatrix: (days: AnalyticsDays = 90) =>
      request<RuleMatrixRow[]>(`/analytics/rule-matrix?days=${days}`),
    getAuditSummary: (days: AnalyticsDays = 90) =>
      request<AuditSummary>(`/analytics/audit-summary?days=${days}`),
    getAudit: () => request<AuditRow[]>('/audit'),
  };
}

export type ApiClient = ReturnType<typeof createClient>;
