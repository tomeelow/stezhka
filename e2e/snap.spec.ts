import { expect, test, type Page } from '@playwright/test';
import { smallTargets } from './targets';

test.use({ locale: 'en-GB', serviceWorkers: 'block' });
// WebKit under Playwright can't keep the photo's Blob in IndexedDB
test.skip(({ browserName }) => browserName === 'webkit', 'Chromium-only Blob storage');

const MARKER = 'STEZHKA-EXIF-52.2297N-21.0122E';

/** A JPEG carrying an EXIF block with a recognisable place in it, as a phone's would. */
async function photoWithExif(page: Page): Promise<Buffer> {
  await page.setContent('<div style="width:64px;height:64px;background:#7a6a55"></div>');
  const jpeg = await page.locator('div').screenshot({ type: 'jpeg' });
  const tiff = Buffer.concat([
    Buffer.from('MM\0*\0\0\0\x08\0\0\0\0\0\0', 'binary'),
    Buffer.from(MARKER),
  ]);
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]);
  const length = Buffer.alloc(2);
  length.writeUInt16BE(body.length + 2);
  return Buffer.concat([
    jpeg.subarray(0, 2),
    Buffer.from([0xff, 0xe1]),
    length,
    body,
    jpeg.subarray(2),
  ]);
}

const PLANTNET = 'https://my-api.plantnet.org/v2/identify/**';
const ANSWER = {
  version: '2026-11-01 (7.4)',
  remainingIdentificationRequests: 487,
  results: [
    { score: 0.48, species: { scientificNameWithoutAuthor: 'Acer platanoides' } },
    { score: 0.4, species: { scientificNameWithoutAuthor: 'Acer pseudoplatanus' } },
    { score: 0.05, species: { scientificNameWithoutAuthor: 'Ginkgo biloba' } },
  ],
};

test('a bark photo taken offline waits, then Pl@ntNet and the key rank it once online', async ({
  page,
  context,
}) => {
  const photo = await photoWithExif(page);
  const sent: Buffer[] = [];
  let online = true;
  // Routes answer even when the context is offline, so the mock fails the way no signal does
  await page.route(PLANTNET, async (route) => {
    if (!online) {
      await route.abort('internetdisconnected');
      return;
    }
    sent.push(route.request().postDataBuffer() ?? Buffer.alloc(0));
    await route.fulfill({ json: ANSWER });
  });

  await page.goto('/#/snap');
  await page.getByLabel('API key').fill('test-key-0000000000000');
  await page.getByRole('button', { name: 'Save the key' }).click();
  await expect(page.getByText('Your Pl@ntNet key is saved on this device.')).toBeAttached();

  await page.getByRole('button', { name: 'Bark', exact: true }).click();
  await expect(page.getByText(/Fill the frame with bark/)).toBeVisible();
  await page.locator('input[type=file]').setInputFiles({
    name: 'IMG_0001.jpg',
    mimeType: 'image/jpeg',
    buffer: photo,
  });
  await expect(page.getByRole('img', { name: 'Your photo' })).toBeVisible();

  // The key: flaking bark fits sycamore, not Norway maple
  await page
    .getByRole('group', { name: 'What is the bark like?' })
    .getByRole('button', { name: 'Peeling or flaking' })
    .click();
  await expect(page.getByRole('status').filter({ hasText: 'Sycamore' })).toBeVisible();
  expect(await smallTargets(page)).toEqual([]);

  online = false;
  await context.setOffline(true);
  await expect(page.getByText(/This photo will be sent to Pl@ntNet/)).toBeVisible();
  await page.getByRole('button', { name: 'Save and ask Pl@ntNet' }).click();
  await expect(page.getByText('Waiting for signal to ask Pl@ntNet.')).toBeVisible();
  expect(sent).toHaveLength(0);

  online = true;
  await context.setOffline(false);
  await expect(page.getByText('Waiting for signal to ask Pl@ntNet.')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Sycamore' })).toBeVisible();
  const why = page.getByRole('region', { name: 'Why we think so' });
  await expect(why.getByText('Pl@ntNet recognises it in your photo').first()).toBeVisible();
  await expect(why.getByText(/You saw peeling or flaking bark, and it fits/)).toBeVisible();
  await expect(why.getByText(/which it usually doesn’t have/)).toBeVisible();

  // Only pixels left the phone: no EXIF block, no place
  expect(sent).toHaveLength(1);
  const body = sent[0]?.toString('binary') ?? '';
  expect(body).toContain('name="organs"');
  expect(body).toContain('bark');
  expect(body).not.toContain('Exif\0\0');
  expect(body).not.toContain(MARKER);
});
