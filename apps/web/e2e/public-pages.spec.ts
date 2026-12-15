import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('public content shows the database waking state and automatically recovers', async ({ page, request }) => {
  await request.post('http://127.0.0.1:4318/__mock/wake', { data: { count: 2 } });
  await page.goto('/content');
  await expect(page.getByRole('status')).toContainText('The demo database is waking up. This can take up to a minute on the first visit. Retrying automatically.');
  await expect(page.getByRole('heading', { name: 'Explore the topics' })).toBeVisible({ timeout: 15_000 });
});

test('home introduces the demo and links to education', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /helpful health education/i })).toBeVisible();
  await expect(page.getByRole('link', { name: /explore education/i })).toHaveAttribute(
    'href',
    '/content',
  );
  await expect(page.getByText(/fictional demo data/i).first()).toBeVisible();
});

test('content filters are URL-driven and unpublished content is absent', async ({ page }) => {
  await page.goto('/content?q=diabetes&category=Diabetes&type=Article');
  await expect(page.getByRole('heading', { name: 'Everyday habits for managing type 2 diabetes' })).toBeVisible();
  await expect(page.getByText('Unpublished draft must not appear')).toHaveCount(0);
  await expect(page).toHaveURL(/q=diabetes.*category=Diabetes.*type=Article/);

  await page.goto('/content');
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await page.getByRole('link', { name: 'Next' }).click();
  await expect(page).toHaveURL(/page=2/);
});

test('article detail renders review information, consent, and safe Markdown', async ({ page }) => {
  const visitLogged = page.waitForResponse(
    (response) => response.url().endsWith('/api/visits') && response.status() === 204,
  );
  await page.goto('/content/everyday-habits-for-managing-type-2-diabetes');
  await visitLogged;
  await expect(page.getByRole('heading', { name: 'Everyday habits for managing type 2 diabetes' })).toBeVisible();
  await expect(page.getByText('Reviewed by')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'On this page' })).toBeVisible();
  await expect(page.getByLabel('I consent to storing this fictional name and email to demonstrate lead tracking. See the demo privacy policy.')).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Submit with consent' })).toBeDisabled();
  await expect(page.locator('.article-markdown img, .article-markdown script')).toHaveCount(0);
  const structuredData = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(structuredData).toContain('MedicalWebPage');
  expect(structuredData).toContain('BreadcrumbList');

  for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
    const imageUrl = await page.locator(selector).getAttribute('content');
    expect(imageUrl).toContain('image');
    const response = await page.request.get(imageUrl!);
    expect(response.status()).toBe(200);
  }
});

test('unknown and unpublished slugs return a not-found page', async ({ page }) => {
  for (const slug of ['unpublished-draft-no-access', 'never-published-content']) {
    const response = await page.goto(`/content/${slug}`);
    await expect(page.getByRole('heading', { name: /could not be found/i })).toBeVisible();
    expect(response?.status()).toBe(404);
  }
});

test('home page passes axe accessibility checks', async ({ page }) => {
  await page.goto('/');
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test('admin dashboard hydrates range data and provides interactive scorecard controls', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Explore the live demo' }).click();
  await expect(page).toHaveURL(/\/admin(?:\/|$)/);
  await page.goto('/admin?days=7');
  await page.goto('/admin?days=7');
  await expect(page.getByRole('heading', { name: 'Analytics dashboard' })).toBeVisible();
  await expect(page.getByRole('link', { name: '7 days' })).toHaveAttribute('aria-current', 'page');
  await expect(
    page.getByRole('region', { name: 'Key performance indicators' }).getByText('120', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Compliance centre' })).toBeVisible();
  await expect(page.getByText('Best value').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Fix checks' })).toHaveAttribute('href', '/admin/compliance/8');
  await expect(page.getByText('Page 1 of 2')).toBeVisible();

  await page.getByRole('checkbox', { name: 'Show Visits column' }).uncheck();
  await expect(page.getByRole('columnheader', { name: /Visits/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('table').getByText('Scorecard test content 9')).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Export CSV/ }).click();
  expect((await download).suggestedFilename()).toBe('content-scorecard.csv');
});

test('admin dashboard charts and tables pass axe accessibility checks', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Explore the live demo' }).click();
  await expect(page).toHaveURL(/\/admin(?:\/|$)/);
  await page.goto('/admin?days=30');
  await expect(page.getByRole('heading', { name: 'Analytics dashboard' })).toBeVisible();
  await expect(page.getByRole('img', { name: /area chart of visits/i })).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
