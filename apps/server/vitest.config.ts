import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      PORT: '0',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/stranger_chat_test',
      CORS_ORIGINS: 'http://localhost:3000',
      TRUST_PROXY: 'false',
      JWT_SECRET: 'test-user-secret-0123456789abcdefghijklmnop',
      ADMIN_JWT_SECRET: 'test-admin-secret-0123456789abcdefghijklmno',
      GUEST_TOKEN_SECRET: 'test-guest-secret-0123456789abcdefghijklmno',
    },
    hookTimeout: 120_000,
    testTimeout: 30_000,
    fileParallelism: false,
  },
});
