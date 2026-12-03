import Link from 'next/link';
import { AuthCard } from '@/components/auth/AuthCard';
import { RegisterForm } from '@/components/auth/RegisterForm';
import { routes } from '@/config/navigation.config';
import { privatePageMetadata } from '@/lib/seo/metadata';

export const metadata = privatePageMetadata('Create account');

export default function RegisterPage() {
  return (
    <AuthCard
      title="Create your account"
      subtitle="Optional — guests can chat too. We only store your username, email and a hashed password."
      footer={
        <>
          Already have an account?{' '}
          <Link href={routes.login} className="font-medium text-accent hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
