import { test, expect } from '@playwright/test';
import { login } from './helpers';

test.describe('critical workflows', () => {
  test('dashboard renders the hero ring, gauges and stat tiles', async ({ page }) => {
    await login(page);
    await expect(page.getByRole('img', { name: /% grasa|body fat/i })).toBeVisible();
    await expect(page.getByRole('meter').first()).toBeVisible();
    await expect(page.getByText(/imc|bmi/i).first()).toBeVisible();
  });

  test('history tab renders trend charts', async ({ page }) => {
    await login(page);
    await page.getByRole('navigation', { name: 'Main' }).first()
      .getByRole('button', { name: /historial|history/i }).click();
    await expect(page.getByRole('tab', { name: /composición|composition/i })).toBeVisible();
    await expect(page.locator('.recharts-surface').first()).toBeVisible();
  });

  test('detail tab expands a metric row with its band table', async ({ page }) => {
    await login(page);
    await page.getByRole('navigation', { name: 'Main' }).first()
      .getByRole('button', { name: /detalle|detail/i }).click();
    const imcRow = page.getByRole('button', { name: /imc|bmi/i }).first();
    await imcRow.click();
    await expect(page.getByText(/normopeso|normal/i).first()).toBeVisible();
  });

  test('admin can log a session and see it on the dashboard', async ({ page }) => {
    await login(page);
    await page.getByRole('navigation', { name: 'Main' }).first()
      .getByRole('button', { name: /registrar|log data/i }).click();

    await page.getByLabel(/fecha de sesión|session date/i).fill('2026-07-03');
    await page.getByLabel(/^peso|^weight/i).first().fill('79.5');
    await page.getByLabel(/% grasa|body fat/i).first().fill('19.5');
    await page.getByRole('button', { name: /guardar sesión|save session/i }).click();

    // Toast confirms, app returns to the dashboard with the new value.
    // Display is locale-aware ('79,5' in Spanish, '79.5' in English).
    await expect(page.getByText(/sesión guardada|session saved/i).first()).toBeVisible();
    await expect(page.getByText(/79[.,]5/).first()).toBeVisible();
  });

  test('users tab lists accounts and records', async ({ page }) => {
    await login(page);
    await page.getByRole('navigation', { name: 'Main' }).first()
      .getByRole('button', { name: /usuarios|users/i }).click();
    await expect(page.getByRole('heading', { name: /usuarios existentes|existing users/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /registros|records/i })).toBeVisible();
  });

  test('language toggle switches copy', async ({ page }) => {
    await login(page);
    const langButton = page.getByRole('button', { name: /idioma|language/i }).first();
    await langButton.click();
    await expect(
      page.getByRole('navigation', { name: 'Main' }).first().getByRole('button', { name: /dashboard|panel/i }),
    ).toBeVisible();
  });
});
