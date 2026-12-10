import { expect, test, type Locator, type Page } from '@playwright/test';
import { smallTargets } from './targets';

test.use({ locale: 'en-GB', serviceWorkers: 'block' });
// WebKit under Playwright can't keep the photo's Blob in IndexedDB
test.skip(({ browserName }) => browserName === 'webkit', 'Chromium-only Blob storage');

const W = 400;
const H = 300;
/** A 1 zł coin (23 mm) drawn 115 px across: 0.2 mm a pixel */
const COIN = { x: 100, y: 150, r: 57.5 };

/** A print on snow with a coin beside it, as a 400 × 300 photo */
async function printPhoto(page: Page): Promise<Buffer> {
  await page.setContent(
    `<div style="position:relative;width:${String(W)}px;height:${String(H)}px;background:#eef0f2">
       <div style="position:absolute;left:${String(COIN.x - COIN.r)}px;top:${String(COIN.y - COIN.r)}px;
                   width:${String(2 * COIN.r)}px;height:${String(2 * COIN.r)}px;border-radius:50%;background:#b08d3c"></div>
       <div style="position:absolute;left:215px;top:25px;width:150px;height:250px;border-radius:45%;background:#c9ced4"></div>
     </div>`,
  );
  return page.locator('div').first().screenshot({ type: 'jpeg' });
}

/** Taps the board at a point in the photo's own pixels */
async function tap(board: Locator, x: number, y: number) {
  const svg = board.locator('svg');
  const box = await svg.boundingBox();
  if (!box) throw new Error('No board');
  // Through the locator, so the board scrolls into view on a phone-sized screen
  await svg.click({ position: { x: (x / W) * box.width, y: (y / H) * box.height } });
}

test('a print measured beside a coin becomes a page with its clues beside the measurements', async ({
  page,
}) => {
  const photo = await printPhoto(page);
  await page.goto('/#/tracks');
  await expect(page.getByRole('heading', { level: 1, name: 'Tracks' })).toBeVisible();
  // The key says which animals it can't weigh yet, rather than leaving them out silently
  await expect(page.getByText(/no cited measurements yet for/)).toContainText('Domestic Dog');

  await page.locator('input[type=file]').first().setInputFiles({
    name: 'IMG_0002.jpg',
    mimeType: 'image/jpeg',
    buffer: photo,
  });
  const board = page.getByRole('group', { name: /Your photo, to tap on/ });
  await expect(board.getByRole('img', { name: 'Your photo of the print' })).toBeVisible();

  // Five taps round the coin's edge set the scale
  await page.getByRole('button', { name: '1 zł' }).click();
  for (const angle of [0, 1.2, 2.5, 3.7, 5]) {
    await tap(board, COIN.x + COIN.r * Math.cos(angle), COIN.y + COIN.r * Math.sin(angle));
  }
  await expect(page.getByText('Scale set. Now measure the print.')).toBeVisible();
  await expect(page.getByText(/The coin looks oval/)).toBeHidden();

  // 250 px long and 190 px wide at 0.2 mm a pixel: 5 cm by 3.8 cm, labelled in pencil
  await page.getByRole('button', { name: 'Length', exact: true }).click();
  await tap(board, 290, 25);
  await tap(board, 290, 275);
  await page.getByRole('button', { name: 'Width', exact: true }).click();
  await tap(board, 195, 150);
  await tap(board, 385, 150);
  await expect(board.getByText('5 cm', { exact: true })).toBeAttached();
  await expect(board.getByText('3.8 cm', { exact: true })).toBeAttached();

  await page
    .getByRole('group', { name: 'How many toes?' })
    .getByRole('button', { name: '4' })
    .click();
  await page
    .getByRole('group', { name: 'Claw marks in front of the toes?' })
    .getByRole('button', { name: 'Claw marks', exact: true })
    .click();
  await expect(
    page.getByRole('status').filter({ hasText: 'From your measurements alone' }),
  ).toContainText('Red Fox');
  expect(await smallTargets(page)).toEqual([]);

  await page.getByRole('button', { name: 'Save to the journal' }).click();
  await expect(page).toHaveURL(/#\/find\//);
  // Whatever the answer, it shows the measurement it came from
  const length = page.getByText('50 mm, measured').first();
  const why = page.getByRole('region', { name: 'Why we think so' });
  const unknown = page.getByRole('region', { name: 'I don’t know' });
  await expect(why.or(unknown)).toBeVisible();
  if (await why.isVisible()) {
    await expect(why.getByText(/Length 5 cm, within its range/).first()).toBeVisible();
    await expect(length).toBeVisible();
    await expect(why.getByText('Something else')).toBeVisible();
  } else {
    await expect(unknown.getByRole('listitem').first()).toBeVisible();
    // "I don't know" still keeps the evidence in view, to check again later
    await expect(unknown.getByText('What you recorded')).toBeVisible();
    await expect(length).toBeVisible();
    await expect(unknown.getByText('Claw marks', { exact: true })).toBeVisible();
    await expect(unknown.getByRole('img', { name: 'Your photo' })).toBeVisible();
  }
});

test('a tilted photo, where the coin is an oval, gets a warning', async ({ page }) => {
  const photo = await printPhoto(page);
  await page.goto('/#/tracks');
  await page.locator('input[type=file]').first().setInputFiles({
    name: 'IMG_0003.jpg',
    mimeType: 'image/jpeg',
    buffer: photo,
  });
  const board = page.getByRole('group', { name: /Your photo, to tap on/ });
  await expect(board.getByRole('img')).toBeVisible();
  // Taps on an oval half as tall as it is wide
  for (const angle of [0, 1.2, 2.5, 3.7, 5]) {
    await tap(board, COIN.x + COIN.r * Math.cos(angle), COIN.y + (COIN.r / 2) * Math.sin(angle));
  }
  await expect(page.getByText(/The coin looks oval/)).toBeVisible();
});

test('with no scale there are no sizes: toes and what you see still count', async ({ page }) => {
  await page.goto('/#/tracks');
  await expect(page.getByRole('button', { name: 'Length', exact: true })).toHaveCount(0);
  await page
    .getByRole('group', { name: 'How many toes?' })
    .getByRole('button', { name: '2' })
    .click();
  await page.getByRole('button', { name: 'Save to the journal' }).click();
  await expect(page).toHaveURL(/#\/find\//);
  await expect(page.getByText(/Length .* cm/)).toHaveCount(0);
});
