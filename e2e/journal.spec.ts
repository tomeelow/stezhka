import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { smallTargets } from './targets';

test.use({ locale: 'en-GB' });

// Sample finds carry a clip, and Playwright's WebKit can't keep Blobs in IndexedDB
test.skip(({ browserName }) => browserName === 'webkit', 'No Blobs in ephemeral WebKit storage');

async function addSample(page: Page) {
  await page.goto('/#/specimen');
  await page.getByRole('button', { name: 'Add a sample find' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Great Tit' })).toBeVisible();
}

test('a find is saved, annotated, confirmed, reopened and exported, all offline', async ({
  page,
  context,
}, testInfo) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);

  await addSample(page);
  await expect(page.getByText('Parus major', { exact: true })).toBeVisible();
  await expect(page.getByText(/near 52\.25° N, 20\.95° E/)).toBeVisible();

  // The clue sits beside the evidence it came from
  const why = page.getByRole('region', { name: 'Why we think so' });
  await expect(why.getByText('Song between 3 and 7 kHz')).toBeVisible();
  await expect(why.getByRole('button', { name: 'Play 1.5–4.5 s' })).toBeVisible();
  await expect(page.getByText('Not confirmed yet')).toBeVisible();
  expect(await smallTargets(page)).toEqual([]);

  await page.getByLabel('Margin note').fill('a pair by the frozen pond');
  await page.getByRole('button', { name: 'Save' }).first().click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  await page.getByLabel('What do you call this place?').fill('Pole Mokotowskie');
  await page.getByRole('button', { name: 'Save' }).last().click();
  await expect(page.getByText(/· Pole Mokotowskie/)).toBeVisible();

  await page.getByRole('button', { name: 'Yes, it’s Great Tit' }).click();
  await expect(page.getByText('New in your collection!')).toBeVisible();
  await expect(page.getByText('Confirmed', { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Margin note')).toHaveValue('a pair by the frozen pond');
  await expect(page.getByText('Confirmed', { exact: true })).toBeVisible();
  await expect(page.getByText('New in your collection!')).toHaveCount(0);

  await page.getByRole('link', { name: /Journal/ }).click();
  await expect(page.getByText('1 find')).toBeVisible();
  await page.getByRole('link', { name: /Great Tit/ }).click();

  await page.goto('/');
  await page.getByRole('button', { name: 'Українська' }).click();
  await page.getByRole('link', { name: /Синиця велика/ }).click();
  await expect(page.getByRole('heading', { name: 'Чому ми так думаємо' })).toBeVisible();
  await expect(page.getByText('Спів між 3 і 7 кГц')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Відтворити 1,5–4,5 с' })).toBeVisible();
  await page.goto('/');
  await page.getByRole('button', { name: 'English' }).click();

  await page.goto('/#/backup');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save a backup file' }).click(),
  ]);
  const saved = testInfo.outputPath('backup.json');
  await download.saveAs(saved);
  const backup = JSON.parse(await readFile(saved, 'utf8')) as { observations: unknown[] };
  expect(backup.observations).toEqual([
    expect.objectContaining({
      note: 'a pair by the frozen pond',
      placeName: 'Pole Mokotowskie',
      confirmedTaxonId: 'parus-major',
    }),
  ]);
});

test('a second find of a collected species is not new, and another can be chosen', async ({
  page,
}) => {
  await addSample(page);
  await page.getByRole('button', { name: 'Yes, it’s Great Tit' }).click();
  await expect(page.getByText('New in your collection!')).toBeVisible();

  await addSample(page);
  await page.getByRole('button', { name: 'Yes, it’s Great Tit' }).click();
  await expect(page.getByText('Confirmed', { exact: true })).toBeVisible();
  await expect(page.getByText('New in your collection!')).toHaveCount(0);

  await page.getByRole('button', { name: 'It was something else' }).click();
  await page.getByLabel('Search by name').fill('blue');
  await page.getByRole('button', { name: /Eurasian Blue Tit/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Eurasian Blue Tit' })).toBeVisible();
  await expect(page.getByText('New in your collection!')).toBeVisible();
});

test('the page turns with a View Transition, and not under reduced motion', async ({ page }) => {
  await page.goto('/');
  const transitions = () =>
    page.evaluate(() => (window as unknown as { turns?: number }).turns ?? 0);
  await page.evaluate(() => {
    const original = document.startViewTransition.bind(document);
    document.startViewTransition = (update) => {
      const w = window as unknown as { turns?: number };
      w.turns = (w.turns ?? 0) + 1;
      return original(update);
    };
  });
  await page.getByRole('link', { name: /Open the journal/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Journal' })).toBeVisible();
  expect(await transitions()).toBe(1);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('link', { name: /Back to the notebook/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Field notebook' })).toBeVisible();
  expect(await transitions()).toBe(1);
});
