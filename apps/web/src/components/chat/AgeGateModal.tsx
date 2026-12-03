'use client';

import { ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { appConfig } from '@/config/app.config';
import { routes } from '@/config/navigation.config';

export function AgeGateModal({
  open,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      size="sm"
      title={`Are you ${appConfig.minimumAge} or older?`}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            No, take me back
          </Button>
          <Button onClick={onConfirm} leftIcon={<ShieldCheck className="h-4 w-4" />}>
            Yes, I am {appConfig.minimumAge}+
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted">
        {appConfig.name} is for adults only. By continuing you confirm your age and agree to the{' '}
        <Link href={routes.terms} className="text-accent underline underline-offset-2">
          Terms
        </Link>{' '}
        and{' '}
        <Link href={routes.privacy} className="text-accent underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>
    </Modal>
  );
}
