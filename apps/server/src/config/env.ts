import { existsSync } from 'node:fs';
import { z } from 'zod';

const envFilePath = '.env';

if (existsSync(envFilePath)) {
  process.loadEnvFile(envFilePath);
}

export const MEMORY_MONGODB_URI = 'memory';

const booleanString = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const secret = (name: string) =>
  z.string({ error: `${name} is required` }).min(32, `${name} must be at least 32 characters`);

const optionalString = z
  .string()
  .optional()
  .transform((value) => (value && value.trim().length > 0 ? value.trim() : undefined));

const urlList = (pattern: RegExp, label: string) =>
  z
    .string()
    .optional()
    .transform((value) =>
      (value ?? '')
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
    )
    .refine((items) => items.every((item) => pattern.test(item)), `${label} entries must start with ${pattern.source}`);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(0).max(65535).default(4000),
    HOST: z.string().min(1).default('0.0.0.0'),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
    MONGODB_MEMORY_DB_PATH: z.string().default('.data/mongodb'),
    CORS_ORIGINS: z
      .string()
      .min(1, 'CORS_ORIGINS is required')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter((origin) => origin.length > 0),
      ),
    TRUST_PROXY: booleanString,
    TRUST_CF_HEADER: booleanString,
    JWT_SECRET: secret('JWT_SECRET'),
    ADMIN_JWT_SECRET: secret('ADMIN_JWT_SECRET'),
    GUEST_TOKEN_SECRET: secret('GUEST_TOKEN_SECRET'),
    COOKIE_DOMAIN: optionalString,
    DEV_ADMIN_EMAIL: optionalString,
    DEV_ADMIN_USERNAME: optionalString,
    DEV_ADMIN_PASSWORD: optionalString,
    STUN_URLS: urlList(/^stuns?:/, 'STUN_URLS'),
    TURN_URLS: urlList(/^turns?:/, 'TURN_URLS'),
    TURN_SECRET: optionalString,
    TURN_USERNAME: optionalString,
    TURN_CREDENTIAL: optionalString,
    TURN_CREDENTIAL_TTL_SECONDS: z.coerce.number().int().min(300).max(86_400).default(3600),
    RATE_LIMIT_MULTIPLIER: z.coerce.number().int().min(1).max(1000).default(1),
    SOCKET_MAX_CONNECTIONS_PER_IP: z.coerce.number().int().min(1).max(100_000).default(30),
    SOCKET_CONNECTIONS_PER_MINUTE_PER_IP: z.coerce.number().int().min(1).max(100_000).default(120),
  })
  .superRefine((data, ctx) => {
    const secrets = [data.JWT_SECRET, data.ADMIN_JWT_SECRET, data.GUEST_TOKEN_SECRET];
    if (new Set(secrets).size !== secrets.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['ADMIN_JWT_SECRET'],
        message: 'JWT_SECRET, ADMIN_JWT_SECRET and GUEST_TOKEN_SECRET must all be different',
      });
    }
    if (data.NODE_ENV === 'production' && data.MONGODB_URI === MEMORY_MONGODB_URI) {
      ctx.addIssue({
        code: 'custom',
        path: ['MONGODB_URI'],
        message: 'MONGODB_URI=memory is for development only; use a real MongoDB in production',
      });
    }
    if (data.TURN_URLS.length > 0 && !data.TURN_SECRET && !(data.TURN_USERNAME && data.TURN_CREDENTIAL)) {
      ctx.addIssue({
        code: 'custom',
        path: ['TURN_URLS'],
        message: 'TURN_URLS needs TURN_SECRET (coturn use-auth-secret) or TURN_USERNAME + TURN_CREDENTIAL',
      });
    }
    if (data.TURN_SECRET && data.TURN_SECRET.length < 32) {
      ctx.addIssue({ code: 'custom', path: ['TURN_SECRET'], message: 'TURN_SECRET must be at least 32 characters' });
    }
    if (data.NODE_ENV === 'production' && data.RATE_LIMIT_MULTIPLIER !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['RATE_LIMIT_MULTIPLIER'],
        message: 'RATE_LIMIT_MULTIPLIER is for tests only and must be 1 in production',
      });
    }
    if (data.NODE_ENV === 'production' && data.DEV_ADMIN_PASSWORD) {
      ctx.addIssue({
        code: 'custom',
        path: ['DEV_ADMIN_PASSWORD'],
        message: 'DEV_ADMIN_* variables are not allowed in production; use npm run admin:create',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    process.stderr.write(`Invalid environment configuration:\n${z.prettifyError(result.error)}\n`);
    process.exit(1);
  }
  return result.data;
}

export const env: Env = loadEnv();
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
