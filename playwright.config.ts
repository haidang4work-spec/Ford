import { defineConfig, devices } from '@playwright/test';

// Bộ e2e đầy đủ (E2E_FULL=1 E2E_ALLOW_WIPE=1): dọn dữ liệu trước, chạy tuần tự, auth.spec.ts chạy
// trước tiên để tạo quản trị đầu tiên, các file còn lại chạy sau.
const full = !!process.env.E2E_FULL;
const authSpec = /full[\\/]auth\.spec\.ts/;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: 'http://localhost:3000' },
  ...(full
    ? {
        globalSetup: './e2e/full/global-setup.ts',
        workers: 1,
        projects: [
          { name: 'full-auth', testMatch: authSpec, use: { ...devices['Desktop Chrome'] } },
          {
            name: 'chromium',
            testIgnore: authSpec,
            dependencies: ['full-auth'],
            use: { ...devices['Desktop Chrome'] },
          },
        ],
      }
    : { projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }] }),
  webServer: {
    command: 'npm run dev',
    port: 3000,
    reuseExistingServer: !process.env.CI,
  },
});
