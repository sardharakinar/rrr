import { Schema, model, type InferSchemaType } from 'mongoose';
import { AUTH_LIMITS } from '../shared/auth.schemas.js';
import type { UserDto } from '../shared/user.types.js';

export const USER_ROLES = ['user', 'admin'] as const;

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    username: {
      type: String,
      required: true,
      trim: true,
      minlength: AUTH_LIMITS.usernameMin,
      maxlength: AUTH_LIMITS.usernameMax,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, default: 'user', required: true },
    tokenVersion: { type: Number, default: 0, required: true },
    failedLoginCount: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, default: null, select: false },
    termsAcceptedAt: { type: Date, required: true },
  },
  {
    timestamps: true,
    strict: 'throw',
    versionKey: false,
    autoIndex: false,
    autoCreate: false,
  },
);

userSchema.index({ username: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export type User = InferSchemaType<typeof userSchema>;

export const UserModel = model('User', userSchema);

export type UserDocument = ReturnType<(typeof UserModel)['hydrate']>;

export function toUserDto(user: UserDocument): UserDto {
  return {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}

export function duplicateKeyField(error: unknown): 'email' | 'username' | null {
  if (typeof error !== 'object' || error === null || (error as { code?: unknown }).code !== 11000) {
    return null;
  }
  const keyPattern = (error as { keyPattern?: Record<string, unknown> }).keyPattern ?? {};
  if ('email' in keyPattern) {
    return 'email';
  }
  if ('username' in keyPattern) {
    return 'username';
  }
  return null;
}
