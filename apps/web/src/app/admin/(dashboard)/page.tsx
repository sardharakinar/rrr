import type { Metadata } from 'next';
import { AdminOnly } from '@/components/admin/AdminOnly';
import { AdminPageHeader } from '@/components/admin/AdminShell';
import { LiveOverview } from '@/components/admin/LiveOverview';

export const metadata: Metadata = {
  title: 'Overview',
};

export default function AdminOverviewPage() {
  return (
    <AdminOnly>
      <AdminPageHeader title="Live overview" description="Real-time activity. Nothing on this page is stored." />
      <LiveOverview />
    </AdminOnly>
  );
}
