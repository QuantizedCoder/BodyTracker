import { test, expect } from '@playwright/test';
import { login } from './helpers';

/**
 * Coverage for the 2026-07 backlog features: export/import, goals (dashboard
 * card + chart goal line), audit log viewer, and password strength meter.
 */
test.describe('backlog features', () => {
  test('log-data tab exports CSV in place (no page navigation)', async ({ page }) => {
    await login(page);
    await page.getByRole('navigation', { name: 'Main' }).first()
      .getByRole('button', { name: /registrar|log data/i }).click();

    // Clicking CSV triggers an in-place download — the app must stay put
    // (a real navigation is the iOS-standalone dead-end this flow avoids).
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /^csv$/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/-sessions-\d{4}-\d{2}-\d{2}\.csv$/);
    await expect(page.getByRole('button', { name: /^json$/i })).toBeVisible();

    // JSON variant sanity check at the API level (same cookie jar).
    const subjects = await (await page.request.get('/api/subjects')).json();
    const response = await page.request.get(
      `/api/subjects/${subjects[0].id}/sessions/export?format=json`,
    );
    expect(response.status()).toBe(200);
    expect(Array.isArray(await response.json())).toBe(true);
  });

  test('admin can set a goal and see progress + chart goal line', async ({ page }) => {
    await login(page);

    // Idempotency: clear any leftover body-fat goal from a previous run.
    const subjectsResponse = await page.request.get('/api/subjects');
    const firstSubject = (await subjectsResponse.json())[0].id as string;
    await page.request.delete(`/api/subjects/${firstSubject}/goals/grasaPct`);
    await page.reload();
    await page.getByRole('navigation', { name: 'Main' }).first().waitFor();

    // Dashboard → Goals card → add a body-fat target.
    await page.getByRole('button', { name: /agregar meta|add goal/i }).click();
    await page.getByLabel(/métrica|metric/i).selectOption('grasaPct');
    await page.getByLabel(/objetivo|target/i).fill('18');
    await page.getByRole('button', { name: /guardar cambios|save changes/i }).click();
    await expect(page.getByText(/meta guardada|goal saved/i).first()).toBeVisible();
    await expect(page.getByRole('progressbar').first()).toBeVisible();

    // History → composition charts show the dashed goal line label.
    await page.getByRole('navigation', { name: 'Main' }).first()
      .getByRole('button', { name: /historial|history/i }).click();
    await expect(page.getByText(/meta 18|goal 18/i).first()).toBeVisible();

    // Clean up so the test is repeatable.
    await page.getByRole('navigation', { name: 'Main' }).first()
      .getByRole('button', { name: /panel|dashboard/i }).click();
    await page.getByRole('button', { name: /editar meta|edit goal/i }).first().click();
    await page.getByRole('button', { name: /eliminar meta|delete goal/i }).click();
    await expect(page.getByText(/meta eliminada|goal deleted/i).first()).toBeVisible();
  });

  test('admin can bulk-import sessions from CSV', async ({ page }) => {
    await login(page);
    await page.getByRole('navigation', { name: 'Main' }).first()
      .getByRole('button', { name: /registrar|log data/i }).click();

    await page.getByRole('button', { name: /importar csv|import csv/i }).click();
    const csv = 'date,pesoKg,grasaPct\n2019-03-01,84.2,29.1\n2019-04-01,83.4,28.6\n';
    await page.locator('input[type="file"]').setInputFiles({
      name: 'history.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csv),
    });
    await expect(page.getByText(/listas para importar|ready to import/i)).toBeVisible();
    await page.getByRole('button', { name: /^importar$|^import$/i }).click();
    await expect(page.getByText(/sesiones importadas|sessions imported/i).first()).toBeVisible();
  });

  test('users tab shows the audit log with entries and filters', async ({ page }) => {
    await login(page);
    await page.getByRole('navigation', { name: 'Main' }).first()
      .getByRole('button', { name: /usuarios|users/i }).click();

    await expect(page.getByRole('heading', { name: /registro de actividad|activity log/i })).toBeVisible();
    // The seed/e2e runs themselves generate entries (session.upsert etc.).
    await expect(page.getByText(/session\.|user\.|goal\./).first()).toBeVisible();

    // Filtering by an action family narrows the list without erroring.
    await page.getByLabel(/acción|action/i).selectOption('session');
    await expect(page.getByText(/session\./).first()).toBeVisible();
  });

  test('password strength meter reacts while typing', async ({ page }) => {
    await login(page);
    await page.getByRole('navigation', { name: 'Main' }).first()
      .getByRole('button', { name: /usuarios|users/i }).click();

    const passwordInput = page.locator('#new-user-password');
    await passwordInput.fill('short');
    await expect(page.getByText(/demasiado corta|too short/i).first()).toBeVisible();
    await passwordInput.fill('Str0ng-Enough-Pass!');
    await expect(page.getByText(/fuerte|strong/i).first()).toBeVisible();
  });

  test('service worker registers and the page works offline (shell)', async ({ page, context }) => {
    await login(page);
    // Wait until the worker is fully active (shell precached on install).
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await context.setOffline(true);
    await page.reload();
    // The cached shell must answer offline (login screen or app chrome).
    await expect(page.getByText(/body composition tracker/i).first()).toBeVisible();
    await context.setOffline(false);
  });
});
