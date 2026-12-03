import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { ensureAdminAccount, parseAdminAccountInput } from './admin-accounts.js';

export async function seedDevelopmentAdmin(): Promise<void> {
  if (env.NODE_ENV !== 'development' || !env.DEV_ADMIN_EMAIL || !env.DEV_ADMIN_PASSWORD) {
    return;
  }
  try {
    const input = parseAdminAccountInput({
      email: env.DEV_ADMIN_EMAIL,
      username: env.DEV_ADMIN_USERNAME ?? 'admin',
      password: env.DEV_ADMIN_PASSWORD,
    });
    const result = await ensureAdminAccount(input, { resetPassword: true });
    logger.info(`Development admin ${input.email}: ${result}`);
  } catch (error) {
    logger.error({ reason: error instanceof Error ? error.message : String(error) }, 'Could not seed development admin');
  }
}
