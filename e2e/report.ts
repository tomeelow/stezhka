import type { Page } from '@playwright/test';

/** The JSON a spike page shows in its report. */
export async function readReport(page: Page): Promise<unknown> {
  const text = await page.getByTestId('report').textContent();
  return JSON.parse(text ?? 'null');
}
