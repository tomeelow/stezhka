import { defineConfig, devices } from '@playwright/test';

const CI = Boolean(process.env.CI);
// Not dist/ and 4173, which `pnpm phone` serves: a running preview would be tested as a
// stale build, or have its files rebuilt underneath it
const PORT = '4174';
const OUT = 'dist-e2e';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  // The service worker only exists in a production build. Always a fresh build: a server
  // already on the port fails --strictPort instead of being tested. Vite's one-preview lock
  // guards a shared dist/, which this one doesn't share.
  webServer: {
    command: `pnpm build --outDir ${OUT} && pnpm preview --outDir ${OUT} --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'android-chromium',
      use: {
        ...devices['Pixel 7'],
        permissions: ['microphone'],
        launchOptions: {
          // A fake microphone playing a beep, granted without a prompt
          args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
        },
      },
    },
    {
      // Not iOS Safari: real-phone checks stay in the spikes
      name: 'iphone-webkit',
      use: { ...devices['iPhone 15'] },
      testIgnore: /spikes\.spec/,
    },
  ],
});
