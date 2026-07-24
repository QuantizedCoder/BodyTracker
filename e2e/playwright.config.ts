import { defineConfig, devices } from '@playwright/test';

/**
 * E2E suite — runs against a deployed compose stack.
 *
 *   BASE_URL          where the frontend is served (default http://localhost:7777)
 *   E2E_ADMIN_USER    admin username (default admin)
 *   E2E_ADMIN_PASS    admin password (required)
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: false, // tests share one database — keep them ordered
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:7777',
    trace: 'on-first-retry',
    locale: 'es-ES',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // iPhone viewport emulated in Chromium so the suite runs without
    // WebKit's system-library install (which needs root).
    { name: 'mobile', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
  ],
});
