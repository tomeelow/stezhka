import { expect, test } from '@playwright/test';

test.use({ locale: 'en-GB' });

test('the licences of the code it ships are one tap from Credits, and kept offline', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);

  await page.goto('/#/credits');
  await expect(page.getByRole('link', { name: 'Pl@ntNet identification API' })).toBeVisible();
  await page.getByRole('link', { name: /open-source code it’s built on/ }).click();
  const text = (await page.locator('body').textContent()) ?? '';
  for (const name of ['react 19', 'onnxruntime-web', 'dexie', '@fontsource-variable/literata']) {
    expect(text).toContain(name);
  }
  expect(text).toContain('Copyright (c) Microsoft Corporation');
});

test('every Workbox module the service worker carries has its licence listed', async ({
  request,
}) => {
  const licences = await (await request.get('/licences.txt')).text();
  const sw = await (await request.get('/sw.js')).text();
  // sw.js loads the Workbox runtime by name, without its extension
  const runtime = /workbox-[0-9a-f]{8}/.exec(sw)?.[0];
  expect(runtime).toBeTruthy();
  const carried = await (await request.get(`/${runtime ?? ''}.js`)).text();
  const modules = [
    ...new Set([...`${sw}${carried}`.matchAll(/workbox:([a-z-]+):/g)].map((m) => m[1])),
  ];
  expect(modules.length).toBeGreaterThan(0);
  for (const name of modules) expect(licences).toContain(`workbox-${name ?? ''} `);
});
