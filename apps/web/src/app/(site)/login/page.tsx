import Link from 'next/link';
import { AuthCard } from '@/components/auth/AuthCard';
import { LoginForm } from '@/components/auth/LoginForm';
import { routes } from '@/config/navigation.config';
import { privatePageMetadata } from '@/lib/seo/metadata';

export const metadata = privatePageMetadata('Log in');

export default function LoginPage() {
  return (
    <AuthCard
      title="Welcome back"
      subtitle="Log in to your account. You can also chat as a guest without one."
      footer={
        <>
          New here?{' '}
          <Link href={routes.register} className="font-medium text-accent hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthCard>
  );
}
