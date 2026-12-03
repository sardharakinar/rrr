import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import jwt from 'jsonwebtoken';
import pidusage from 'pidusage';
import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, MatchFoundEvent, ServerToClientEvents } from '../../src/shared/index.js';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const { values: args } = parseArgs({
  options: {
    users: { type: 'string', default: '100' },
    mode: { type: 'string', default: 'video' },
    duration: { type: 'string', default: '60' },
    'next-per-minute': { type: 'string', default: '1' },
    'message-interval': { type: 'string', default: '8' },
    port: { type: 'string', default: '4200' },
    label: { type: 'string', default: '' },
    rounds: { type: 'string', default: '1' },
  },
});

const USERS = Number(args.users);
const MODE = args.mode === 'text' ? 'text' : 'video';
const DURATION_S = Number(args.duration);
const NEXT_PER_MINUTE = Number(args['next-per-minute']);
const MESSAGE_INTERVAL_S = Number(args['message-interval']);
const PORT = Number(args.port);
const ROUNDS = Math.max(1, Number(args.rounds));
const ORIGIN = 'http://load.test';
const URL = `http://127.0.0.1:${PORT}`;
const GUEST_SECRET = `load-guest-${randomUUID()}-${randomUUID()}`;
const SERVER_ROOT = path.resolve(import.meta.dirname, '../..');
const SDP_SAMPLE = `v=0\r\n${'a=candidate-and-codec-lines '.repeat(220)}`;

const metrics = {
  connectMs: [] as number[],
  matchMs: [] as number[],
  messageMs: [] as number[],
  messageAckMs: [] as number[],
  offerRelayMs: [] as number[],
  pingMs: [] as number[],
  cpu: [] as number[],
  rssMb: [] as number[],
  errors: new Map<string, number>(),
  bytesOut: 0,
  bytesIn: 0,
  messages: 0,
  signals: 0,
  nexts: 0,
  matches: 0,
};

let tearingDown = false;

function countError(kind: string): void {
  if (tearingDown) {
    return;
  }
  metrics.errors.set(kind, (metrics.errors.get(kind) ?? 0) + 1);
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) {
    return Number.NaN;
  }
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? Number.NaN;
}

function summary(values: number[]) {
  const round = (value: number) => Math.round(value * 10) / 10;
  return {
    count: values.length,
    p50: round(percentile(values, 50)),
    p95: round(percentile(values, 95)),
    p99: round(percentile(values, 99)),
    max: round(values.length ? Math.max(...values) : Number.NaN),
  };
}

function guestToken(): string {
  return jwt.sign({}, GUEST_SECRET, {
    algorithm: 'HS256',
    subject: `g_${randomUUID()}`,
    audience: 'guest',
    issuer: 'stranger-chat',
    expiresIn: 3600,
  });
}

function startServer(): Promise<ChildProcess> {
  const workdir = path.join(tmpdir(), `sc-load-${Date.now()}`);
  mkdirSync(workdir, { recursive: true });
  const child = spawn(process.execPath, [path.join(SERVER_ROOT, 'dist/server.js')], {
    cwd: workdir,
    env: {
      PATH: process.env.PATH ?? '',
      SystemRoot: process.env.SystemRoot ?? '',
      NODE_ENV: 'production',
      PORT: String(PORT),
      LOG_LEVEL: 'error',
      MONGODB_URI: 'mongodb://127.0.0.1:9/load-test-no-db',
      CORS_ORIGINS: ORIGIN,
      JWT_SECRET: `load-user-${randomUUID()}-${randomUUID()}`,
      ADMIN_JWT_SECRET: `load-admin-${randomUUID()}-${randomUUID()}`,
      GUEST_TOKEN_SECRET: GUEST_SECRET,
      SOCKET_MAX_CONNECTIONS_PER_IP: '100000',
      SOCKET_CONNECTIONS_PER_MINUTE_PER_IP: '100000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stderr?.on('data', (chunk: Buffer) => process.stderr.write(`[server] ${chunk.toString()}`));
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + 30_000;
    const poll = async () => {
      try {
        const response = await fetch(`${URL}/api/v1/health`);
        if (response.ok) {
          resolve(child);
          return;
        }
      } catch {
        if (Date.now() > deadline) {
          reject(new Error('Server did not start'));
          return;
        }
      }
      setTimeout(() => void poll(), 300);
    };
    void poll();
  });
}

interface SimUser {
  socket: Client;
  matchId: string | null;
  role: 'initiator' | 'receiver' | null;
  joinedAt: number;
  timers: NodeJS.Timeout[];
}

function track(socket: Client): void {
  const engine = socket.io.engine;
  engine.on('packetCreate', (packet: { data?: unknown }) => {
    metrics.bytesOut += typeof packet.data === 'string' ? packet.data.length : 0;
  });
  engine.on('packet', (packet: { data?: unknown }) => {
    metrics.bytesIn += typeof packet.data === 'string' ? packet.data.length : 0;
  });
}

function connectUser(): Promise<SimUser> {
  const started = performance.now();
  const socket: Client = io(URL, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    extraHeaders: { Origin: ORIGIN },
    auth: { guestToken: guestToken() },
  });
  const user: SimUser = { socket, matchId: null, role: null, joinedAt: 0, timers: [] };
  return new Promise((resolve, reject) => {
    socket.once('connect', () => {
      metrics.connectMs.push(performance.now() - started);
      track(socket);
      resolve(user);
    });
    socket.once('connect_error', (error) => {
      countError(`connect:${error.message}`);
      reject(error);
    });
  });
}

