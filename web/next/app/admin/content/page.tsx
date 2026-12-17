'use client';

import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Link from 'next/link';
import {
  CONTENT_TYPES,
  createContentSchema,
  type Content,
  type CreateContentFormValues,
  type CreateContentValues,
} from '@cpat/shared';
import {
  useContentList,
  useCreateContent,
  usePublishContent,
  useScorecard,
  useUpdateContent,
} from '../../../lib/query-hooks';
import { getApiClient } from '../../../lib/api';
import { useAuthSession } from '../../../components/auth-provider';
import { WriteAccessHint } from '../../../components/write-access-hint';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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

const categories = [
  'General Health',
  'Diabetes',
  'Heart Health',
  'Mental Wellness',
  'Child Health',
  'Skin Care',
  'Sleep',
];

type SortKey = 'title' | 'type' | 'status' | 'category' | 'compliance_score';

const blankContent: CreateContentFormValues = {
  title: '',
  type: 'Article',
  author_doctor: '',
  cost_spent: 0,
  slug: '',
  summary: '',
  body: '',
  category: 'General Health',
  tags: '',
  reading_minutes: 1,
  reviewed_by: 'Dr. A. Demo',
  last_reviewed: null,
};

function slugify(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 200);
}

function FieldError({ message }: { message?: string }) {
  return message ? <span className="text-sm text-destructive">{message}</span> : null;
}

function complianceBadge(score: number | null | undefined) {
  if (score === undefined || score === null) return <Badge variant="secondary">Not scored</Badge>;
  if (score >= 90) return <Badge variant="success">{score.toFixed(0)}%</Badge>;
  if (score >= 70) return <Badge variant="warning">{score.toFixed(0)}%</Badge>;
  return <Badge variant="destructive">{score.toFixed(0)}%</Badge>;
}

function compareRows(
  left: Content,
  right: Content,
  sortBy: SortKey,
  scores: Map<number, number | null>,
) {
  if (sortBy === 'compliance_score') {
    return (scores.get(left.id) ?? -1) - (scores.get(right.id) ?? -1);
  }
  return String(left[sortBy]).localeCompare(String(right[sortBy]), undefined, {
    sensitivity: 'base',
  });
}

