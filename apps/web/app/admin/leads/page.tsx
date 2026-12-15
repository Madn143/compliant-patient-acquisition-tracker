'use client';

import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  createLeadSchema,
  type Content,
  type CreateLeadInput,
  type Lead,
} from '@cpat/shared';
import { useContentList, useCreateLead, useLeads } from '../../../lib/query-hooks';
import { useAuthSession } from '../../../components/auth-provider';
import { WriteAccessHint } from '../../../components/write-access-hint';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Checkbox,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/ui';

const leadFormSchema = createLeadSchema.refine((value) => value.consent_given, {
  message: 'Consent is required before a demo lead can be captured.',
  path: ['consent_given'],
});

const defaults: CreateLeadInput = {
  content_id: 0,
  name: '',
  email: '',
  consent_given: false,
};

function dateLabel(value: string | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function LeadPage() {
  const { role } = useAuthSession();
  const isAdmin = role === 'admin';
  const contentQuery = useContentList();
  const leadsQuery = useLeads();
  const createMutation = useCreateLead();
  const [search, setSearch] = useState('');
  const form = useForm<CreateLeadInput>({
    resolver: zodResolver(leadFormSchema),
    defaultValues: defaults,
  });
  const availableContent = (contentQuery.data ?? []).filter((item) => item.status === 'Published');
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (leadsQuery.data ?? []).filter((lead) =>
      `${lead.name} ${lead.email} ${lead.id}`.toLowerCase().includes(query),
    );
  }, [leadsQuery.data, search]);

  function submitLead(input: CreateLeadInput) {
    createMutation.mutate(input, {
      onSuccess: () => form.reset({ ...defaults, content_id: availableContent[0]?.id ?? 0 }),
    });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Leads"
        description="Capture fictional demo leads only. Never enter real patient information."
      />

      <Card>
        <CardContent className="pt-6">
          <h2 className="font-display text-xl font-semibold">Capture demo lead</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The API independently rejects a lead record if consent is not provided.
          </p>
          <p className="mt-1 text-sm font-medium text-warning">
            Demo data only, do not enter real information.
          </p>
          {contentQuery.isPending ? (
            <div className="mt-4 space-y-3" role="status" aria-label="Loading content choices">
              <Skeleton className="h-10 w-full max-w-md" />
              <Skeleton className="h-10 w-full max-w-md" />
            </div>
          ) : contentQuery.isError ? (
            <div className="mt-4">
              <ErrorState
                title="Content could not be loaded"
                description="Choose a published content item after the API is available."
                action={<Button variant="outline" onClick={() => void contentQuery.refetch()}>Retry</Button>}
              />
            </div>
          ) : availableContent.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No published content" description="Publish a content item before capturing a demo lead." />
            </div>
          ) : (
            <form className="mt-5 max-w-2xl" noValidate onSubmit={form.handleSubmit(submitLead)}>
              <fieldset disabled={!isAdmin} title={!isAdmin ? 'Read-only demo: admin access is required to make changes.' : undefined}>
              <label className="text-sm" htmlFor="lead-content-select">
                Published content
                <Controller
                  control={form.control}
                  name="content_id"
                  render={({ field }) => (
                    <Select value={field.value ? String(field.value) : ''} onValueChange={(value) => field.onChange(Number(value))}>
                      <SelectTrigger id="lead-content-select" aria-label="Select published content"><SelectValue placeholder="Choose content" /></SelectTrigger>
                      <SelectContent>
                        {availableContent.map((item: Content) => (
                          <SelectItem key={item.id} value={String(item.id)}>{item.title}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </label>
              <FieldError message={form.formState.errors.content_id?.message} />

              <label htmlFor="lead-name">Fictional name</label>
              <Input id="lead-name" maxLength={120} {...form.register('name')} />
              <FieldError message={form.formState.errors.name?.message} />

              <label htmlFor="lead-email">Fictional email (example.com)</label>
              <Input id="lead-email" type="email" maxLength={254} {...form.register('email')} />
              <FieldError message={form.formState.errors.email?.message} />

              <Controller
                control={form.control}
                name="consent_given"
                render={({ field }) => (
                  <label className="mt-2 flex grid-cols-[auto_1fr] items-start gap-3 rounded-md border p-4 text-sm" htmlFor="lead-consent">
                    <Checkbox
                      aria-required="true"
                      checked={field.value}
                      id="lead-consent"
                      onCheckedChange={(checked) => field.onChange(checked === true)}
                      required
                    />
                    <span>
                      I agree to be contacted about this demo content using the fictional details above.
                      This consent is stored for demonstration purposes only.
                    </span>
                  </label>
                )}
              />
              <FieldError message={form.formState.errors.consent_given?.message} />

              {createMutation.isError ? (
                <p className="text-sm text-destructive" role="alert">
                  The API rejected this lead: {createMutation.error.message}
                </p>
              ) : null}
              <WriteAccessHint>
                <Button
                  className="w-full sm:w-auto"
                  disabled={!isAdmin || createMutation.isPending}
                  type="submit"
                >
                  {createMutation.isPending ? 'Saving…' : 'Save lead'}
                </Button>
              </WriteAccessHint>
              </fieldset>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold">Lead records</h2>
              <p className="text-sm text-muted-foreground">Every displayed record includes affirmative consent.</p>
            </div>
            <label className="w-full text-sm sm:max-w-xs" htmlFor="lead-search">
              Search leads
              <Input id="lead-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
          </div>
          {leadsQuery.isPending ? (
            <div className="space-y-3" aria-label="Loading leads" role="status">
              <Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" />
            </div>
          ) : leadsQuery.isError ? (
            <ErrorState
              title="Lead records could not be loaded"
              description="Check the API connection, then try again."
              action={<Button variant="outline" onClick={() => void leadsQuery.refetch()}>Retry</Button>}
            />
          ) : rows.length === 0 ? (
            <EmptyState title="No leads found" description={search ? 'Try another search.' : 'Captured demo leads will appear here.'} />
          ) : (
            <Table>
              <TableHeader><TableRow>
                <TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Content ID</TableHead>
                <TableHead>Consent</TableHead><TableHead>Consent date</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {rows.map((lead: Lead) => (
                  <TableRow key={lead.id}>
                    <TableCell>{lead.name}</TableCell>
                    <TableCell>{lead.email}</TableCell>
                    <TableCell>{lead.content_id}</TableCell>
                    <TableCell><Badge variant={lead.consent_given ? 'success' : 'destructive'}>{lead.consent_given ? 'Given' : 'Missing'}</Badge></TableCell>
                    <TableCell>{dateLabel(lead.consent_date ?? lead.created_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? <span className="text-sm text-destructive">{message}</span> : null;
}
