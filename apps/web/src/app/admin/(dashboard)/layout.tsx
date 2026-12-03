import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/AdminShell';
import { AdminLiveProvider } from '@/providers/AdminLiveProvider';
import { AdminSessionProvider } from '@/providers/AdminSessionProvider';

export const metadata: Metadata = {
  title: {
    default: 'Admin',
    template: '%s · Admin',
  },
  robots: { index: false, follow: false },
};

export default function AdminDashboardLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <AdminSessionProvider>
      <AdminLiveProvider>
        <AdminShell>{children}</AdminShell>
      </AdminLiveProvider>
    </AdminSessionProvider>
  );
}
