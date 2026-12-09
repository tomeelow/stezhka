import type { Page } from '@playwright/test';

/** Visible controls smaller than 44×44 px, described for the failure message */
export async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('a, button, input, select, [role="button"]')]
      .filter((element) => element.offsetParent !== null)
      .map((element) => ({ element, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44)
      .map(
        ({ element, box }) =>
          `${element.getAttribute('aria-label') ?? element.textContent.trim()} ${String(Math.round(box.width))}×${String(Math.round(box.height))}`,
      ),
  );
}
