import type { Metadata } from 'next';
import { AdminOnly } from '@/components/admin/AdminOnly';
import { AdminPageHeader } from '@/components/admin/AdminShell';
import { ReportsPanel } from '@/components/admin/ReportsPanel';

export const metadata: Metadata = {
  title: 'Reports',
};

export default function AdminReportsPage() {
  return (
    <AdminOnly>
      <AdminPageHeader title="Reports" description="Review reports submitted by users during chats." />
      <ReportsPanel />
    </AdminOnly>
  );
}
