'use client';

import { Flag } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { CHAT_LIMITS } from '@/shared/chat.types';
import { cn } from '@/lib/utils/cn';
import { REPORT_REASONS, type ReportReason } from '@/shared/chat.types';

export interface ReportSubmission {
  reason: ReportReason;
  details?: string;
}

export function ReportDialog({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (report: ReportSubmission) => Promise<void>;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (submitting) {
      return;
    }
    setReason(null);
    setDetails('');
    setError(null);
    onClose();
  };

  const submit = async () => {
    if (!reason) {
      setError('Please choose a reason.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const trimmed = details.trim();
      await onSubmit(trimmed ? { reason, details: trimmed } : { reason });
      setSubmitting(false);
      setReason(null);
      setDetails('');
      onClose();
    } catch (submitError) {
      setSubmitting(false);
      setError(submitError instanceof Error ? submitError.message : 'Could not send the report. Please try again.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      dismissible={!submitting}
      title="Report this stranger"
      description="Reports are reviewed by moderators. The stranger is not told who reported them."
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={submit} loading={submitting} leftIcon={<Flag className="h-4 w-4" />}>
            Send report
          </Button>
        </>
      }
    >
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">What happened?</legend>
        {REPORT_REASONS.map((option) => (
          <label
            key={option.value}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-colors',
              reason === option.value ? 'border-danger/60 bg-danger/10' : 'border-border hover:bg-card-hover',
            )}
          >
            <input
              type="radio"
              name="report-reason"
              value={option.value}
              checked={reason === option.value}
              onChange={() => {
                setReason(option.value);
                setError(null);
              }}
              className="h-4 w-4 accent-danger"
            />
            {option.label}
          </label>
        ))}
      </fieldset>
      <div className="mt-4">
        <Textarea
          label="Details (optional)"
          value={details}
          maxLength={CHAT_LIMITS.reportDetailsMaxLength}
          onChange={(event) => setDetails(event.target.value)}
          hint={`${details.length}/${CHAT_LIMITS.reportDetailsMaxLength} characters`}
          rows={3}
        />
      </div>
      {error && (
        <Alert tone="danger" className="mt-4">
          {error}
        </Alert>
      )}
    </Modal>
  );
}
