import type { ChatMode, IdentityType, ReportReason } from './chat.types.js';

export interface LiveTotals {
  active: number;
  guests: number;
  registered: number;
  searching: number;
  chatting: number;
  textChats: number;
  videoChats: number;
  relayedVideoChats: number;
  recentlyDisconnected: number;
}

export interface CountryCount {
  code: string | null;
  count: number;
}

export interface LiveConnection {
  matchId: string;
  mode: ChatMode;
  userA: { country: string | null };
  userB: { country: string | null };
  relayed: boolean;
  startedAt: string;
}

export interface LiveSnapshot {
  totals: LiveTotals;
  countries: CountryCount[];
  connections: LiveConnection[];
  generatedAt: string;
}

export type ReportStatus = 'open' | 'reviewed' | 'dismissed';

export interface ReportParty {
  identityType: IdentityType;
  country: string | null;
}

export interface ReportRecord {
  id: string;
  createdAt: string;
  reason: ReportReason;
  details?: string;
  mode: ChatMode;
  matchId: string;
  reporter: ReportParty;
  reported: ReportParty & { sessionRef: string };
  status: ReportStatus;
}

export interface AdminServerToClientEvents {
  'admin:snapshot': (snapshot: LiveSnapshot) => void;
  'admin:report-new': (report: ReportRecord) => void;
}

export type AdminClientToServerEvents = Record<never, never>;

export interface ReportListResponse {
  reports: ReportRecord[];
  counts: Record<ReportStatus, number>;
}

export interface ReportUpdateResponse {
  report: ReportRecord;
}
