'use client';

import { Camera, MessageSquare, RefreshCw, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Spinner } from '@/components/ui/Spinner';
import { routes } from '@/config/navigation.config';
import { PERMISSION_MESSAGES, type MediaPermissionState } from '@/lib/media/media.types';

export function PermissionGate({
  permission,
  onRequest,
}: {
  permission: Exclude<MediaPermissionState, 'granted'>;
  onRequest: () => void;
}) {
  const message = PERMISSION_MESSAGES[permission];
  const blocked = permission !== 'unknown' && permission !== 'requesting';

  return (
    <div className="absolute inset-0 grid place-items-center bg-background/90 p-6 text-center backdrop-blur-sm">
      <div className="max-w-sm space-y-4">
        <span
          className={
            blocked
              ? 'mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-danger/10 text-danger-text'
              : 'mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-secondary'
          }
        >
          {permission === 'requesting' ? (
            <Spinner />
          ) : blocked ? (
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          ) : (
            <Camera className="h-7 w-7" aria-hidden="true" />
          )}
        </span>
        <div>
          <h2 className="font-semibold">{message.title}</h2>
          <p className="mt-1.5 text-sm text-muted">{message.description}</p>
        </div>
        <div className="flex flex-col justify-center gap-2 sm:flex-row">
          {permission !== 'requesting' && permission !== 'unsupported' && (
            <Button onClick={onRequest} leftIcon={blocked ? <RefreshCw className="h-4 w-4" /> : <Camera className="h-4 w-4" />}>
              {blocked ? 'Try again' : 'Allow camera & mic'}
            </Button>
          )}
          {blocked && (
            <ButtonLink href={routes.textChat} variant="secondary" leftIcon={<MessageSquare className="h-4 w-4" />}>
              Use text chat
            </ButtonLink>
          )}
        </div>
      </div>
    </div>
  );
}
