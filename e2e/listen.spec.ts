import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { smallTargets } from './targets';

// Written by `pnpm fetch-fixtures`: a Great Tit singing near Warsaw (XC405033, CC BY-NC-SA)
const SONG = resolve('.cache/fixtures/great-tit-song.wav');

test.use({
  locale: 'en-GB',
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${SONG}`,
    ],
  },
});

// Only Chromium can play a file into a fake microphone; WebKit also can't keep the clip's Blob
test.skip(({ browserName }) => browserName === 'webkit', 'Chromium-only fake microphone');
// Locally a missing recording skips; in CI it fails, so the test can't quietly stop running
test.skip(!existsSync(SONG) && !process.env.CI, 'Run `pnpm fetch-fixtures` first');

test('a Great Tit sings into the microphone and is heard, explained and saved', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/#/listen');

  // First visit: the model downloads on a tap, with progress, then starts
  await page.getByRole('button', { name: 'Download the bird model' }).click();
  const start = page.getByRole('button', { name: 'Start listening' });
  await expect(start).toBeVisible({ timeout: 60_000 });
  await start.click();
  await expect(page.getByText(/^Listening · /)).toBeVisible();

  // The song is circled on the spectrogram and listed under it
  const heard = page.getByRole('region', { name: 'Heard so far' });
  const row = heard.getByRole('button', { name: /Great Tit/ });
  await expect(row).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('.annotation').first()).toBeVisible();
  expect(await smallTargets(page)).toEqual([]);

  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByText(/^Stopped · /)).toBeVisible();
  // The session's summary: species named, songs heard, how long
  await expect(heard.getByText(/^\d+ species?, \d+ songs? in \d+:\d\d$/)).toBeVisible();

  // Why: clues taken from this recording, each with the stretch to play
  await row.click();
  const sheet = page.getByRole('dialog', { name: /Great Tit/ });
  await expect(sheet).toBeVisible();
  const why = sheet.getByRole('region', { name: 'Why we think so' });
  await expect(why.getByText('Sounds most like it here').first()).toBeVisible();
  await expect(why.getByText(/Song between [\d.]+ and [\d.]+ kHz/).first()).toBeVisible();
  await expect(why.getByRole('button', { name: /^Play / }).first()).toBeVisible();

  await sheet.getByRole('button', { name: 'Save to the journal' }).click();
  await sheet.getByRole('link', { name: 'Open its page' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Great Tit' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Play / }).first()).toBeVisible();
});

test('after one visit online, Listen hears with no signal at all', async ({ page, context }) => {
  test.setTimeout(120_000);
  // A first visit, straight to Listen: the service worker doesn't control this page yet
  await page.goto('/#/listen');
  await page.getByRole('button', { name: 'Download the bird model' }).click();
  await expect(page.getByRole('button', { name: 'Start listening' })).toBeVisible({
    timeout: 60_000,
  });
  // The runtime is in the service worker's cache, not only the HTTP cache, which GitHub
  // Pages lets go stale after ten minutes
  const runtime = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const keys = await (await caches.open('stezhka-wasm')).keys();
    return keys.map((request) => new URL(request.url).pathname);
  });
  expect(runtime).toEqual([expect.stringMatching(/\.wasm$/)]);

  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Start listening' }).click({ timeout: 60_000 });
  await expect(
    page.getByRole('region', { name: 'Heard so far' }).getByRole('button', { name: /Great Tit/ }),
  ).toBeVisible({ timeout: 45_000 });
});
