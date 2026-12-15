'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { idSchema } from '@cpat/shared';
import { useContentCompliance, usePublishContent, useSaveContentCompliance } from '../../../../lib/query-hooks';
import { useAuthSession } from '../../../../components/auth-provider';
import { WriteAccessHint } from '../../../../components/write-access-hint';
import { getApiClient } from '../../../../lib/api';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
} from '../../../../components/ui';

const rules = [
  'No guaranteed results',
  'No patient data in ads',
  'Consent before contact',
  'No pay-per-referral',
  'No misleading testimonials',
  'Doctor-reviewed',
  'Disclaimer present',
  'No cold messaging without permission',
];

export default function CompliancePage() {
  const { role } = useAuthSession();
  const isAdmin = role === 'admin';
  const params = useParams<{ id: string }>();
  const parsedId = idSchema.safeParse(params.id);
  const id = parsedId.success ? parsedId.data : 1;
  const checksQuery = useContentCompliance(id, parsedId.success);
  const saveMutation = useSaveContentCompliance();
  const publishMutation = usePublishContent();
  const [passed, setPassed] = useState<Record<string, boolean>>({});
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [publishFailure, setPublishFailure] = useState('');
  const [published, setPublished] = useState(false);

  useEffect(() => {
    if (!checksQuery.data) return;
    const stored = new Map(checksQuery.data.map((check) => [check.rule, check.passed]));
    setPassed(Object.fromEntries(rules.map((rule) => [rule, stored.get(rule) ?? false])));
    setTouched(new Set(stored.keys()));
  }, [checksQuery.data]);

  const counts = useMemo(() => {
    const missing = rules.filter((rule) => !touched.has(rule)).length;
    const failing = rules.filter((rule) => touched.has(rule) && passed[rule] !== true).length;
    return { missing, failing, blocked: missing + failing };
  }, [passed, touched]);

  function saveChecks() {
    setPublishFailure('');
    saveMutation.mutate({
      id,
      checks: rules.map((rule) => ({ rule, passed: passed[rule] === true })),
    });
  }

  async function publish() {
    setPublishFailure('');
    setPublished(false);
    if (!isAdmin) {
      try {
        const checks = await getApiClient().getPublishReadiness(id);
        const issues = checks.map(({ rule, status }) => `${rule} (${status.toLowerCase()})`);
        setPublishFailure(
          issues.length
            ? `Blocked: ${issues.join(', ')}`
            : 'Ready: publishing is disabled in demo mode',
        );
      } catch (error) {
        setPublishFailure(error instanceof Error ? error.message : 'Readiness could not be checked.');
      }
      return;
    }
    publishMutation.mutate(id, {
      onError: (error) => setPublishFailure(error.message),
      onSuccess: () => setPublished(true),
    });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Compliance checklist"
        description={`Review all required checks for content item ${parsedId.success ? id : 'not found'}.`}
        actions={
          <Link
            className="inline-flex min-h-10 items-center rounded-md border border-input px-4 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            href="/admin/content"
          >
            Back to content
          </Link>
        }
      />

      {!parsedId.success ? (
        <ErrorState title="Invalid content ID" description="The compliance checklist URL is not valid." />
      ) : checksQuery.isPending ? (
        <Card><CardContent className="space-y-3 pt-6">
          <Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" />
        </CardContent></Card>
      ) : checksQuery.isError ? (
        <ErrorState
          title="Compliance checks could not be loaded"
          description="The content item may not exist, or the API could not be reached."
          action={<Button variant="outline" onClick={() => void checksQuery.refetch()}>Retry</Button>}
        />
      ) : (
        <>
          {checksQuery.data.length === 0 ? (
            <EmptyState title="No checks saved yet" description="Every required rule starts as missing and blocks publication." />
          ) : null}
          <div
            aria-live="polite"
            className={`rounded-lg border p-4 ${
              counts.blocked === 0
                ? 'border-success/40 bg-success/10 text-success'
                : 'border-warning/40 bg-warning/10 text-foreground'
            }`}
            role="status"
          >
            {counts.blocked === 0
              ? <strong>Ready to publish</strong>
              : <strong>Blocked: {counts.blocked} rules failing or missing</strong>}
            {counts.blocked > 0 ? (
              <span className="ml-2 text-sm">
                ({counts.failing} failing, {counts.missing} missing)
              </span>
            ) : null}
          </div>

          <Card>
            <CardContent className="space-y-2 pt-4">
              {rules.map((rule) => (
                <label
                  className="flex min-h-12 cursor-pointer items-center justify-between gap-4 rounded-md border p-3"
                  key={rule}
                >
                  <span className="text-sm font-medium">{rule}</span>
                  <span className="flex shrink-0 items-center gap-2 text-sm">
                    <span>{passed[rule] === true ? 'Pass' : 'Fail'}</span>
                    <input
                      aria-label={`${rule}: ${passed[rule] === true ? 'pass' : 'fail'}`}
                      checked={passed[rule] === true}
                      disabled={!isAdmin || saveMutation.isPending || publishMutation.isPending}
                      onChange={(event) => {
                        setPassed((current) => ({ ...current, [rule]: event.target.checked }));
                        setTouched((current) => new Set(current).add(rule));
                      }}
                      role="switch"
                      type="checkbox"
                    />
                  </span>
                </label>
              ))}

              {saveMutation.isError ? (
                <p className="text-sm text-destructive" role="alert">
                  Could not save these checks: {saveMutation.error.message}
                </p>
              ) : null}
              {publishFailure ? (
                <p className="text-sm text-destructive" role="alert">
                  The API blocked publication: {publishFailure}
                </p>
              ) : null}
              {published ? (
                <p className="text-sm font-medium text-success" role="status">Content published.</p>
              ) : null}

              <div className="flex flex-wrap gap-3 pt-3">
                <WriteAccessHint>
                  <Button disabled={!isAdmin || saveMutation.isPending} onClick={saveChecks}>
                    {saveMutation.isPending ? 'Saving…' : 'Save checks'}
                  </Button>
                </WriteAccessHint>
                <span title={!isAdmin ? 'Runs a read-only readiness check; publishing is disabled in demo mode.' : undefined}>
                  <Button disabled={isAdmin && publishMutation.isPending} onClick={() => void publish()} variant="outline">
                    {isAdmin && publishMutation.isPending ? 'Publishing…' : 'Publish'}
                  </Button>
                </span>
                <Badge variant={counts.blocked === 0 ? 'success' : 'warning'}>
                  {counts.blocked === 0 ? 'All required checks pass' : 'Publication is blocked'}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
