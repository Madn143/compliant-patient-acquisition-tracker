import type {
  AuditRow,
  Booking,
  ComplianceCheck,
  Content,
  CreateBookingInput,
  CreateContentInput,
  CreateLeadInput,
  CreateVisitInput,
  FunnelRow,
  Lead,
  SaveComplianceChecksInput,
  UpdateContentInput,
  Visit,
} from '@cpat/shared';

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT';
  body?: unknown;
  headers?: Record<string, string>;
};

type ApiErrorPayload = { error?: string };

export function createClient(baseUrl: string) {
  const base = baseUrl.replace(/\/$/, '');

  async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const response = await fetch(`${base}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });

    const payload = (await response.json()) as T & ApiErrorPayload;
    if (!response.ok) throw new Error(payload.error ?? 'Request failed');
    return payload;
  }

  return {
    request,
    health: () => request<{ status: 'ok'; demoDataOnly: true }>('/health'),
    listContent: () => request<Content[]>('/content'),
    createContent: (input: CreateContentInput) =>
      request<Content>('/content', { method: 'POST', body: input }),
    updateContent: (id: number, input: UpdateContentInput) =>
      request<Content>(`/content/${id}`, { method: 'PUT', body: input }),
    publishContent: (id: number) =>
      request<{ published: true }>(`/content/${id}/publish`, { method: 'POST' }),
    getContentCompliance: (id: number) => request<ComplianceCheck[]>(`/content/${id}/compliance`),
    saveContentCompliance: (id: number, input: SaveComplianceChecksInput) =>
      request<{ saved: number }>(`/content/${id}/compliance`, { method: 'PUT', body: input }),
    logVisit: (input: CreateVisitInput) =>
      request<Visit>('/visits', { method: 'POST', body: input }),
    createLead: (input: CreateLeadInput) =>
      request<Lead>('/leads', { method: 'POST', body: input }),
    listLeads: () => request<Lead[]>('/leads'),
    createBooking: (input: CreateBookingInput) =>
      request<Booking>('/bookings', { method: 'POST', body: input }),
    listBookings: () => request<Booking[]>('/bookings'),
    getFunnel: () => request<FunnelRow[]>('/analytics/funnel'),
    getAudit: () => request<AuditRow[]>('/audit'),
  };
}

export type ApiClient = ReturnType<typeof createClient>;
