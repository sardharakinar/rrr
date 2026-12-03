export const CHAT_MODES = ['text', 'video'] as const;
export type ChatMode = (typeof CHAT_MODES)[number];

export const REPORT_REASON_VALUES = [
  'nudity_sexual',
  'harassment',
  'hate_speech',
  'spam_scam',
  'underage',
  'violence',
  'other',
] as const;

export type ReportReason = (typeof REPORT_REASON_VALUES)[number];

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  nudity_sexual: 'Nudity or sexual content',
  harassment: 'Harassment or bullying',
  hate_speech: 'Hate speech',
  spam_scam: 'Spam or scam',
  underage: 'Appears to be under 18',
  violence: 'Violence or threats',
  other: 'Something else',
};

export const REPORT_REASONS = REPORT_REASON_VALUES.map((value) => ({ value, label: REPORT_REASON_LABELS[value] }));

export const CHAT_LIMITS = {
  messageMaxLength: 1000,
  reportDetailsMaxLength: 300,
  reportWindowMs: 60_000,
} as const;

export const SERVER_MATCH_END_REASONS = [
  'partner_next',
  'partner_stop',
  'partner_disconnected',
  'self_next',
  'self_stop',
  'replaced',
] as const;

export type ServerMatchEndReason = (typeof SERVER_MATCH_END_REASONS)[number];

export type MatchEndReason = ServerMatchEndReason | 'connection_lost';

export type IdentityType = 'guest' | 'user';

export type MatchRole = 'initiator' | 'receiver';
