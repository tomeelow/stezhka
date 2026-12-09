import { expect, test, type Page } from '@playwright/test';
import { fixtureFind } from '../src/notebook/fixtures';

test.use({ locale: 'en-GB' });

// Playwright's WebKit contexts behave like private browsing, where IndexedDB can't hold
// Blobs. Real Safari can: Spike C checks it on an iPhone.
test.skip(({ browserName }) => browserName === 'webkit', 'No Blobs in ephemeral WebKit storage');

async function fixtureBackup(): Promise<Buffer> {
  const { observation, media } = fixtureFind();
  const bytes = Buffer.from(await media.blob.arrayBuffer());
  const file = {
    format: 'stezhka-notebook',
    version: 1,
    exportedAt: '2026-12-09T10:00:00.000Z',
    observations: [observation],
    media: [
      {
        id: media.id,
        observationId: media.observationId,
        type: media.blob.type,
        base64: bytes.toString('base64'),
      },
    ],
  };
  return Buffer.from(JSON.stringify(file));
}

async function restore(page: Page, buffer: Buffer) {
  await page.goto('/#/backup');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'stezhka-notebook.json',
    mimeType: 'application/json',
    buffer,
  });
  await expect(page.getByRole('status')).toHaveText('Restored 1 find.');
}

const NOTE = 'two birds answering each other near the pond';

test('a find survives closing the app, then a backup into a fresh profile', async ({
  browser,
}, testInfo) => {
  const first = await browser.newContext({ locale: 'en-GB' });
  let page = await first.newPage();
  await restore(page, await fixtureBackup());
  await page.close();

  page = await first.newPage();
  await page.goto('/');
  await expect(page.getByText(NOTE)).toBeVisible();
  await expect(page.getByText('heard · 9:12')).toBeVisible();
  await expect(page.getByText('Great Tit')).toBeVisible();
  await expect(page.getByText('Parus major')).toBeVisible();

  await page.goto('/#/backup');
  await expect(page.getByText('1 find in this notebook')).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save a backup file' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^stezhka-notebook-\d{4}-\d{2}-\d{2}\.json$/);
  const saved = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(saved);
  await first.close();

  const fresh = await browser.newContext({ locale: 'en-GB' });
  const other = await fresh.newPage();
  await other.goto('/');
  await expect(other.getByText(NOTE)).toHaveCount(0);
  await other.goto('/#/backup');
  await other.locator('input[type="file"]').setInputFiles(saved);
  await expect(other.getByRole('status')).toHaveText('Restored 1 find.');
  await other.goto('/');
  await expect(other.getByText(NOTE)).toBeVisible();
  await fresh.close();
});

test('restoring the same backup twice keeps the notebook as it is', async ({ page }) => {
  const buffer = await fixtureBackup();
  await restore(page, buffer);
  await page.locator('input[type="file"]').setInputFiles({
    name: 'again.json',
    mimeType: 'application/json',
    buffer,
  });
  await expect(page.getByRole('status')).toHaveText(
    'Restored 0 finds. 1 find was already here and was kept as it is.',
  );
});

test('a file that is not a backup changes nothing', async ({ page }) => {
  await page.goto('/#/backup');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'photo.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello": "world"}'),
  });
  await expect(page.getByRole('status')).toContainText('Nothing was changed');
  await expect(page.getByText('0 finds in this notebook')).toBeVisible();
});
