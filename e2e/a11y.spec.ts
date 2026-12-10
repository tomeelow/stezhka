import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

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

/** Serious and critical WCAG A/AA violations, described for the failure message */
async function serious(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .flatMap((v) =>
      v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} (${n.failureSummary ?? ''})`),
    );
}

for (const locale of ['en-GB', 'uk-UA']) {
  test.describe(locale, () => {
    test.use({ locale });

    for (const path of PAGES) {
      test(`no serious accessibility violations on ${path}`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator('main')).toBeVisible();
        expect(await serious(page)).toEqual([]);
      });
    }
  });
}

test.describe('a find page', () => {
  test.use({ locale: 'en-GB' });
  // A sample find carries a clip, and Playwright's WebKit can't keep Blobs in IndexedDB
  test.skip(({ browserName }) => browserName === 'webkit', 'No Blobs in ephemeral WebKit storage');

  test('has no serious accessibility violations', async ({ page }) => {
    await page.goto('/#/specimen');
    await page.getByRole('button', { name: 'Add a sample find' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Great Tit' })).toBeVisible();
    expect(await serious(page)).toEqual([]);
  });
});
