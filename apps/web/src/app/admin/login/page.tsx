import { ShieldCheck } from 'lucide-react';
import { AuthCard } from '@/components/auth/AuthCard';
import { LoginForm } from '@/components/auth/LoginForm';
import { Logo } from '@/components/ui/Logo';
import { privatePageMetadata } from '@/lib/seo/metadata';

export const metadata = privatePageMetadata('Admin sign in', { follow: false });

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-16 items-center px-4 sm:px-6">
        <Logo />
      </header>
      <main className="flex flex-1 items-center justify-center">
        <AuthCard
          title="Admin sign in"
          subtitle="Restricted area. Admin accounts are created by the server owner only."
          footer={
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" /> Authorised administrators only.
            </span>
          }
        >
          <LoginForm variant="admin" />
        </AuthCard>
      </main>
    </div>
  );
}
