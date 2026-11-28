import { defineConfig, devices } from '@playwright/test';

// PW_PORT lets the suite reuse a preview server that is already running.
const PORT = Number(process.env.PW_PORT ?? 4317);
const CI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : undefined,
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  // Tests run against the production build, exactly what GitHub Pages would serve.
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !CI,
    timeout: 60_000,
  },
  projects: [
    { name: 'e2e', testMatch: /.*\.e2e\.ts/, use: { ...devices['Desktop Chrome'] } },
    { name: 'e2e-mobile', testMatch: /.*\.e2e\.ts/, grep: /@mobile/, use: { ...devices['Pixel 7'] } },
    { name: 'a11y', testMatch: /.*\.a11y\.ts/, use: { ...devices['Desktop Chrome'] } },
  ],
});
