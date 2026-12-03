import { UserModel } from '../../models/user.model.js';
import { emailSchema, passwordSchema, usernameSchema } from '../../shared/index.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';

export interface AdminAccountInput {
  email: string;
  username: string;
  password: string;
}

export type EnsureAdminResult = 'created' | 'promoted' | 'password-reset' | 'unchanged';

export function parseAdminAccountInput(input: Record<keyof AdminAccountInput, string | undefined>): AdminAccountInput {
  return {
    email: emailSchema.parse(input.email ?? ''),
    username: usernameSchema.parse(input.username ?? ''),
    password: passwordSchema.parse(input.password ?? ''),
  };
}

export async function ensureAdminAccount(
  input: AdminAccountInput,
  options: { resetPassword: boolean },
): Promise<EnsureAdminResult> {
  const existing = await UserModel.findOne({ email: input.email }).select('+passwordHash');
  if (!existing) {
    await UserModel.create({
      email: input.email,
      username: input.username,
      passwordHash: await hashPassword(input.password),
      role: 'admin',
      termsAcceptedAt: new Date(),
    });
    return 'created';
  }

  const promote = existing.role !== 'admin';
  const resetPassword = options.resetPassword && !(await verifyPassword(existing.passwordHash, input.password));
  if (!promote && !resetPassword) {
    return 'unchanged';
  }

  const update: Record<string, unknown> = {};
  if (promote) {
    update.role = 'admin';
  }
  if (resetPassword) {
    update.passwordHash = await hashPassword(input.password);
  }
  await UserModel.updateOne({ _id: existing._id }, { $set: update, $inc: { tokenVersion: 1 } });
  return promote ? 'promoted' : 'password-reset';
}
