import { z } from 'zod';
import { CHAT_LIMITS, CHAT_MODES, REPORT_REASON_VALUES } from './chat.types.js';

const STRIPPED_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0x00, 0x08],
  [0x0b, 0x0c],
  [0x0e, 0x1f],
  [0x7f, 0x7f],
  [0x200b, 0x200f],
  [0x2028, 0x202e],
  [0x2066, 0x2069],
];

const LF = String.fromCharCode(10);
const CR = String.fromCharCode(13);
const TRIPLE_LF = LF.repeat(3);
const DOUBLE_LF = LF.repeat(2);

function isStripped(character: string): boolean {
  const code = character.codePointAt(0) ?? 0;
  return STRIPPED_RANGES.some(([from, to]) => code >= from && code <= to);
}

export function normalizeMessageText(raw: string): string {
  const unified = raw.split(CR + LF).join(LF).split(CR).join(LF);
  let cleaned = Array.from(unified)
    .filter((character) => !isStripped(character))
    .join('');
  while (cleaned.includes(TRIPLE_LF)) {
    cleaned = cleaned.split(TRIPLE_LF).join(DOUBLE_LF);
  }
  return cleaned.trim();
}

export const queueJoinSchema = z.object({
  mode: z.enum(CHAT_MODES),
  mediaReady: z.boolean().optional(),
  takeover: z.boolean().optional(),
});

export const chatMessageSchema = z.object({
  text: z
    .string()
    .max(CHAT_LIMITS.messageMaxLength * 2)
    .transform(normalizeMessageText)
    .pipe(z.string().min(1, 'Message is empty').max(CHAT_LIMITS.messageMaxLength, 'Message is too long')),
});

export const typingSchema = z.object({
  isTyping: z.boolean(),
});

export const reportSubmitSchema = z.object({
  matchId: z.string().min(1).max(64),
  reason: z.enum(REPORT_REASON_VALUES),
  details: z
    .string()
    .max(CHAT_LIMITS.reportDetailsMaxLength * 2)
    .transform(normalizeMessageText)
    .pipe(z.string().max(CHAT_LIMITS.reportDetailsMaxLength))
    .optional(),
});

const matchIdSchema = z.string().min(1).max(64);

export const RTC_LIMITS = {
  sdpMaxLength: 30_000,
  candidateMaxLength: 1_024,
} as const;

export const rtcSignalSchema = z.object({ matchId: matchIdSchema });

export const rtcDescriptionSchema = z.object({
  matchId: matchIdSchema,
  sdp: z.string().min(1).max(RTC_LIMITS.sdpMaxLength),
});

export const rtcCandidateSchema = z.object({
  matchId: matchIdSchema,
  candidate: z.object({
    candidate: z.string().max(RTC_LIMITS.candidateMaxLength),
    sdpMid: z.string().max(64).nullable().optional(),
    sdpMLineIndex: z.number().int().min(0).max(64).nullable().optional(),
    usernameFragment: z.string().max(256).nullable().optional(),
  }),
});

export const rtcMediaStateSchema = z.object({
  matchId: matchIdSchema,
  audio: z.boolean(),
  video: z.boolean(),
});

export const rtcTransportSchema = z.object({
  matchId: matchIdSchema,
  relayed: z.boolean(),
});
