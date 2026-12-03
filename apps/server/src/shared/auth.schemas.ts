import { z } from 'zod';

export const AUTH_LIMITS = {
  usernameMin: 3,
  usernameMax: 20,
  passwordMin: 8,
  passwordMax: 128,
} as const;

const USERNAME_MIN = AUTH_LIMITS.usernameMin;
const USERNAME_MAX = AUTH_LIMITS.usernameMax;
const PASSWORD_MIN = AUTH_LIMITS.passwordMin;
const PASSWORD_MAX = AUTH_LIMITS.passwordMax;

export const emailSchema = z.string().trim().toLowerCase().min(1, 'Email is required').max(254).pipe(z.email('Enter a valid email address'));

export const usernameSchema = z
  .string()
  .trim()
  .min(USERNAME_MIN, `Username must be at least ${USERNAME_MIN} characters`)
  .max(USERNAME_MAX, `Username must be at most ${USERNAME_MAX} characters`)
  .regex(/^[a-zA-Z0-9_]+$/, 'Only letters, numbers and underscores');

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters`)
  .max(PASSWORD_MAX, `Password must be at most ${PASSWORD_MAX} characters`);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(PASSWORD_MAX),
});

const registerFields = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
  acceptTerms: z.literal(true, { error: 'You must be 18+ and accept the terms' }),
});

const registerPasswordPair = registerFields.pick({ password: true, confirmPassword: true });

export const registerSchema = registerFields.refine((data) => data.password === data.confirmPassword, {
  path: ['confirmPassword'],
  message: 'Passwords do not match',
  when: (payload) => registerPasswordPair.safeParse(payload.value).success,
});

export const changeUsernameSchema = z.object({ username: usernameSchema });

const changePasswordFields = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema,
  confirmPassword: z.string(),
});

const changePasswordPair = changePasswordFields.pick({ newPassword: true, confirmPassword: true });
const changePasswordNewVsCurrent = changePasswordFields.pick({ currentPassword: true, newPassword: true });

export const changePasswordSchema = changePasswordFields
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
    when: (payload) => changePasswordPair.safeParse(payload.value).success,
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    message: 'New password must be different',
    when: (payload) => changePasswordNewVsCurrent.safeParse(payload.value).success,
  });

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Password is required').max(PASSWORD_MAX),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ChangeUsernameInput = z.infer<typeof changeUsernameSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
