'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { createLeadSchema } from '@cpat/shared';
import { useCreateLead } from '../lib/query-hooks';
import { Button, Checkbox, Input } from './ui';

export function LeadForm({ contentId }: { contentId: number }) {
  const createLead = useCreateLead();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [message, setMessage] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');

    if (!email.trim().toLowerCase().endsWith('@example.com')) {
      setMessage('Use a fictional email address ending in @example.com.');
      return;
    }

    const input = createLeadSchema.safeParse({
      content_id: contentId,
      name,
      email,
      consent_given: consentGiven,
    });

    if (!input.success) {
      setMessage('Enter a fictional name and email address, then provide consent to continue.');
      return;
    }

    try {
      await createLead.mutateAsync(input.data);
      setName('');
      setEmail('');
      setConsentGiven(false);
      setMessage('Demo lead recorded. No appointment has been made.');
    } catch {
      setMessage('The demo lead could not be recorded. Please try again later.');
    }
  }

  return (
    <form className="max-w-none" onSubmit={handleSubmit}>
      <p className="text-sm leading-6 text-muted-foreground">
        Demonstration only. Use a fictional name and an <code>@example.com</code> address; never
        submit real patient information.
      </p>
      <label htmlFor="lead-name">
        Fictional name
        <Input
          autoComplete="off"
          id="lead-name"
          maxLength={120}
          onChange={(event) => setName(event.target.value)}
          placeholder="Alex Sample"
          required
          value={name}
        />
      </label>
      <label htmlFor="lead-email">
        Demo email
        <Input
          autoComplete="off"
          id="lead-email"
          maxLength={254}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="alex@example.com"
          required
          type="email"
          value={email}
        />
      </label>
      <label className="flex items-start gap-3 text-sm font-normal leading-6" htmlFor="lead-consent">
        <Checkbox
          checked={consentGiven}
          id="lead-consent"
          onCheckedChange={(checked) => setConsentGiven(checked === true)}
          required
        />
        <span>
          I consent to storing this fictional name and email to demonstrate lead tracking. See the{' '}
          <Link className="underline underline-offset-4" href="/privacy">
            demo privacy policy
          </Link>
          .
        </span>
      </label>
      {message && (
        <p aria-live="polite" className="text-sm text-muted-foreground" role="status">
          {message}
        </p>
      )}
      <Button disabled={createLead.isPending || !consentGiven} type="submit">
        {createLead.isPending ? 'Recording demo lead…' : 'Submit with consent'}
      </Button>
    </form>
  );
}
