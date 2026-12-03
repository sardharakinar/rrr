import { UserModel, type UserDocument } from '../../models/user.model.js';
import { ERROR_CODES } from '../../shared/index.js';
import { AppError } from '../../utils/app-error.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';
import { conflictForDuplicate } from '../auth/auth.service.js';

async function assertPassword(user: UserDocument, password: string, field: string): Promise<void> {
  const withHash = await UserModel.findById(user._id).select('+passwordHash');
  if (!withHash || !(await verifyPassword(withHash.passwordHash, password))) {
    throw new AppError(400, ERROR_CODES.INVALID_CREDENTIALS, 'Password is incorrect', { [field]: 'Password is incorrect' });
  }
}

export async function changeUsername(user: UserDocument, username: string): Promise<UserDocument> {
  user.username = username;
  try {
    return await user.save();
  } catch (error) {
    throw conflictForDuplicate(error) ?? error;
  }
}

export async function changePassword(user: UserDocument, currentPassword: string, newPassword: string): Promise<UserDocument> {
  await assertPassword(user, currentPassword, 'currentPassword');
  const passwordHash = await hashPassword(newPassword);
  const updated = await UserModel.findOneAndUpdate(
    { _id: user._id },
    { $set: { passwordHash }, $inc: { tokenVersion: 1 } },
    { returnDocument: 'after' },
  );
  if (!updated) {
    throw new AppError(401, ERROR_CODES.UNAUTHORIZED, 'Please log in');
  }
  return updated;
}

export async function deleteAccount(user: UserDocument, password: string): Promise<void> {
  await assertPassword(user, password, 'password');
  await UserModel.deleteOne({ _id: user._id });
}
