import { expect, test } from '@playwright/test';
import { z } from 'zod';

const webManifest = z.object({
  name: z.string(),
  display: z.literal('standalone'),
  icons: z.array(z.object({ sizes: z.string(), purpose: z.string().optional() })),
});

test('opens the shell', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Стежка' })).toBeVisible();
});

test('is installable: a manifest with standalone display and 192/512 icons', async ({ page }) => {
  const response = await page.request.get('/manifest.webmanifest');
  expect(response.ok()).toBe(true);
  const manifest = webManifest.parse(await response.json());
  const sizes = manifest.icons.map((icon) => icon.sizes);
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
});

test('opens offline after the first visit', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', "Playwright's WebKit doesn't run service workers offline");
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload(); // now controlled by the service worker
  await context.setOffline(true);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Стежка' })).toBeVisible();
  await page.goto('/spikes/');
  await expect(page.getByRole('heading', { name: 'Phase 0 spikes' })).toBeVisible();
});
