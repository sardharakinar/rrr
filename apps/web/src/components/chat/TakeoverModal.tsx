'use client';

import { MonitorSmartphone } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

export function TakeoverModal({ open, onTakeOver, onCancel }: { open: boolean; onTakeOver: () => void; onCancel: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      size="sm"
      title="You're already chatting in another tab"
      description="You can only have one active chat at a time."
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onTakeOver} leftIcon={<MonitorSmartphone className="h-4 w-4" />}>
            Use this tab instead
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted">Continuing here will end the chat in your other tab.</p>
    </Modal>
  );
}