export default function ContentAdminPage() {
  const { role } = useAuthSession();
  const isAdmin = role === 'admin';
  const contentQuery = useContentList();
  const scorecardQuery = useScorecard();
  const createMutation = useCreateContent();
  const updateMutation = useUpdateContent();
  const publishMutation = usePublishContent();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Content | null>(null);
  const [slugEdited, setSlugEdited] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortKey>('title');
  const [descending, setDescending] = useState(false);
  const [publishFailure, setPublishFailure] = useState<{ id: number; message: string } | null>(null);

  const form = useForm<CreateContentFormValues, unknown, CreateContentValues>({
    resolver: zodResolver(createContentSchema),
    defaultValues: blankContent,
  });
  const bodyPreview = form.watch('body') ?? '';
  const scoreById = useMemo(
    () => new Map((scorecardQuery.data ?? []).map((row) => [row.content_id, row.compliance_score])),
    [scorecardQuery.data],
  );
  const rows = useMemo(() => {
    const filtered = (contentQuery.data ?? []).filter((row) => {
      const matchesSearch = `${row.title} ${row.slug} ${row.tags}`
        .toLowerCase()
        .includes(search.trim().toLowerCase());
      return (
        matchesSearch &&
        (typeFilter === 'all' || row.type === typeFilter) &&
        (statusFilter === 'all' || row.status === statusFilter) &&
        (categoryFilter === 'all' || row.category === categoryFilter)
      );
    });
    const sorted = filtered.sort((left, right) => compareRows(left, right, sortBy, scoreById));
    return descending ? sorted.reverse() : sorted;
  }, [categoryFilter, contentQuery.data, descending, scoreById, search, sortBy, statusFilter, typeFilter]);

  function startCreate() {
    setEditing(null);
    setSlugEdited(false);
    form.reset(blankContent);
    setDialogOpen(true);
  }

  function startEdit(content: Content) {
    setEditing(content);
    setSlugEdited(true);
    form.reset({
      title: content.title,
      type: content.type,
      author_doctor: content.author_doctor,
      cost_spent: content.cost_spent,
      slug: content.slug,
      summary: content.summary,
      body: content.body,
      category: content.category,
      tags: content.tags,
      reading_minutes: content.reading_minutes,
      reviewed_by: content.reviewed_by,
      last_reviewed: content.last_reviewed,
    });
    setDialogOpen(true);
  }

  function submitContent(input: CreateContentValues) {
    const onSuccess = () => setDialogOpen(false);
    if (editing) updateMutation.mutate({ id: editing.id, input }, { onSuccess });
    else createMutation.mutate(input, { onSuccess });
  }

  function toggleSort(next: SortKey) {
    if (sortBy === next) setDescending((value) => !value);
    else {
      setSortBy(next);
      setDescending(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Content"
        description="Manage fictional educational content and its publication checks."
        actions={
          <WriteAccessHint>
            <Button disabled={!isAdmin} onClick={startCreate}>Create content</Button>
          </WriteAccessHint>
        }
      />

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="text-sm" htmlFor="content-search">
              Search content
              <Input
                id="content-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Title, slug, or tag"
              />
            </label>
            <label className="text-sm" htmlFor="content-type-filter">
              Type
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger id="content-type-filter" aria-label="Filter by type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  {CONTENT_TYPES.map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}
                </SelectContent>
              </Select>
            </label>
            <label className="text-sm" htmlFor="content-status-filter">
              Status
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger id="content-status-filter" aria-label="Filter by status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="Draft">Draft</SelectItem>
                  <SelectItem value="Published">Published</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="text-sm" htmlFor="content-category-filter">
              Category
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger id="content-category-filter" aria-label="Filter by category"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {[...new Set([...(contentQuery.data ?? []).map((row) => row.category), ...categories])]
                    .sort((left, right) => left.localeCompare(right))
                    .map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}
                </SelectContent>
              </Select>
            </label>
          </div>

          {contentQuery.isPending ? (
            <div className="space-y-3" aria-label="Loading content" role="status">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : contentQuery.isError ? (
            <ErrorState
              title="Content could not be loaded"
              description="Check the API connection, then try again."
              action={<Button variant="outline" onClick={() => void contentQuery.refetch()}>Retry</Button>}
            />
          ) : contentQuery.data?.length === 0 ? (
            <EmptyState title="No content yet" description="Create a draft to start managing demo content." />
          ) : rows.length === 0 ? (
            <EmptyState title="No matching content" description="Change or clear the search and filters." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {([
                    ['title', 'Title'],
                    ['type', 'Type'],
                    ['status', 'Status'],
                    ['category', 'Category'],
                    ['compliance_score', 'Compliance score'],
                  ] as const).map(([key, label]) => (
                    <TableHead
                      key={key}
                      aria-sort={sortBy === key ? (descending ? 'descending' : 'ascending') : 'none'}
                    >
                      <button
                        type="button"
                        className="rounded px-1 py-1 text-left hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        onClick={() => toggleSort(key)}
                      >
                        {label}{sortBy === key ? (descending ? ' ↓' : ' ↑') : ''}
                      </button>
                    </TableHead>
                  ))}
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <span className="block font-medium">{row.title}</span>
                      <span className="block text-xs text-muted-foreground">{row.slug}</span>
                    </TableCell>
                    <TableCell>{row.type}</TableCell>
                    <TableCell><Badge variant={row.status === 'Published' ? 'success' : 'secondary'}>{row.status}</Badge></TableCell>
                    <TableCell>{row.category}</TableCell>
                    <TableCell>{complianceBadge(scoreById.get(row.id))}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        {row.status === 'Draft' ? (
                          <>
                            <WriteAccessHint>
                              <Button size="sm" variant="outline" disabled={!isAdmin} onClick={() => startEdit(row)}>Edit</Button>
                            </WriteAccessHint>
                            <Button
                              size="sm"
                              disabled={isAdmin && publishMutation.isPending}
                              onClick={() => {
                                setPublishFailure(null);
                                if (!isAdmin) {
                                  void getApiClient()
                                    .getPublishReadiness(row.id)
                                    .then((checks) => {
                                      const issues = checks.map(
                                        ({ rule, status }) => `${rule} (${status.toLowerCase()})`,
                                      );
                                      setPublishFailure({
                                        id: row.id,
                                        message: issues.length
                                          ? `Blocked: ${issues.join(', ')}`
                                          : 'Ready: publishing is disabled in demo mode',
                                      });
                                    })
                                    .catch((error: unknown) => {
                                      setPublishFailure({
                                        id: row.id,
                                        message: error instanceof Error
                                          ? error.message
                                          : 'Readiness could not be checked.',
                                      });
                                    });
                                  return;
                                }
                                publishMutation.mutate(row.id, {
                                  onError: async (error) => {
                                    let message = `The API blocked publication: ${error.message}`;
                                    try {
                                      const checks = await getApiClient().getContentCompliance(row.id);
                                      const failedRules = checks
                                        .filter((check) => !check.passed)
                                        .map((check) => check.rule);
                                      if (failedRules.length > 0) {
                                        message = `Publication is blocked by failed compliance checks: ${failedRules.join(', ')}.`;
                                      }
                                    } catch (detailsError) {
                                      console.error(
                                        `Could not load compliance details for content ${row.id} after publication failed.`,
                                        detailsError,
                                      );
                                    }
                                    setPublishFailure({ id: row.id, message });
                                  },
                                });
                              }}
                            >
                              Publish
                            </Button>
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground">Published content is locked</span>
                        )}
                        <Link
                          className="inline-flex min-h-9 items-center rounded-md px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          href={`/admin/compliance/${row.id}`}
                        >
                          Compliance
                        </Link>
                      </div>
                      {publishFailure?.id === row.id ? (
                        <p className="mt-2 max-w-xs text-sm text-destructive" role="alert">
                          {publishFailure.message}
                        </p>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setEditing(null);
            form.reset(blankContent);
          }
        }}
      >
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit draft' : 'Create draft'}</DialogTitle>
            <DialogDescription>
              Use fictional reviewer details and general educational content only.
            </DialogDescription>
          </DialogHeader>
          <form className="max-w-none" noValidate onSubmit={form.handleSubmit(submitContent)}>
            <fieldset
              className="contents"
              disabled={!isAdmin}
              title={!isAdmin ? 'Read-only demo: admin access is required to make changes.' : undefined}
            >
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="grid content-start gap-4">
                <label htmlFor="content-title">Title</label>
                <Input
                  id="content-title"
                  maxLength={200}
                  {...form.register('title', {
                    onChange: (event) => {
                      if (!slugEdited) form.setValue('slug', slugify(event.target.value), { shouldDirty: true });
                    },
                  })}
                />
                <FieldError message={form.formState.errors.title?.message} />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1">
                    <label className="text-sm" htmlFor="content-type-input">Type</label>
                    <Controller
                      control={form.control}
                      name="type"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger id="content-type-input" aria-label="Content type"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {CONTENT_TYPES.map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                  <div className="grid gap-1">
                    <label className="text-sm" htmlFor="content-category-input">Category</label>
                    <Controller
                      control={form.control}
                      name="category"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger id="content-category-input" aria-label="Content category"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {categories.map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                </div>
                <FieldError message={form.formState.errors.type?.message ?? form.formState.errors.category?.message} />

                <label htmlFor="content-slug">Slug</label>
                <Input
                  id="content-slug"
                  maxLength={200}
                  {...form.register('slug', {
                    onChange: () => setSlugEdited(true),
                  })}
                />
                <FieldError message={form.formState.errors.slug?.message} />

                <label htmlFor="content-summary">Summary</label>
                <textarea
                  id="content-summary"
                  className="min-h-24 rounded-md border border-input bg-card p-3 text-sm"
                  maxLength={500}
                  {...form.register('summary')}
                />
                <FieldError message={form.formState.errors.summary?.message} />

                <label htmlFor="content-author">Author</label>
                <Input id="content-author" maxLength={160} {...form.register('author_doctor')} />
                <FieldError message={form.formState.errors.author_doctor?.message} />

                <label htmlFor="content-tags">Tags (comma-separated)</label>
                <Input id="content-tags" maxLength={500} {...form.register('tags')} />
                <FieldError message={form.formState.errors.tags?.message} />
              </div>

              <div className="grid content-start gap-4">
                <label htmlFor="content-body">Markdown body</label>
                <textarea
                  id="content-body"
                  className="min-h-56 rounded-md border border-input bg-card p-3 font-mono text-sm"
                  {...form.register('body')}
                />
                <FieldError message={form.formState.errors.body?.message} />
                <section aria-label="Markdown preview" className="min-h-24 rounded-md border bg-muted/40 p-4">
                  <h3 className="mb-2 text-sm font-semibold">Live preview</h3>
                  {bodyPreview.trim() ? (
                    <div className="article-markdown prose max-w-none text-sm dark:prose-invert">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{bodyPreview}</ReactMarkdown>
                    </div>
                  ) : <p className="text-sm text-muted-foreground">Markdown preview appears here.</p>}
                </section>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1">
                    <label className="text-sm" htmlFor="content-reading-minutes">Reading minutes</label>
                    <Input id="content-reading-minutes" type="number" min={1} {...form.register('reading_minutes', { valueAsNumber: true })} />
                  </div>
                  <div className="grid gap-1">
                    <label className="text-sm" htmlFor="content-cost-spent">Cost spent</label>
                    <Input id="content-cost-spent" type="number" min={0} step="0.01" {...form.register('cost_spent', { valueAsNumber: true })} />
                  </div>
                </div>
                <FieldError message={form.formState.errors.reading_minutes?.message ?? form.formState.errors.cost_spent?.message} />

                <label htmlFor="content-reviewer">Reviewed by</label>
                <Input id="content-reviewer" maxLength={160} {...form.register('reviewed_by')} />
                <FieldError message={form.formState.errors.reviewed_by?.message} />

                <label htmlFor="content-last-reviewed">Last reviewed</label>
                <Controller
                  control={form.control}
                  name="last_reviewed"
                  render={({ field }) => (
                    <Input
                      id="content-last-reviewed"
                      type="date"
                      value={field.value ?? ''}
                      onChange={(event) => field.onChange(event.target.value || null)}
                    />
                  )}
                />
                <FieldError message={form.formState.errors.last_reviewed?.message} />
              </div>
            </div>
            </fieldset>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <WriteAccessHint>
              <Button type="submit" disabled={!isAdmin || createMutation.isPending || updateMutation.isPending}>
                {createMutation.isPending || updateMutation.isPending
                  ? 'Saving…'
                  : editing ? 'Save draft' : 'Create draft'}
              </Button>
              </WriteAccessHint>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
