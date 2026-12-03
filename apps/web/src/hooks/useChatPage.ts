'use client';

import { useCallback, useState } from 'react';
import type { ReportSubmission } from '@/components/chat/ReportDialog';
import type { ChatSession } from '@/lib/chat/chat-session.types';
import { useToast } from '@/providers/ToastProvider';
import { useAgeConsent } from './useAgeConsent';

export function useChatPage(session: ChatSession, canStart: () => boolean = () => true) {
  const { notify } = useToast();
  const { confirmed, confirm } = useAgeConsent();
  const [ageGateOpen, setAgeGateOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const requestStart = useCallback(() => {
    if (!canStart()) {
      return;
    }
    if (!confirmed) {
      setAgeGateOpen(true);
      return;
    }
    session.start();
  }, [canStart, confirmed, session]);

  const confirmAge = useCallback(() => {
    confirm();
    setAgeGateOpen(false);
    if (canStart()) {
      session.start();
    }
  }, [canStart, confirm, session]);

  const submitReport = useCallback(
    async (submission: ReportSubmission) => {
      await session.report(submission);
      notify({ tone: 'success', title: 'Report sent', description: 'Thanks for helping keep the community safe.' });
    },
    [notify, session],
  );

  return {
    requestStart,
    ageGate: { open: ageGateOpen, onConfirm: confirmAge, onCancel: () => setAgeGateOpen(false) },
    report: { open: reportOpen, onOpen: () => setReportOpen(true), onClose: () => setReportOpen(false), onSubmit: submitReport },
  };
}
