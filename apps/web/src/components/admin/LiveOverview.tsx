'use client';

import { Activity, MessageSquare, Repeat, Search, UserCheck, UserRound, Users, Video } from 'lucide-react';
import Link from 'next/link';
import { Card, CardHeader } from '@/components/ui/Card';
import { routes } from '@/config/navigation.config';
import { useAdminLive } from '@/providers/AdminLiveProvider';
import { ConnectionsTable } from './ConnectionsTable';
import { CountryTable } from './CountryTable';
import { StatCard } from './StatCard';
import { UserStatusCard } from './UserStatusCard';

export function LiveOverview() {
  const { snapshot } = useAdminLive();
  const totals = snapshot?.totals ?? null;

  return (
    <div className="space-y-6">
      <section aria-label="Live totals" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total active users" value={totals?.active ?? null} icon={Users} tone="primary" />
        <StatCard label="Guest users" value={totals?.guests ?? null} icon={UserRound} tone="secondary" />
        <StatCard label="Registered users" value={totals?.registered ?? null} icon={UserCheck} tone="accent" />
        <StatCard label="Searching for a partner" value={totals?.searching ?? null} icon={Search} tone="warning" />
        <StatCard label="Currently chatting" value={totals?.chatting ?? null} icon={Activity} tone="success" />
        <StatCard label="Active text chats" value={totals?.textChats ?? null} icon={MessageSquare} tone="primary" />
        <StatCard label="Active video chats" value={totals?.videoChats ?? null} icon={Video} tone="accent" />
        <StatCard
          label="Video chats via TURN relay"
          value={totals?.relayedVideoChats ?? null}
          icon={Repeat}
          tone="warning"
          hint="Using relay bandwidth right now"
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <CountryTable countries={snapshot?.countries ?? null} />
        <UserStatusCard totals={totals} />
      </div>

      <Card padded={false}>
        <div className="p-5 pb-0 sm:p-6 sm:pb-0">
          <CardHeader
            title="Live connections"
            description="Longest-running chats first."
            action={
              <Link href={routes.adminConnections} className="text-sm font-medium text-accent hover:underline">
                View all
              </Link>
            }
          />
        </div>
        <ConnectionsTable connections={snapshot?.connections ?? null} limit={5} />
      </Card>
    </div>
  );
}
