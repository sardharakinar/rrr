'use client';

import { UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import { appConfig } from '@/config/app.config';
import { routes } from '@/config/navigation.config';
import { useZodForm } from '@/hooks/useZodForm';
import { safeReturnPath } from '@/lib/auth/redirects';
import { useAuth } from '@/providers/AuthProvider';
import { AUTH_LIMITS, registerSchema, type RegisterInput } from '@/shared/auth.schemas';

const initialValues = { username: '', email: '', password: '', confirmPassword: '', acceptTerms: false };

export function RegisterForm() {
  const router = useRouter();
  const { register } = useAuth();

  const onValid = useCallback(
    async (input: RegisterInput) => {
      await register(input);
      router.replace(safeReturnPath(routes.home));
    },
    [register, router],
  );

  const { values, errors, status, formError, handleChange, handleSubmit } = useZodForm(registerSchema, initialValues, onValid);

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && <Alert tone="danger">{formError}</Alert>}
      <Input
        label="Username"
        name="username"
        autoComplete="username"
        value={values.username}
        onChange={handleChange}
        error={errors.username}
        hint={`${AUTH_LIMITS.usernameMin}–${AUTH_LIMITS.usernameMax} characters: letters, numbers, underscores`}
        required
      />
      <Input
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        value={values.email}
        onChange={handleChange}
        error={errors.email}
        required
      />
      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        value={values.password}
        onChange={handleChange}
        error={errors.password}
        hint={`At least ${AUTH_LIMITS.passwordMin} characters`}
        required
      />
      <Input
        label="Confirm password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        value={values.confirmPassword}
        onChange={handleChange}
        error={errors.confirmPassword}
        required
      />
      <Checkbox
        name="acceptTerms"
        checked={values.acceptTerms}
        onChange={handleChange}
        error={errors.acceptTerms}
        label={
          <>
            I am {appConfig.minimumAge} or older and agree to the{' '}
            <Link href={routes.terms} className="text-accent underline underline-offset-2">
              Terms
            </Link>{' '}
            and{' '}
            <Link href={routes.privacy} className="text-accent underline underline-offset-2">
              Privacy Policy
            </Link>
            .
          </>
        }
      />
      <Button type="submit" className="w-full" loading={status === 'submitting' || status === 'success'} leftIcon={<UserPlus className="h-4 w-4" />}>
        Create account
      </Button>
    </form>
  );
}
