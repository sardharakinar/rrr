import { describe, expect, it } from 'vitest';
import type { ReportContext } from '../../src/realtime/matchmaking/matchmaking.service.js';
import { ReportStore } from '../../src/realtime/reports/report.store.js';
import { normalizeMessageText } from '../../src/shared/index.js';

function context(matchId: string, reporterKey = 'guest:a'): ReportContext {
  return {
    matchId,
    mode: 'text',
    reporter: { socketId: 's1', identityKey: reporterKey, identityType: 'guest', country: null, sessionRef: 's-rep' },
    reported: { socketId: 's2', identityKey: 'guest:b', identityType: 'guest', country: 'IN', sessionRef: 's-bad' },
  };
}

describe('ReportStore', () => {
  it('stores a report with only the documented fields', () => {
    const store = new ReportStore();
    const result = store.add(context('m1'), 'harassment', 'rude');
    expect(result.ok).toBe(true);
    const [report] = store.list();
    expect(Object.keys(report ?? {}).sort()).toEqual(
      ['createdAt', 'details', 'id', 'matchId', 'mode', 'reason', 'reported', 'reporter', 'status'].sort(),
    );
    expect(report?.reported).toEqual({ identityType: 'guest', country: 'IN', sessionRef: 's-bad' });
    expect(JSON.stringify(report)).not.toContain('guest:');
    expect(JSON.stringify(report)).not.toContain('s1');
  });

  it('allows one report per match per reporter', () => {
    const store = new ReportStore();
    expect(store.add(context('m1'), 'spam_scam', undefined).ok).toBe(true);
    expect(store.add(context('m1'), 'other', undefined)).toEqual({ ok: false, reason: 'duplicate' });
    expect(store.add(context('m1', 'guest:z'), 'other', undefined).ok).toBe(true);
  });

  it('limits reports per reporter in a time window', () => {
    let now = 0;
    const store = new ReportStore({ perReporterLimit: 2, perReporterWindowMs: 1000, now: () => now });
    expect(store.add(context('m1'), 'other', undefined).ok).toBe(true);
    expect(store.add(context('m2'), 'other', undefined).ok).toBe(true);
    expect(store.add(context('m3'), 'other', undefined)).toEqual({ ok: false, reason: 'reporter_limit' });
    now = 1500;
    expect(store.add(context('m4'), 'other', undefined).ok).toBe(true);
  });

  it('expires reports after the TTL and caps the total', () => {
    let now = 0;
    const store = new ReportStore({ ttlMs: 1000, maxReports: 3, perReporterLimit: 100, now: () => now });
    for (let i = 0; i < 5; i += 1) {
      store.add(context(`m${i}`), 'other', undefined);
    }
    expect(store.size).toBe(3);
    expect(store.list().map((report) => report.matchId)).toEqual(['m4', 'm3', 'm2']);
    now = 1001;
    expect(store.size).toBe(0);
  });
});

describe('normalizeMessageText', () => {
  it('strips control and invisible characters, unifies line breaks and trims', () => {
    const nul = String.fromCharCode(0);
    const zeroWidth = String.fromCharCode(0x200b);
    const rtlOverride = String.fromCharCode(0x202e);
    const cr = String.fromCharCode(13);
    const lf = String.fromCharCode(10);
    const input = `  hi${nul}${zeroWidth} there${rtlOverride}${cr}${lf}${lf}${lf}${lf}bye  `;
    expect(normalizeMessageText(input)).toBe(`hi there${lf}${lf}bye`);
  });

  it('keeps emoji and non-Latin text', () => {
    expect(normalizeMessageText('नमस्ते 👋 こんにちは')).toBe('नमस्ते 👋 こんにちは');
  });
});
