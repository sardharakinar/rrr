'use client';

import { LogIn } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { routes } from '@/config/navigation.config';
import { useZodForm } from '@/hooks/useZodForm';
import { adminAuthApi } from '@/lib/api/auth.api';
import { safeReturnPath } from '@/lib/auth/redirects';
import { useAuth } from '@/providers/AuthProvider';
import { loginSchema, type LoginInput } from '@/shared/auth.schemas';

const initialValues = { email: '', password: '' };

export function LoginForm({ variant = 'user' }: { variant?: 'user' | 'admin' }) {
  const router = useRouter();
  const { login } = useAuth();

  const onValid = useCallback(
    async (input: LoginInput) => {
      if (variant === 'admin') {
        await adminAuthApi.login(input);
        router.replace(safeReturnPath(routes.adminOverview));
        return;
      }
      await login(input);
      router.replace(safeReturnPath(routes.home));
    },
    [login, router, variant],
  );

  const { values, errors, status, formError, handleChange, handleSubmit } = useZodForm(loginSchema, initialValues, onValid);
  const busy = status === 'submitting' || status === 'success';

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && <Alert tone="danger">{formError}</Alert>}
      <Input
        label="Email"
        name="email"
        type="email"
        autoComplete={variant === 'admin' ? 'username' : 'email'}
        value={values.email}
        onChange={handleChange}
        error={errors.email}
        required
      />
      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        value={values.password}
        onChange={handleChange}
        error={errors.password}
        required
      />
      <Button type="submit" className="w-full" loading={busy} leftIcon={<LogIn className="h-4 w-4" />}>
        {variant === 'admin' ? 'Sign in to dashboard' : 'Log in'}
      </Button>
    </form>
  );
}
