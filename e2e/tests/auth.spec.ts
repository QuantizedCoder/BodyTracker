import { test, expect } from '@playwright/test';
import { login, ADMIN_USER } from './helpers';

test.describe('authentication', () => {
  test('rejects wrong credentials with a friendly error', async ({ page }) => {
    await page.goto('/');
    // Random username so repeated suite runs never trip the per-account
    // login rate limiter for the real admin.
    await page.getByLabel(/usuario|username/i).fill(`nobody-${Date.now()}`);
    await page.getByLabel(/contraseña|password/i).fill('definitely-wrong-password');
    await page.getByRole('button', { name: /entrar|log in/i }).click();
    await expect(page.getByRole('alert')).toContainText(/incorrectos|wrong/i);
  });

  test('unauthenticated API requests are rejected', async ({ request }) => {
    const me = await request.get('/api/auth/me');
    expect(me.status()).toBe(401);
    const users = await request.get('/api/admin/users');
    expect(users.status()).toBe(401);
  });

  test('logs in and out as admin', async ({ page }) => {
    await login(page);
    // Admin sees all five tabs, including the two admin-only ones.
    const nav = page.getByRole('navigation', { name: 'Main' }).first();
    for (const name of [/panel|dashboard/i, /detalle|detail/i, /historial|history/i, /registrar|log data/i, /usuarios|users/i]) {
      await expect(nav.getByRole('button', { name })).toBeVisible();
    }
    // Log out returns to the login card (desktop shows it in the sidebar,
    // mobile in the header — click whichever is visible).
    await page.getByRole('button', { name: /salir|log out/i }).filter({ visible: true }).first().click();
    await expect(page.getByRole('button', { name: /entrar|log in/i })).toBeVisible();
  });
});
