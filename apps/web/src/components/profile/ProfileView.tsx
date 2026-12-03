'use client';

import { CalendarDays, Mail, ShieldCheck } from 'lucide-react';
import { RequireUser } from '@/components/auth/RequireUser';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import type { UserDto } from '@/shared/user.types';
import { ChangePasswordForm, ChangeUsernameForm, DeleteAccountCard } from './ProfileForms';

function ProfileContent({ user }: { user: UserDto }) {
  const memberSince = new Date(user.createdAt).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div className="space-y-6">
      <Card className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-primary to-accent text-2xl font-bold uppercase">
          {user.username.charAt(0)}
        </span>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-bold">{user.username}</h1>
            <Badge tone="primary">Registered</Badge>
            {user.role === 'admin' && (
              <Badge tone="accent">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" /> Admin
              </Badge>
            )}
          </div>
          <ul className="flex flex-col gap-1 text-sm text-muted sm:flex-row sm:gap-5">
            <li className="inline-flex min-w-0 items-center gap-1.5">
              <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{user.email}</span>
            </li>
            <li className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Member since {memberSince}
            </li>
          </ul>
        </div>
      </Card>

      <ChangeUsernameForm key={user.username} user={user} />
      <ChangePasswordForm />
      <DeleteAccountCard />
    </div>
  );
}

export function ProfileView() {
  return <RequireUser>{(user) => <ProfileContent user={user} />}</RequireUser>;
}