function wireUser(user: SimUser): void {
  const { socket } = user;

  socket.on('match:found', (event: MatchFoundEvent) => {
    metrics.matches += 1;
    if (user.joinedAt) {
      metrics.matchMs.push(performance.now() - user.joinedAt);
    }
    user.matchId = event.matchId;
    user.role = event.role;
    if (MODE === 'video') {
      socket.emit('rtc:ready', { matchId: event.matchId });
      if (event.role === 'initiator') {
        socket.emit('rtc:offer', { matchId: event.matchId, sdp: `${SDP_SAMPLE}\r\na=x-sent:${Date.now()}` });
        metrics.signals += 1;
      }
      for (let i = 0; i < 12; i += 1) {
        socket.emit('rtc:ice-candidate', {
          matchId: event.matchId,
          candidate: { candidate: `candidate:${i} 1 udp 2122260223 192.0.2.${i} 5${i}000 typ host`, sdpMid: '0', sdpMLineIndex: 0 },
        });
        metrics.signals += 1;
      }
      socket.emit('rtc:media-state', { matchId: event.matchId, audio: true, video: true });
    }
  });

  socket.on('rtc:offer', (event) => {
    const sent = Number(/a=x-sent:(\d+)/.exec(event.sdp)?.[1]);
    if (sent) {
      metrics.offerRelayMs.push(Date.now() - sent);
    }
    socket.emit('rtc:answer', { matchId: event.matchId, sdp: SDP_SAMPLE });
    metrics.signals += 1;
  });

  socket.on('chat:message', (event) => {
    const sent = Number(event.text.split('|')[0]);
    if (sent) {
      metrics.messageMs.push(Date.now() - sent);
    }
  });

  socket.on('match:ended', (event) => {
    user.matchId = null;
    user.role = null;
    if (event.reason.startsWith('partner_')) {
      const rejoin = setTimeout(() => {
        user.joinedAt = performance.now();
        socket
          .timeout(10_000)
          .emitWithAck('chat:next')
          .catch(() => countError('rejoin:timeout'));
      }, 1_000 + Math.random() * 2_000);
      user.timers.push(rejoin);
    }
  });
  socket.on('queue:searching', () => {
    user.matchId = null;
  });
  socket.on('disconnect', (reason) => {
    if (reason !== 'io client disconnect') {
      countError(`disconnect:${reason}`);
    }
  });

  const messageTimer = setInterval(() => {
    if (!user.matchId || Math.random() > 0.9) {
      return;
    }
    socket.emit('chat:typing', { isTyping: true });
    const sent = Date.now();
    socket
      .timeout(10_000)
      .emitWithAck('chat:message', { text: `${sent}|hello from the load test, how are you today?` })
      .then((ack) => {
        metrics.messageAckMs.push(Date.now() - sent);
        metrics.messages += 1;
        if (!ack.ok && ack.error.code !== 'INVALID_STATE') {
          countError(`message:${ack.error.code}`);
        }
      })
      .catch(() => countError('message:timeout'));
  }, MESSAGE_INTERVAL_S * 1000 * (0.75 + Math.random() * 0.5));
  user.timers.push(messageTimer);

  const pingTimer = setInterval(() => {
    const sent = performance.now();
    socket
      .timeout(10_000)
      .emitWithAck('system:ping')
      .then(() => metrics.pingMs.push(performance.now() - sent))
      .catch(() => countError('ping:timeout'));
  }, 5_000 + Math.random() * 1_000);
  user.timers.push(pingTimer);

  const churnTimer = setInterval(() => {
    if (!user.matchId || Math.random() > NEXT_PER_MINUTE / 12) {
      return;
    }
    user.joinedAt = performance.now();
    metrics.nexts += 1;
    socket
      .timeout(10_000)
      .emitWithAck('chat:next')
      .then((ack) => {
        if (!ack.ok && ack.error.code !== 'RATE_LIMITED') {
          countError(`next:${ack.error.code}`);
        }
      })
      .catch(() => countError('next:timeout'));
  }, 5_000);
  user.timers.push(churnTimer);
}

