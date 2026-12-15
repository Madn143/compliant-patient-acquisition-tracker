'use client';

import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createBookingSchema, type CreateBookingInput } from '@cpat/shared';
import { useBookings, useCreateBooking, useLeads } from '../../../lib/query-hooks';
import { useAuthSession } from '../../../components/auth-provider';
import { WriteAccessHint } from '../../../components/write-access-hint';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/ui';

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function BookingsPage() {
  const { role } = useAuthSession();
  const isAdmin = role === 'admin';
  const leadsQuery = useLeads();
  const bookingsQuery = useBookings();
  const createMutation = useCreateBooking();
  const [leadSearch, setLeadSearch] = useState('');
  const form = useForm<CreateBookingInput>({
    resolver: zodResolver(createBookingSchema),
    defaultValues: { lead_id: 0 },
  });
  const leadById = useMemo(
    () => new Map((leadsQuery.data ?? []).map((lead) => [lead.id, lead])),
    [leadsQuery.data],
  );
  const rows = bookingsQuery.data ?? [];
  const suggestions = (leadsQuery.data ?? []).filter((lead) =>
    `${lead.id} ${lead.name} ${lead.email}`.toLowerCase().includes(leadSearch.trim().toLowerCase()),
  );

  function submitBooking(input: CreateBookingInput) {
    createMutation.mutate(input, {
      onSuccess: () => {
        form.reset({ lead_id: 0 });
        setLeadSearch('');
      },
    });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bookings"
        description="Record a demo booking against a lead with stored consent."
      />

      <Card>
        <CardContent className="pt-6">
          <h2 className="font-display text-xl font-semibold">Record booking</h2>
          {leadsQuery.isPending ? (
            <div role="status" aria-label="Loading leads"><Skeleton className="mt-4 h-10 w-full max-w-xl" /></div>
          ) : leadsQuery.isError ? (
            <div className="mt-4">
              <ErrorState
                title="Leads could not be loaded"
                description="The searchable lead selector needs an API response."
                action={<Button variant="outline" onClick={() => void leadsQuery.refetch()}>Retry</Button>}
              />
            </div>
          ) : leadsQuery.data.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No consented leads" description="Capture a demo lead with consent before recording a booking." />
            </div>
          ) : (
            <form className="mt-5 max-w-xl" noValidate onSubmit={form.handleSubmit(submitBooking)}>
              <fieldset disabled={!isAdmin} title={!isAdmin ? 'Read-only demo: admin access is required to make changes.' : undefined}>
              <label htmlFor="booking-lead">Search and select a consented lead</label>
              <Controller
                control={form.control}
                name="lead_id"
                render={({ field }) => (
                  <>
                    <Input
                      id="booking-lead"
                      aria-autocomplete="list"
                      aria-describedby="booking-lead-help"
                      aria-invalid={Boolean(form.formState.errors.lead_id)}
                      autoComplete="off"
                      list="consented-lead-options"
                      placeholder="Type a name, email, or lead ID"
                      value={leadSearch}
                      onBlur={field.onBlur}
                      onChange={(event) => {
                        const value = event.target.value;
                        const match = leadsQuery.data.find(
                          (lead) => `${lead.id} · ${lead.name} · ${lead.email}` === value,
                        );
                        setLeadSearch(value);
                        field.onChange(match?.id ?? 0);
                      }}
                    />
                    <datalist id="consented-lead-options">
                      {suggestions.map((lead) => (
                        <option key={lead.id} value={`${lead.id} · ${lead.name} · ${lead.email}`} />
                      ))}
                    </datalist>
                  </>
                )}
              />
              <p className="text-xs text-muted-foreground" id="booking-lead-help">
                Only leads with recorded consent are returned by this API.
              </p>
              {form.formState.errors.lead_id?.message ? (
                <p className="text-sm text-destructive" role="alert">{form.formState.errors.lead_id.message}</p>
              ) : null}
              {createMutation.isError ? (
                <p className="text-sm text-destructive" role="alert">
                  The API rejected this booking: {createMutation.error.message}
                </p>
              ) : null}
              <WriteAccessHint>
                <Button className="w-full sm:w-auto" disabled={!isAdmin || createMutation.isPending} type="submit">
                  {createMutation.isPending ? 'Recording…' : 'Record booking'}
                </Button>
              </WriteAccessHint>
              </fieldset>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div>
            <h2 className="font-display text-xl font-semibold">Booking records</h2>
            <p className="text-sm text-muted-foreground">Newest recorded bookings appear first.</p>
          </div>
          {bookingsQuery.isPending ? (
            <div className="space-y-3" aria-label="Loading bookings" role="status">
              <Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" />
            </div>
          ) : bookingsQuery.isError ? (
            <ErrorState
              title="Bookings could not be loaded"
              description="Check the API connection, then try again."
              action={<Button variant="outline" onClick={() => void bookingsQuery.refetch()}>Retry</Button>}
            />
          ) : rows.length === 0 ? (
            <EmptyState title="No bookings yet" description="Recorded demo bookings will appear here." />
          ) : (
            <Table>
              <TableHeader><TableRow>
                <TableHead>Booking ID</TableHead><TableHead>Lead</TableHead>
                <TableHead>Email</TableHead><TableHead>Booking date</TableHead><TableHead>Consent</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {rows.map((booking) => {
                  const lead = leadById.get(booking.lead_id);
                  return (
                    <TableRow key={booking.id}>
                      <TableCell>{booking.id}</TableCell>
                      <TableCell>{lead?.name ?? `Lead ${booking.lead_id}`}</TableCell>
                      <TableCell>{lead?.email ?? '—'}</TableCell>
                      <TableCell>{dateLabel(booking.booking_date)}</TableCell>
                      <TableCell><Badge variant={lead?.consent_given ? 'success' : 'secondary'}>{lead?.consent_given ? 'Verified' : 'Lead unavailable'}</Badge></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
