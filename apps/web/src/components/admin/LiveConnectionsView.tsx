'use client';

import { Card } from '@/components/ui/Card';
import { useAdminLive } from '@/providers/AdminLiveProvider';
import { ConnectionsTable } from './ConnectionsTable';

export function LiveConnectionsView() {
  const { snapshot } = useAdminLive();
  return (
    <Card padded={false}>
      <ConnectionsTable connections={snapshot?.connections ?? null} />
    </Card>
  );
}
