import { expect, type Page } from '@playwright/test';

export const ADMIN_USER = process.env.E2E_ADMIN_USER ?? 'admin';
export const ADMIN_PASS = process.env.E2E_ADMIN_PASS ?? '';

export async function login(page: Page, username = ADMIN_USER, password = ADMIN_PASS) {
  await page.goto('/');
  await page.getByLabel(/usuario|username/i).fill(username);
  await page.getByLabel(/contraseña|password/i).fill(password);
  await page.getByRole('button', { name: /entrar|log in/i }).click();
  await expect(page.getByRole('navigation', { name: 'Main' }).first()).toBeVisible();
}
