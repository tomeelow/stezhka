import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { z } from 'zod';
import { readReport } from './report';

// One at a time: BirdNET saturates the CPU and would starve the mic measurements
test.describe.configure({ mode: 'serial' });

test('Spike A: raw mic audio arrives at full rate and resamples to 32 kHz', async ({ page }) => {
  await page.goto('/spikes/#mic');
  await page.getByRole('button', { name: 'Start listening' }).click();
  await expect(page.getByTestId('report')).toContainText('pcmSamplesPerSecond', {
    timeout: 10_000,
  });
  await page.waitForTimeout(2500); // one full measurement interval after the first

  const report = z
    .object({
      contextSampleRate: z.number(),
      trackSettings: z.object({ echoCancellation: z.boolean().optional() }),
      measured: z.object({
        pcmSamplesPerSecond: z.number(),
        resampledPerSecond: z.number(),
        spectrogramFps: z.number(),
      }),
    })
    .parse(await readReport(page));

  const { contextSampleRate, measured } = report;
  expect(report.trackSettings.echoCancellation).not.toBe(true);
  expect(measured.pcmSamplesPerSecond / contextSampleRate).toBeGreaterThan(0.95);
  expect(measured.pcmSamplesPerSecond / contextSampleRate).toBeLessThan(1.05);
  expect(measured.resampledPerSecond / 32000).toBeGreaterThan(0.95);
  expect(measured.resampledPerSecond / 32000).toBeLessThan(1.05);
  expect(measured.spectrogramFps).toBeGreaterThan(10);
});

test('Spike B: BirdNET analyses the sample recording in the browser', async ({ page }) => {
  test.skip(!existsSync('public/models/manifest.json'), 'Run `pnpm fetch-models` first');
  test.setTimeout(300_000);
  await page.goto('/spikes/#birdnet');
  await page.getByRole('button', { name: 'Analyse the sample recording' }).click();
  await expect(page.getByTestId('status')).toHaveText(/^Done/, { timeout: 280_000 });

  const raw = await readReport(page);
  const report = z
    .object({
      load: z.object({ coldStartMs: z.number(), sessionMs: z.number() }),
      analysis: z.object({
        windows: z.number(),
        msPerWindow: z.object({ median: z.number(), p95: z.number() }),
        shareOfRealTime: z.number(),
        geoTopInWarsawThisWeek: z.array(z.object({ en: z.string() })),
        detections: z.array(z.object({ en: z.string(), bestScore: z.number() })),
      }),
    })
    .parse(raw);

  test.info().annotations.push({ type: 'BirdNET report', description: JSON.stringify(raw) });
  expect(report.analysis.windows).toBe(40); // 2 minutes in 3 s windows
  expect(report.analysis.detections.length).toBeGreaterThan(0);
  expect(report.analysis.geoTopInWarsawThisWeek).toHaveLength(10);
  expect(report.analysis.shareOfRealTime).toBeLessThan(1); // keeps up with live audio
});

test('Spike C: a 1 MiB blob survives a round trip through IndexedDB', async ({ page }) => {
  await page.goto('/spikes/#storage');
  await page.getByRole('button', { name: 'Test a 1 MiB blob in IndexedDB' }).click();
  await expect(page.getByTestId('report')).toContainText('"ok": true');
});
