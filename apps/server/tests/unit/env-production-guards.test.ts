import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const serverRoot = path.resolve(import.meta.dirname, '../..');
const base = {
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/x',
  CORS_ORIGINS: 'https://example.com',
  JWT_SECRET: 'p'.repeat(40),
  ADMIN_JWT_SECRET: 'q'.repeat(40),
  GUEST_TOKEN_SECRET: 'r'.repeat(40),
};

function loadEnv(extra: Record<string, string>) {
  const result = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', "await import('../src/config/env.ts'); console.log('ENV_OK');"], {
    cwd: path.join(serverRoot, 'tests'),
    env: { PATH: process.env.PATH ?? '', SystemRoot: process.env.SystemRoot ?? '', ...base, ...extra },
    encoding: 'utf8',
  });
  return { ok: result.stdout.includes('ENV_OK'), output: `${result.stdout}${result.stderr}` };
}

describe('production environment guards', () => {
  it('accepts a valid production configuration', () => {
    const result = loadEnv({});
    expect(result.output).toContain('ENV_OK');
  }, 30_000);

  it.each([
    ['RATE_LIMIT_MULTIPLIER', { RATE_LIMIT_MULTIPLIER: '10' }],
    ['MONGODB_URI', { MONGODB_URI: 'memory' }],
    ['DEV_ADMIN_PASSWORD', { DEV_ADMIN_PASSWORD: 'whatever-password' }],
    ['ADMIN_JWT_SECRET', { ADMIN_JWT_SECRET: 'p'.repeat(40) }],
    ['TURN_URLS', { TURN_URLS: 'turn:turn.example.com:3478' }],
  ])('refuses to start with an unsafe %s', (field, extra) => {
    const result = loadEnv(extra as Record<string, string>);
    expect(result.ok).toBe(false);
    expect(result.output).toContain(field);
  }, 30_000);
});
