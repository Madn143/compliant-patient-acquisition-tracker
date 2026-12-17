import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Admin username').fill('e2e-admin');
  await page.getByLabel('Password').fill('e2e-password');
  await page.getByRole('button', { name: 'Admin sign in' }).click();
  await expect(page).toHaveURL(/\/admin(?:\/|$)/);
});

test('content admin creates and edits a draft with an auto-generated editable slug', async ({ page }) => {
  await page.goto('/admin/content');
  await expect(page.getByRole('heading', { name: 'Content', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Create content' }).click();
  await page.getByLabel('Title').fill('Admin workflow example');
  await expect(page.getByLabel('Slug')).toHaveValue('admin-workflow-example');
  await page.getByLabel('Slug').fill('editable-admin-example');
  await page.getByLabel('Author').fill('Dr. A. Demo');
  await page.getByLabel('Summary').fill('A short fictional summary.');
  await page.getByLabel('Markdown body').fill('## A safe preview\n\nGeneral education only.');
  await expect(
    page.getByRole('region', { name: 'Markdown preview' }).getByRole('heading', { name: 'A safe preview' }),
  ).toBeVisible();
  await page.getByLabel('Tags (comma-separated)').fill('demo,education');
  await page.getByRole('button', { name: 'Create draft' }).click();

  const row = page.getByRole('row').filter({ hasText: 'Admin workflow example' });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByLabel('Slug')).toHaveValue('editable-admin-example');
  await page.getByLabel('Summary').fill('Updated fictional summary.');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(row).toBeVisible();
});

test('content admin identifies the failed compliance rule when publishing is blocked', async ({ page }) => {
  await page.goto('/admin/content');
  const row = page.getByRole('row').filter({ hasText: 'Unpublished draft must not appear' });
  await row.getByRole('button', { name: 'Publish' }).click();
  await expect(row.getByRole('alert')).toContainText('Doctor-reviewed');
  await expect(row.getByRole('alert')).not.toContainText('Request could not be completed');
});

test('viewer has disabled write controls and can only check readiness', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Explore the live demo' }).click();
  await expect(page).toHaveURL(/\/admin(?:\/|$)/);
  await page.goto('/admin/content');
  await expect(page.getByText('Read-only demo, data is fictional')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create content' })).toBeDisabled();

  const row = page.getByRole('row').filter({ hasText: 'Unpublished draft must not appear' });
  await expect(row.getByRole('button', { name: 'Edit' })).toBeDisabled();
  await row.getByRole('button', { name: 'Publish' }).click();
  await expect(row.getByRole('alert')).toContainText('Doctor-reviewed');
  await expect(row.getByRole('alert')).toContainText('Blocked:');

  await page.goto('/admin/compliance/8');
  await expect(page.getByRole('switch').first()).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Save checks' })).toBeDisabled();
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.locator('main').getByRole('alert')).toContainText('Blocked:');
});

test('compliance checklist reports blocked rules and publishes only after checks pass', async ({ page }) => {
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
  const corsHeaders = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, PUT, POST, OPTIONS',
    'access-control-allow-headers': 'Content-Type',
  };
  await page.route('**/api/backend/content/8/compliance', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders });
    } else if (route.request().method() === 'PUT') {
      await route.fulfill({ status: 200, headers: corsHeaders, json: { saved: rules.length } });
    } else {
      await route.fulfill({
        status: 200,
        headers: corsHeaders,
        json: rules.map((rule, index) => ({
          id: index + 1,
          content_id: 8,
          rule,
          passed: rule !== 'Doctor-reviewed',
          checked_at: '2026-12-10T12:00:00.000Z',
        })),
      });
    }
  });
  let publishAttempts = 0;
  await page.route('**/api/backend/content/8/publish', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders });
    } else if (publishAttempts++ === 0) {
      await route.fulfill({
        status: 400,
        headers: corsHeaders,
        json: { error: 'Request could not be completed.' },
      });
    } else {
      await route.fulfill({ status: 200, headers: corsHeaders, json: { published: true } });
    }
  });

  await page.goto('/admin/compliance/8');
  await expect(page.getByRole('status').getByText(/Blocked: 1 rules failing or missing/)).toBeVisible();
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(
    page.getByRole('alert').getByText('The API blocked publication: Request could not be completed.'),
  ).toBeVisible();
  await page.getByRole('switch', { name: 'Doctor-reviewed: fail' }).check();
  await expect(page.getByRole('status').getByText('Ready to publish')).toBeVisible();

  await page.getByRole('button', { name: 'Save checks' }).click();
  await expect(page.getByText('Demo checklist saved.')).toBeVisible();
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('Content published.', { exact: true })).toBeVisible();
});

