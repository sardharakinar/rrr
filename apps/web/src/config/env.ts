import { z } from 'zod';

const isProductionBuild = process.env.NODE_ENV === 'production';

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

const publicEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z.url(),
  NEXT_PUBLIC_SOCKET_URL: z.url(),
  NEXT_PUBLIC_WEBRTC_RELAY_ONLY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  NEXT_PUBLIC_SITE_URL: isProductionBuild
    ? z.url({ error: 'NEXT_PUBLIC_SITE_URL is required for production builds (the public website address)' })
    : z.url().default('http://localhost:3000'),
  NEXT_PUBLIC_CONTACT_EMAIL: optionalString.pipe(z.email().optional()),
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: optionalString,
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

const parsed = publicEnvSchema.safeParse({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_SOCKET_URL: process.env.NEXT_PUBLIC_SOCKET_URL,
  NEXT_PUBLIC_WEBRTC_RELAY_ONLY: process.env.NEXT_PUBLIC_WEBRTC_RELAY_ONLY,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_CONTACT_EMAIL: process.env.NEXT_PUBLIC_CONTACT_EMAIL,
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
});

if (!parsed.success) {
  throw new Error(`Invalid public environment configuration:\n${z.prettifyError(parsed.error)}`);
}

export const publicEnv: PublicEnv = parsed.data;
