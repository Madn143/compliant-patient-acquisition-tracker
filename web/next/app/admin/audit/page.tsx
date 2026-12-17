'use client';

import { useMemo, useState } from 'react';
import { useAudit } from '../../../lib/query-hooks';
import {
  Button,
  Card,
  CardContent,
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

const pageSize = 25;

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function AuditPage() {
  const auditQuery = useAudit();
  const [tableFilter, setTableFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const rows = useMemo(() => {
    const allRows = auditQuery.data ?? [];
    return [...allRows]
      .sort((left, right) => right.changed_at.localeCompare(left.changed_at) || right.id - left.id)
      .filter((row) => {
        const day = row.changed_at.slice(0, 10);
        return (
          (tableFilter === 'all' || row.table_name === tableFilter) &&
          (actionFilter === 'all' || row.action === actionFilter) &&
          (!fromDate || day >= fromDate) &&
          (!toDate || day <= toDate)
        );
      });
  }, [actionFilter, auditQuery.data, fromDate, tableFilter, toDate]);
  const invalidDateRange = Boolean(fromDate && toDate && fromDate > toDate);
  const visibleRows = invalidDateRange ? [] : rows.slice(0, visibleCount);
  const tableNames = [...new Set((auditQuery.data ?? []).map((row) => row.table_name))].sort();
  const actions = [...new Set((auditQuery.data ?? []).map((row) => row.action))].sort();
  const filtersActive = tableFilter !== 'all' || actionFilter !== 'all' || fromDate || toDate;

  function resetFilters() {
    setTableFilter('all');
    setActionFilter('all');
    setFromDate('');
    setToDate('');
    setVisibleCount(pageSize);
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Audit log" description="Review recent administrative and consent events." />
      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <label className="text-sm" htmlFor="audit-table-filter">
              Table
              <Select value={tableFilter} onValueChange={(value) => { setTableFilter(value); setVisibleCount(pageSize); }}>
                <SelectTrigger id="audit-table-filter" aria-label="Filter audit by table"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All tables</SelectItem>
                  {tableNames.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
                </SelectContent>
              </Select>
            </label>
            <label className="text-sm" htmlFor="audit-action-filter">
              Action
              <Select value={actionFilter} onValueChange={(value) => { setActionFilter(value); setVisibleCount(pageSize); }}>
                <SelectTrigger id="audit-action-filter" aria-label="Filter audit by action"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All actions</SelectItem>
                  {actions.map((action) => <SelectItem key={action} value={action}>{action}</SelectItem>)}
                </SelectContent>
              </Select>
            </label>
            <label className="text-sm" htmlFor="audit-from-date">
              From date
              <Input id="audit-from-date" type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setVisibleCount(pageSize); }} />
            </label>
            <label className="text-sm" htmlFor="audit-to-date">
              To date
              <Input id="audit-to-date" type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setVisibleCount(pageSize); }} />
            </label>
            <div className="flex items-end">
              <Button className="w-full" disabled={!filtersActive} onClick={resetFilters} variant="outline">
                Clear filters
              </Button>
            </div>
          </div>

          {invalidDateRange ? (
            <p className="text-sm text-destructive" role="alert">The start date must be on or before the end date.</p>
          ) : null}
          {auditQuery.isPending ? (
            <div className="space-y-3" aria-label="Loading audit events" role="status">
              <Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : auditQuery.isError ? (
            <ErrorState
              title="Audit log could not be loaded"
              description="Check the API connection, then try again."
              action={<Button variant="outline" onClick={() => void auditQuery.refetch()}>Retry</Button>}
            />
          ) : rows.length === 0 || invalidDateRange ? (
            <EmptyState
              title={invalidDateRange ? 'No matching audit events' : 'No audit events'}
              description={filtersActive ? 'No events match these filters.' : 'Recent changes will appear here.'}
            />
          ) : (
            <>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                Showing {visibleRows.length} of {rows.length} events. Newest first.
              </p>
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Table</TableHead><TableHead>Action</TableHead>
                  <TableHead>Record</TableHead><TableHead>Date</TableHead><TableHead>Details</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {visibleRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{row.table_name}</TableCell>
                      <TableCell>{row.action}</TableCell>
                      <TableCell>{row.record_id}</TableCell>
                      <TableCell className="whitespace-nowrap">{dateLabel(row.changed_at)}</TableCell>
                      <TableCell className="min-w-52">{row.details ?? '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {visibleRows.length < rows.length ? (
                <Button
                  className="w-full sm:w-auto"
                  onClick={() => setVisibleCount((count) => count + pageSize)}
                  variant="outline"
                >
                  Load more
                </Button>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
