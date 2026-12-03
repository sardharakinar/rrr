import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { io as createClient, type Socket as ClientSocket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { ensureAdminAccount } from '../../src/modules/admin/admin-accounts.js';
import { createCountryResolver } from '../../src/realtime/geo/country-resolver.js';
import { createRealtime, type Realtime } from '../../src/realtime/io.js';
import { createRealtimeState, type RealtimeState } from '../../src/realtime/state.js';
import type {
  AdminServerToClientEvents,
  ClientToServerEvents,
  LiveSnapshot,
  ReportRecord,
  ServerToClientEvents,
} from '../../src/shared/index.js';
import { signGuestToken } from '../../src/utils/tokens.js';
import { API, ORIGIN, relaxedRateLimits, setCookieHeader, validUser } from '../helpers/http.js';
import { startTestDb, stopTestDb } from '../helpers/test-db.js';

type ChatClient = ClientSocket<ServerToClientEvents, ClientToServerEvents>;
type AdminClient = ClientSocket<AdminServerToClientEvents, Record<never, never>>;

let httpServer: HttpServer;
let realtime: Realtime;
let state: RealtimeState;
let url: string;
let adminCookie = '';
let userCookie = '';
const sockets: Array<ChatClient | AdminClient> = [];

const admin = { email: 'boss@example.com', username: 'boss_admin', password: 'boss-password-1' };

beforeAll(async () => {
  await startTestDb();
  await ensureAdminAccount(admin, { resetPassword: false });
  state = createRealtimeState({ matchmaking: { joinCooldownMs: 0, rematchAvoidMs: 0 } });
  const app = createApp({ rateLimits: relaxedRateLimits, realtime: state });
  httpServer = createServer(app);
  realtime = createRealtime(httpServer, {
    state,
    pairIntervalMs: 60_000,
    connectionLimits: { maxConcurrent: 1000, maxPerMinute: 10_000 },
    adminSnapshotIntervalMs: 200,
    resolveCountry: createCountryResolver({ trustProxy: true, trustCloudflare: false }),
  });
  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  url = `http://localhost:${(httpServer.address() as AddressInfo).port}`;

  const adminLogin = await request(app).post(`${API}/admin/auth/login`).set('Origin', ORIGIN).send(admin);
  adminCookie = setCookieHeader(adminLogin).find((value) => value.startsWith('sc_admin='))?.split(';')[0] ?? '';
  const register = await request(app).post(`${API}/auth/register`).set('Origin', ORIGIN).send(validUser);
  userCookie = setCookieHeader(register).find((value) => value.startsWith('sc_session='))?.split(';')[0] ?? '';
});

afterEach(async () => {
  for (const socket of sockets.splice(0)) {
    socket.disconnect();
  }
  await new Promise((resolve) => setTimeout(resolve, 100));
});

afterAll(async () => {
  await realtime.close();
  await stopTestDb();
});

function connect<T extends ChatClient | AdminClient>(path: string, headers: Record<string, string>, auth: object = {}): Promise<T> {
  const socket = createClient(`${url}${path}`, {
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
    extraHeaders: { Origin: ORIGIN, ...headers },
    auth,
  }) as T;
  sockets.push(socket);
  const events = socket as unknown as { once: (event: string, handler: (arg?: unknown) => void) => void };
  return new Promise((resolve, reject) => {
    events.once('connect', () => resolve(socket));
    events.once('connect_error', (error) => reject(error as Error));
  });
}

const guestFrom = (ip: string) => connect<ChatClient>('/', { 'X-Forwarded-For': ip }, { guestToken: signGuestToken().token });
const adminSocket = () => connect<AdminClient>('/admin', { Cookie: adminCookie });

function waitFor<T>(socket: AdminClient, event: keyof AdminServerToClientEvents, predicate: (value: T) => boolean, timeoutMs = 3000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${event}`)), timeoutMs);
    const handler = (value: T) => {
      if (predicate(value)) {
        clearTimeout(timer);
        (socket as unknown as { off: (e: string, h: unknown) => void }).off(event, handler);
        resolve(value);
      }
    };
    (socket as unknown as { on: (e: string, h: unknown) => void }).on(event, handler);
  });
}

describe('admin namespace security', () => {
  it('rejects connections without an admin session', async () => {
    await expect(connect('/admin', {})).rejects.toThrow('UNAUTHORIZED');
    await expect(connect('/admin', { Cookie: userCookie })).rejects.toThrow('UNAUTHORIZED');
    await expect(connect('/admin', { Cookie: adminCookie.replace('sc_admin=', 'sc_session=') })).rejects.toThrow('UNAUTHORIZED');
  });

  it('sends an admin a snapshot immediately on connect', async () => {
    const socket = adminSocket();
    const first = new Promise<LiveSnapshot>((resolve) => {
      void socket.then((s) => s.once('admin:snapshot', resolve));
    });
    await socket;
    expect((await first).totals).toBeDefined();
  });
});

describe('live statistics', () => {
  it('reflects real users, countries and connections, without IPs', async () => {
    const watcher = await adminSocket();
    const us = await guestFrom('8.8.8.8');
    const india = await guestFrom('49.36.0.1');
    await us.emitWithAck('queue:join', { mode: 'text' });
    await india.emitWithAck('queue:join', { mode: 'text' });

    const snapshot = await waitFor<LiveSnapshot>(watcher, 'admin:snapshot', (s) => s.totals.chatting === 2);
    expect(snapshot.totals).toMatchObject({ active: 2, guests: 2, registered: 0, searching: 0, chatting: 2, textChats: 1, videoChats: 0 });
    expect(snapshot.countries).toEqual(expect.arrayContaining([{ code: 'US', count: 1 }, { code: 'IN', count: 1 }]));
    expect(snapshot.connections).toHaveLength(1);
    expect(new Set([snapshot.connections[0]?.userA.country, snapshot.connections[0]?.userB.country])).toEqual(new Set(['US', 'IN']));
    expect(JSON.stringify(snapshot)).not.toMatch(/8\.8\.8\.8|49\.36|guest:|g_/);

    const rest = await request(httpServer).get(`${API}/admin/live/snapshot`).set('Cookie', adminCookie);
    expect(rest.status).toBe(200);
    expect(rest.body.data.totals.chatting).toBe(2);
  });

  it('tells the chat partner the country', async () => {
    const us = await guestFrom('8.8.8.8');
    const india = await guestFrom('49.36.0.1');
    const found = new Promise<{ partner: { country: string | null } }>((resolve) => us.once('match:found', resolve));
    await us.emitWithAck('queue:join', { mode: 'text' });
    await india.emitWithAck('queue:join', { mode: 'text' });
    expect((await found).partner.country).toBe('IN');
  });

  it('counts recent disconnects', async () => {
    const watcher = await adminSocket();
    const before = await waitFor<LiveSnapshot>(watcher, 'admin:snapshot', () => true);
    const guest = await guestFrom('8.8.8.8');
    guest.disconnect();
    const after = await waitFor<LiveSnapshot>(watcher, 'admin:snapshot', (s) => s.totals.recentlyDisconnected > before.totals.recentlyDisconnected);
    expect(after.totals.recentlyDisconnected).toBe(before.totals.recentlyDisconnected + 1);
  });

  it('REST snapshot requires an admin', async () => {
    expect((await request(httpServer).get(`${API}/admin/live/snapshot`)).status).toBe(401);
    expect((await request(httpServer).get(`${API}/admin/live/snapshot`).set('Cookie', userCookie)).status).toBe(401);
  });
});

describe('report review', () => {
  async function submitReport(): Promise<string> {
    const a = await guestFrom('8.8.8.8');
    const b = await guestFrom('49.36.0.1');
    const found = new Promise<{ matchId: string }>((resolve) => a.once('match:found', resolve));
    await a.emitWithAck('queue:join', { mode: 'text' });
    await b.emitWithAck('queue:join', { mode: 'text' });
    const { matchId } = await found;
    const ack = await a.emitWithAck('report:submit', { matchId, reason: 'harassment', details: 'rude' });
    if (!ack.ok) {
      throw new Error(ack.error.message);
    }
    return ack.data.reportId;
  }

  it('pushes new reports to admins in real time', async () => {
    const watcher = await adminSocket();
    const pushed = waitFor<ReportRecord>(watcher, 'admin:report-new', () => true);
    const id = await submitReport();
    const report = await pushed;
    expect(report).toMatchObject({ id, reason: 'harassment', status: 'open', reporter: { country: 'US' }, reported: { country: 'IN' } });
  });

  it('lists, filters and updates report status', async () => {
    const id = await submitReport();
    const list = await request(httpServer).get(`${API}/admin/reports?status=open`).set('Cookie', adminCookie);
    expect(list.status).toBe(200);
    expect(list.body.data.reports.map((report: ReportRecord) => report.id)).toContain(id);
    const openBefore = list.body.data.counts.open;

    const update = await request(httpServer)
      .patch(`${API}/admin/reports/${id}`)
      .set('Origin', ORIGIN)
      .set('Cookie', adminCookie)
      .send({ status: 'reviewed' });
    expect(update.status).toBe(200);
    expect(update.body.data.report.status).toBe('reviewed');

    const after = await request(httpServer).get(`${API}/admin/reports`).set('Cookie', adminCookie);
    expect(after.body.data.counts.open).toBe(openBefore - 1);
    expect(after.body.data.reports.find((report: ReportRecord) => report.id === id)?.status).toBe('reviewed');
  });

  it('validates input and protects the endpoints', async () => {
    const id = await submitReport();
    const base = () => request(httpServer).patch(`${API}/admin/reports/${id}`).set('Origin', ORIGIN);
    expect((await base().send({ status: 'reviewed' })).status).toBe(401);
    expect((await base().set('Cookie', userCookie).send({ status: 'reviewed' })).status).toBe(401);
    expect((await base().set('Cookie', adminCookie).send({ status: 'banned' })).status).toBe(400);
    const missing = await request(httpServer)
      .patch(`${API}/admin/reports/rpt-000000000000`)
      .set('Origin', ORIGIN)
      .set('Cookie', adminCookie)
      .send({ status: 'reviewed' });
    expect(missing.status).toBe(404);
    expect((await request(httpServer).get(`${API}/admin/reports?status=bogus`).set('Cookie', adminCookie)).status).toBe(400);
  });
});
