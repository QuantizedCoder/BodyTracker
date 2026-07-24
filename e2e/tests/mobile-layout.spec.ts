import { test, expect } from '@playwright/test';
import { login } from './helpers';

// The dashboard must never scroll horizontally — the 3D card's tab row has a
// min-content wider than a phone, which once inflated the grid track
// (min-width:auto) and pushed every card past the viewport edge. Checked
// across time (font load / viewer settle) and category switches.
test('dashboard never overflows horizontally', async ({ page }) => {
  await login(page);
  await page.waitForSelector('#body3dMount canvas', { timeout: 15_000 });

  const widths = async () =>
    page.evaluate(() => ({
      vw: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
    }));

  for (const ms of [400, 800, 1600, 2600]) {
    await page.waitForTimeout(ms - (ms > 400 ? ms / 2 : 0));
    const w = await widths();
    expect(w.scroll, `scrollWidth at ~${ms}ms`).toBeLessThanOrEqual(w.vw);
  }

  for (const tab of ['Pliegues', 'Diámetros', 'Circunferencias']) {
    await page.getByRole('tab', { name: tab }).click();
    await page.waitForTimeout(900);
    const w = await widths();
    expect(w.scroll, `scrollWidth after ${tab}`).toBeLessThanOrEqual(w.vw);
  }

  if (process.env.DEBUG_SHOT) {
    await page.screenshot({ path: process.env.DEBUG_SHOT, fullPage: false });
  }
});
