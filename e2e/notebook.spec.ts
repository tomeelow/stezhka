import { expect, test } from '@playwright/test';
import { smallTargets } from './targets';

test.use({ locale: 'en-GB' });

const PAGES = [
  '/',
  '/#/listen',
  '/#/snap',
  '/#/tracks',
  '/#/journal',
  '/#/backup',
  '/#/credits',
  '/#/specimen',
];

for (const path of PAGES) {
  test(`touch targets on ${path} are at least 44×44`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('main')).toBeVisible();
    expect(await smallTargets(page)).toEqual([]);
  });
}

test('each sense is one tap from home', async ({ page }) => {
  await page.goto('/');
  for (const sense of ['Listen', 'Snap', 'Tracks']) {
    await page.getByRole('link', { name: new RegExp(sense) }).click();
    await expect(page.getByRole('heading', { level: 1, name: sense })).toBeVisible();
    await page.getByRole('link', { name: /Back to the notebook/ }).click();
  }
});

test('headings use Fraunces in English and Literata in Ukrainian', async ({ page }) => {
  await page.goto('/');
  const family = () =>
    page.getByRole('heading', { level: 1 }).evaluate((h) => getComputedStyle(h).fontFamily);
  expect(await family()).toMatch(/^"?Fraunces/);
  await page.getByRole('button', { name: 'Українська' }).click();
  expect(await family()).toMatch(/^"?Literata/);
});

test('ink draws in, and stays still under reduced motion', async ({ page }) => {
  await page.goto('/#/listen');
  const animation = () =>
    page.locator('.ink-draw').evaluate((path) => getComputedStyle(path).animationName);
  expect(await animation()).toBe('ink-draw');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await animation()).toBe('none');
});

test('frames are drawn the same on every render', async ({ page }) => {
  await page.goto('/');
  const frames = () =>
    page.locator('.frame path').evaluateAll((paths) => paths.map((p) => p.getAttribute('d')));
  const first = await frames();
  await page.reload();
  expect(await frames()).toEqual(first);
});

test('credits list every source of the species pack', async ({ page }) => {
  await page.goto('/#/credits');
  await expect(page.getByRole('heading', { name: /^Species pack [0-9a-f]{12}$/ })).toBeVisible();
  for (const source of ['BirdNET taxonomy (BirdNET Live)', 'BirdNET+ Geomodel V4.0', 'Wikidata']) {
    await expect(page.getByRole('link', { name: source })).toBeVisible();
  }
});