async function main(): Promise<void> {
  console.log(`Load test: ${USERS} users, ${MODE} mode, ${DURATION_S}s steady state, ~${NEXT_PER_MINUTE} Next/user/min, message every ~${MESSAGE_INTERVAL_S}s`);
  const server = await startServer();
  const pid = server.pid ?? 0;
  const idle = await pidusage(pid);
  console.log(`Server pid ${pid} ready. Idle RSS ${(idle.memory / 1024 / 1024).toFixed(1)} MB`);

  const sampler = setInterval(() => {
    void pidusage(pid)
      .then((stats) => {
        metrics.cpu.push(stats.cpu);
        metrics.rssMb.push(stats.memory / 1024 / 1024);
      })
      .catch(() => undefined);
  }, 1_000);

  const roundRss: number[] = [];
  let users: SimUser[] = [];
  let connectSeconds = 0;
  let matchedNow = 0;
  let steadyCpu: number[] = [];
  for (let round = 1; round <= ROUNDS; round += 1) {
    users = [];
    const connectStarted = performance.now();
    for (let i = 0; i < USERS; i += 50) {
      const batch = await Promise.allSettled(Array.from({ length: Math.min(50, USERS - i) }, () => connectUser()));
      for (const result of batch) {
        if (result.status === 'fulfilled') {
          users.push(result.value);
        }
      }
    }
    connectSeconds = (performance.now() - connectStarted) / 1000;
    console.log(`Round ${round}: connected ${users.length}/${USERS} in ${connectSeconds.toFixed(1)}s`);

    for (const user of users) {
      wireUser(user);
    }
    await Promise.all(
      users.map((user) => {
        user.joinedAt = performance.now();
        return user.socket
          .timeout(10_000)
          .emitWithAck('queue:join', { mode: MODE, mediaReady: true })
          .catch(() => countError('join:timeout'));
      }),
    );

    const cpuBefore = metrics.cpu.length;
    await new Promise((resolve) => setTimeout(resolve, DURATION_S * 1000));
    steadyCpu = steadyCpu.concat(metrics.cpu.slice(cpuBefore));
    matchedNow = users.filter((user) => user.matchId).length;

    tearingDown = true;
    for (const user of users) {
      user.timers.forEach((timer) => {
        clearInterval(timer);
        clearTimeout(timer);
      });
      user.socket.disconnect();
    }
    await new Promise((resolve) => setTimeout(resolve, 8_000));
    tearingDown = false;
    const after = await pidusage(pid).catch(() => null);
    if (after) {
      roundRss.push(Math.round((after.memory / 1024 / 1024) * 10) / 10);
      console.log(`Round ${round}: all disconnected, server RSS ${roundRss.at(-1)} MB`);
    }
  }
  clearInterval(sampler);
  const finalStats = await pidusage(pid).catch(() => null);
  server.kill();

  const elapsed = DURATION_S * ROUNDS;
  const report = {
    label: args.label || `${USERS}-${MODE}`,
    config: { users: USERS, rounds: ROUNDS, mode: MODE, durationS: DURATION_S, nextPerMinute: NEXT_PER_MINUTE, messageIntervalS: MESSAGE_INTERVAL_S },
    connected: users.length,
    matchedAtEnd: matchedNow,
    activeCalls: matchedNow / 2,
    connectSeconds: Math.round(connectSeconds * 100) / 100,
    latencyMs: {
      connect: summary(metrics.connectMs),
      match: summary(metrics.matchMs),
      messageEndToEnd: summary(metrics.messageMs),
      messageAck: summary(metrics.messageAckMs),
      offerRelay: summary(metrics.offerRelayMs),
      ping: summary(metrics.pingMs),
    },
    server: {
      cpuPercent: { avg: Math.round((steadyCpu.reduce((a, b) => a + b, 0) / Math.max(1, steadyCpu.length)) * 10) / 10, peak: Math.round(Math.max(0, ...metrics.cpu) * 10) / 10 },
      rssMb: {
        idle: Math.round((idle.memory / 1024 / 1024) * 10) / 10,
        peak: Math.round(Math.max(0, ...metrics.rssMb) * 10) / 10,
        end: finalStats ? Math.round((finalStats.memory / 1024 / 1024) * 10) / 10 : null,
        afterEachRound: roundRss,
      },
    },
    traffic: {
      messages: metrics.messages,
      signalsSent: metrics.signals,
      nexts: metrics.nexts,
      matches: metrics.matches,
      serverInKBps: Math.round((metrics.bytesOut / 1024 / elapsed) * 10) / 10,
      serverOutKBps: Math.round((metrics.bytesIn / 1024 / elapsed) * 10) / 10,
    },
    errors: Object.fromEntries(metrics.errors),
  };

  const resultsDir = path.join(import.meta.dirname, 'results');
  mkdirSync(resultsDir, { recursive: true });
  const file = path.join(resultsDir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${report.label}.json`);
  writeFileSync(file, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  console.log(`Saved ${path.relative(process.cwd(), file)}`);
  process.exit(0);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
