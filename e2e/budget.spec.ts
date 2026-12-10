import { gzipSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-GB' });

/**
 * What the home page may download before it shows, gzipped as GitHub Pages serves it. Set
 * at the winter release from 425 KiB measured (about half JS, half fonts), with room to grow.
 */
const FIRST_LOAD_KIB = 500;

/** Every response the page receives, as gzipped bytes by URL */
function received(page: Page): Map<string, number> {
  const sizes = new Map<string, number>();
  page.on('response', async (response) => {
    const body = await response.body().catch(() => null);
    if (body) sizes.set(response.url(), gzipSync(body).length);
  });
  return sizes;
}

test(`the home page shows within ${String(FIRST_LOAD_KIB)} KiB`, async ({ page }) => {
  const sizes = received(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const kib = [...sizes.values()].reduce((sum, bytes) => sum + bytes, 0) / 1024;
  expect(kib, [...sizes.keys()].join('\n')).toBeLessThan(FIRST_LOAD_KIB);
});

test('the bird model loads only when Listen opens, and only its manifest until asked', async ({
  page,
}) => {
  const models: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.includes('/models/')) models.push(path);
  });
  for (const path of ['/', '/#/snap', '/#/tracks', '/#/journal', '/#/backup', '/#/credits']) {
    await page.goto(path);
    await expect(page.locator('main')).toBeVisible();
  }
  expect(models).toEqual([]);

  const manifest = page.waitForResponse((r) => r.url().endsWith('/models/manifest.json'));
  await page.goto('/#/listen');
  await manifest;
  await expect(page.getByRole('heading', { level: 1, name: 'Listen' })).toBeVisible();
  expect(models.every((path) => path.endsWith('/manifest.json'))).toBe(true);
});
