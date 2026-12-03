import { defineConfig, devices } from '@playwright/test';
import { API_PORT, CONTACT_EMAIL, E2E_ADMIN, FAKE_MEDIA_ARGS, WEB_PORT, WEB_URL } from './e2e/config';

const apiEnv = {
  NODE_ENV: 'development',
  PORT: String(API_PORT),
  LOG_LEVEL: 'warn',
  MONGODB_URI: 'memory',
  MONGODB_MEMORY_DB_PATH: '.data/e2e-mongodb',
  CORS_ORIGINS: WEB_URL,
  TRUST_PROXY: 'false',
  TRUST_CF_HEADER: 'false',
  JWT_SECRET: 'e2e-user-session-secret-0123456789abcdefghij',
  ADMIN_JWT_SECRET: 'e2e-admin-session-secret-0123456789abcdefgh',
  GUEST_TOKEN_SECRET: 'e2e-guest-token-secret-0123456789abcdefghij',
  DEV_ADMIN_EMAIL: E2E_ADMIN.email,
  DEV_ADMIN_USERNAME: E2E_ADMIN.username,
  DEV_ADMIN_PASSWORD: E2E_ADMIN.password,
  RATE_LIMIT_MULTIPLIER: '20',
  SOCKET_MAX_CONNECTIONS_PER_IP: '200',
  SOCKET_CONNECTIONS_PER_MINUTE_PER_IP: '2000',
  STUN_URLS: '',
  TURN_URLS: '',
};

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: { args: FAKE_MEDIA_ARGS },
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: /mobile\.spec\.ts/,
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
      testMatch: /mobile\.spec\.ts/,
    },
  ],
  webServer: [
    {
      name: 'api',
      cwd: '../server',
      command: `node -e "require('fs').rmSync('.data/e2e-mongodb',{recursive:true,force:true})" && npx tsx src/server.ts`,
      url: `http://localhost:${API_PORT}/api/v1/health`,
      env: apiEnv,
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      name: 'web',
      command: `npm run build && npx next start --port ${WEB_PORT}`,
      url: WEB_URL,
      env: {
        NEXT_DIST_DIR: '.next-e2e',
        NEXT_PUBLIC_API_URL: `http://localhost:${API_PORT}/api/v1`,
        NEXT_PUBLIC_SOCKET_URL: `http://localhost:${API_PORT}`,
        NEXT_PUBLIC_WEBRTC_RELAY_ONLY: 'false',
        NEXT_PUBLIC_SITE_URL: WEB_URL,
        NEXT_PUBLIC_CONTACT_EMAIL: CONTACT_EMAIL,
      },
      reuseExistingServer: false,
      timeout: 600_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
