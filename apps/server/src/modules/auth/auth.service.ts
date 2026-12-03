import { appConfig } from '../../config/app.config.js';
import { duplicateKeyField, UserModel, type UserDocument } from '../../models/user.model.js';
import { ERROR_CODES, type RegisterInput } from '../../shared/index.js';
import { AppError } from '../../utils/app-error.js';
import { burnPasswordCheck, hashPassword, verifyPassword } from '../../utils/password.js';

export function conflictForDuplicate(error: unknown): AppError | null {
  const field = duplicateKeyField(error);
  if (field === 'email') {
    return new AppError(409, ERROR_CODES.EMAIL_TAKEN, 'An account with this email already exists', {
      email: 'This email is already registered',
    });
  }
  if (field === 'username') {
    return new AppError(409, ERROR_CODES.USERNAME_TAKEN, 'This username is taken', {
      username: 'This username is taken',
    });
  }
  return null;
}

export async function registerUser(input: RegisterInput): Promise<UserDocument> {
  const passwordHash = await hashPassword(input.password);
  try {
    return await UserModel.create({
      email: input.email,
      username: input.username,
      passwordHash,
      role: 'user',
      termsAcceptedAt: new Date(),
    });
  } catch (error) {
    throw conflictForDuplicate(error) ?? error;
  }
}

function invalidCredentials(): AppError {
  return new AppError(401, ERROR_CODES.INVALID_CREDENTIALS, 'Invalid email or password');
}

function lockedError(lockUntil: Date): AppError {
  const minutes = Math.max(1, Math.ceil((lockUntil.getTime() - Date.now()) / 60_000));
  return new AppError(
    429,
    ERROR_CODES.ACCOUNT_LOCKED,
    `Too many failed attempts. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
  );
}

async function recordFailedAttempt(user: UserDocument): Promise<void> {
  const { maxFailedAttempts, lockDurationMs } = appConfig.auth.lockout;
  const updated = await UserModel.findOneAndUpdate(
    { _id: user._id },
    { $inc: { failedLoginCount: 1 } },
    { returnDocument: 'after', projection: { failedLoginCount: 1 } },
  );
  if (updated && (updated.failedLoginCount ?? 0) >= maxFailedAttempts) {
    await UserModel.updateOne(
      { _id: user._id },
      { $set: { lockUntil: new Date(Date.now() + lockDurationMs), failedLoginCount: 0 } },
    );
  }
}

export async function authenticate(email: string, password: string, options: { requireAdmin: boolean }): Promise<UserDocument> {
  const user = await UserModel.findOne({ email }).select('+passwordHash +failedLoginCount +lockUntil');
  if (!user) {
    await burnPasswordCheck(password);
    throw invalidCredentials();
  }

  if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
    throw lockedError(user.lockUntil);
  }

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    await recordFailedAttempt(user);
    throw invalidCredentials();
  }

  if ((user.failedLoginCount ?? 0) > 0 || user.lockUntil) {
    await UserModel.updateOne({ _id: user._id }, { $set: { failedLoginCount: 0, lockUntil: null } });
  }

  if (options.requireAdmin && user.role !== 'admin') {
    throw invalidCredentials();
  }

  return user;
}
