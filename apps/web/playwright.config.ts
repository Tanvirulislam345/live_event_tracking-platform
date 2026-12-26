import { defineConfig, devices } from '@playwright/test';

// Other ports than the real app, so the tests can run beside it.
const API_PORT = '4200';
const WEB_PORT = '3200';
const API_URL = `http://localhost:${API_PORT}`;
const WEB_URL = `http://localhost:${WEB_PORT}`;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // All tests share one event. Each test uses its own rows, so they do not disturb each other.
  workers: 3,
  timeout: 90_000,
  use: { ...devices['Desktop Chrome'], baseURL: WEB_URL, trace: 'retain-on-failure' },
  webServer: [
    {
      command: 'npm run build -w api && node apps/api/test/support/e2e-stack.ts',
      cwd: '../..',
      url: `${API_URL}/health`,
      env: { API_PORT, WEB_ORIGIN: WEB_URL, SEED_USER_PASSWORD: 'test-password' },
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
      timeout: 180_000,
    },
    {
      command: 'npm run build && npm start',
      url: WEB_URL,
      env: { NEXT_PUBLIC_API_URL: API_URL, PORT: WEB_PORT },
      timeout: 180_000,
    },
  ],
});
