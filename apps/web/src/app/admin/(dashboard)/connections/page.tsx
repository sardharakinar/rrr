import type { Metadata } from 'next';
import { AdminOnly } from '@/components/admin/AdminOnly';
import { AdminPageHeader } from '@/components/admin/AdminShell';
import { LiveConnectionsView } from '@/components/admin/LiveConnectionsView';

export const metadata: Metadata = {
  title: 'Live connections',
};

export default function AdminConnectionsPage() {
  return (
    <AdminOnly>
      <AdminPageHeader
        title="Live connections"
        description="Every active chat right now. Only approximate countries are shown — never IPs or identities."
      />
      <LiveConnectionsView />
    </AdminOnly>
  );
}
