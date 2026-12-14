import type { AnalyticsDays, Id, Slug } from '@cpat/shared';

export const queryKeys = {
  content: {
    list: ['content', 'list'] as const,
    slugs: ['content', 'published-slugs'] as const,
    slugPrefix: ['content', 'published-slug'] as const,
    slug: (slug: Slug) => ['content', 'published-slug', slug] as const,
    compliance: (id: Id) => ['content', id, 'compliance'] as const,
  },
  admin: {
    leads: ['admin', 'leads'] as const,
    bookings: ['admin', 'bookings'] as const,
    audit: ['admin', 'audit'] as const,
  },
  analytics: {
    all: ['analytics'] as const,
    kpis: ['analytics', 'kpis'] as const,
    kpisFor: (days: AnalyticsDays) => ['analytics', 'kpis', days] as const,
    timeSeries: ['analytics', 'timeseries'] as const,
    timeSeriesFor: (days: AnalyticsDays) => ['analytics', 'timeseries', days] as const,
    channels: ['analytics', 'channels'] as const,
    channelsFor: (days: AnalyticsDays) => ['analytics', 'channels', days] as const,
    scorecard: ['analytics', 'scorecard'] as const,
    scorecardFor: (days: AnalyticsDays) => ['analytics', 'scorecard', days] as const,
    ruleMatrix: ['analytics', 'rule-matrix'] as const,
    ruleMatrixFor: (days: AnalyticsDays) => ['analytics', 'rule-matrix', days] as const,
    auditSummary: ['analytics', 'audit-summary'] as const,
    auditSummaryFor: (days: AnalyticsDays) => ['analytics', 'audit-summary', days] as const,
    funnel: ['analytics', 'funnel'] as const,
  },
};