test('lead capture requires consent and shows the consent date in the table', async ({ page }) => {
  await page.goto('/admin/leads');
  await page.getByRole('combobox', { name: 'Select published content' }).click();
  await page.getByRole('option', { name: 'Everyday habits for managing type 2 diabetes' }).click();
  await page.getByLabel('Fictional name').fill('Jordan Example');
  await page.getByLabel('Fictional email (example.com)').fill('jordan@example.com');
  const consent = page.getByRole('checkbox', { name: /I agree to be contacted about this demo content/ });
  await expect(consent).not.toBeChecked();
  await page.getByRole('button', { name: 'Save lead' }).click();
  await expect(page.getByText('Consent is required before a demo lead can be captured.')).toBeVisible();
  await consent.check();
  await page.getByRole('button', { name: 'Save lead' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Jordan Example' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'Jordan Example' }).getByText('Given')).toBeVisible();
});

test('booking form searches consented leads and refreshes the booking table', async ({ page }) => {
  await page.goto('/admin/bookings');
  await page.getByLabel('Search and select a consented lead').fill('1 · Taylor Example · taylor@example.com');
  await page.getByRole('button', { name: 'Record booking' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Taylor Example' })).toHaveCount(2);
});

test('audit filters events and loads more rows', async ({ page }) => {
  await page.goto('/admin/audit');
  await expect(page.getByText('Showing 25 of 35 events. Newest first.')).toBeVisible();
  await page.getByRole('button', { name: 'Load more' }).click();
  await expect(page.getByText('Showing 35 of 35 events. Newest first.')).toBeVisible();
  await page.getByRole('combobox', { name: 'Filter audit by action' }).click();
  await page.getByRole('option', { name: 'INSERT' }).click();
  await expect(page.getByText(/Showing \d+ of \d+ events/)).toBeVisible();
  await expect(page.locator('tbody tr').filter({ hasText: 'UPDATE' })).toHaveCount(0);
});

test('admin pages have no automated accessibility violations', async ({ page }) => {
  test.setTimeout(60_000);
  for (const route of ['/admin/content', '/admin/compliance/8', '/admin/leads', '/admin/bookings', '/admin/audit']) {
    await page.goto(route);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    if (route === '/admin/content') {
      await expect(page.getByRole('row').filter({ hasText: 'Everyday habits for managing type 2 diabetes' })).toBeVisible();
    } else if (route === '/admin/compliance/8') {
      await expect(page.getByRole('status').getByText(/Blocked:/)).toBeVisible();
    } else if (route === '/admin/leads' || route === '/admin/bookings') {
      await expect(page.getByRole('row').filter({ hasText: 'Taylor Example' }).first()).toBeVisible();
    } else {
      await expect(page.getByText('Showing 25 of 35 events. Newest first.')).toBeVisible();
    }
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations, route).toEqual([]);
  }
});

test('admin pages fit the requested viewport widths without page-level horizontal overflow', async ({ page }) => {
  test.setTimeout(120_000);
  const routes = ['/admin/content', '/admin/compliance/8', '/admin/leads', '/admin/bookings', '/admin/audit'];
  for (const width of [360, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      await page.goto(route);
      const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(pageWidth, `${route} at ${width}px`).toBeLessThanOrEqual(width);
    }
  }
});
