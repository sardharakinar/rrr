# Performance & Scaling (Phase 10)

## Test setup

- **Machine:** Intel Core i3-9100 (4 cores, 3.6 GHz), 16 GB RAM, Windows 10, Node 22.21.
- **Server:** compiled build (`node dist/server.js`) with `NODE_ENV=production`, production REST rate limits, JSON logging at `error` level. Only the per-IP socket caps were raised, because every simulated user comes from 127.0.0.1.
- **Load generator:** `apps/server/tests/load/load-test.ts` on the **same machine** (it competes with the server for CPU, so results are conservative). Each simulated user is a real Socket.IO client that:
  - joins the video queue and does the full signaling handshake (ready, a 6 KB offer and answer, 12 ICE candidates, media state);
  - sends a typing event plus a chat message every ~8 s;
  - pings every ~5 s;
  - presses Next about once a minute, and re-queues 1–3 s after a partner leaves.
- Latencies are end to end, measured in the receiving client. Server CPU and memory are sampled every second with `pidusage`.

Run it yourself:

```bash
cd apps/server
npm run load -- --users 100 --mode video --duration 120
npx tsx tests/load/load-test.ts --users 400 --duration 30 --rounds 6   # soak / leak check
```

Results are saved as JSON in `apps/server/tests/load/results/` (git-ignored).

## Results

| Scenario | Users | Active calls | Errors | Server CPU avg / peak | Server RAM peak | Message latency p50 / p95 / p99 | Ping (server responsiveness) p95 |
|----------|------:|-------------:|-------:|----------------------:|----------------:|--------------------------------:|---------------------------------:|
| **Target** (120 s) | 100 | **50** | 0 | **1.7 % / 20 %** | **124 MB** | 1 / 3 / 8 ms | 2.4 ms |
| Target (180 s) | 100 | 50 | 0 | 1.9 % / 20 % | 124 MB | 1 / 3 / 8 ms | 2.5 ms |
| Stress | 500 | 237 | 0 | 8.5 % / 109 % | 143 MB | 1 / 2 / 9 ms | 1.9 ms |
| Stress | 1,000 | 462 | 0 | 11 % / 103 % | 171 MB | 1 / 3 / 7 ms | 3.0 ms |

CPU % is per core (100 % = one core). The peaks happen only in the first second, when *all* users connect and join at the same instant, which is unrealistic. Steady state is the average.

Other measurements (target scenario):

| Metric | Value |
|--------|-------|
| Socket connect time | p95 ≈ 99 ms |
| Time to match (join → `match:found`) | p50 6 ms; p95 ≈ 600 ms, dominated by the deliberate 10 s no-instant-re-match rule and the 2 s pairing pass after Next |
| WebRTC offer relay | p50 2 ms (p95 ≈ 70 ms, only during the initial burst of 50 simultaneous offers) |
| Signaling bandwidth (server) | ≈ 32 KB/s in, 36 KB/s out (≈ 0.3 Mbps each way) for 100 users. Media never touches the API server |
| Idle server memory | ≈ 95 MB |

**Leak checks:**
- A soak of 6 rounds × 400 users (connect, match, chat, churn, all disconnect) on one server kept RSS at 111–147 MB, fluctuating with garbage collection, with no runaway growth.
- An integration test (`socket.test.ts`, "no state is retained") proves every in-memory map is empty after repeated cycles: sessions, matches, queues, ended-match memory and engine clients.

**Conclusion:** one small server handles the target (100 users / 50 calls) at about 2 % CPU, and at least **10× the target** on a modest desktop CPU. No code hot spots were found; the work is dominated by socket I/O.

## Optimizations made

| Change | Why |
|--------|-----|
| **Video bitrate cap: 1,500 kbps per sender** (`app.config.ts` → `video.maxVideoBitrateKbps`), applied with `RTCRtpSender.setParameters` after each offer or answer | Chrome otherwise lets 720p climb to ~2.5 Mbps. The cap keeps good 720p quality and makes TURN cost predictable. Verified by E2E (`video-bitrate.spec.ts`) |
| **Live TURN relay tracking**: each browser reports whether its connected call uses a relay candidate (`rtc:transport`); the dashboard shows "Video chats via TURN relay" and a "via TURN" badge per connection | Shows real relay usage in production (in memory only, no history), for TURN sizing. Verified with a real TURN server: direct → 0 relayed, relay-only → 1 relayed |
| Load-test tool and soak mode kept in the project | Repeatable capacity checks before every launch or scale change |

Deliberately **not** done, because the data doesn't justify them:
- native WebSocket add-ons (`bufferutil`, `utf-8-validate`);
- disabling the polling fallback (needed on restrictive networks);
- Socket.IO compression, which costs CPU and isn't needed at these message sizes.

**Real-camera caveat:** Chrome's fake camera, as used in automated tests, compresses far better than a real webcam. The automated call measured 360–380 kbps at 960×540. Real 720p webcam calls should run close to the 1.5 Mbps cap. Check with a real camera at launch.

## TURN relay sizing

Per relayed 1:1 call, each peer sends at most ≈ 1.5 Mbps video + ≈ 0.05 Mbps audio, about **1.55 Mbps per direction per peer**.

| Case | TURN traffic per call (each direction) |
|------|---------------------------------------|
| One peer relayed (the common case) | ≈ 3.1 Mbps |
| Both peers relayed on the same TURN server | ≈ 6.2 Mbps |

| Scenario (target 50 calls, 8 active hours/day) | Peak TURN bandwidth (each direction) | Monthly transfer (each direction) |
|------------------------------------------------|---------------------------------------|-----------------------------------|
| Typical: 10–20 % of calls relayed (5–10 calls), one side relayed | 16–31 Mbps | ≈ 1.7–3.4 TB |
| Pessimistic: 20 % relayed, both sides relayed | ≈ 62 Mbps | ≈ 6.7 TB |
| **Relay-only privacy mode** (`NEXT_PUBLIC_WEBRTC_RELAY_ONLY=true`): all 50 calls, both sides relayed | **≈ 310 Mbps** | **≈ 33 TB** |

Monthly transfer = Mbps × 8 h × 3,600 s × 30 days ÷ 8 bits.

coturn itself is lightweight: a 2 vCPU VPS with a 1 Gbps port comfortably relays the typical case. Relay-only mode needs a high-bandwidth plan or several TURN servers. Use the dashboard's "Video chats via TURN relay" figure after launch to replace these estimates with real numbers.

## Redis evaluation (multiple backend instances)

**Recommendation: not needed now.** One instance carries roughly 10× the target. Add Redis when either of these becomes true:

1. **Sustained load approaches ~2,000+ concurrent users per instance.** Node runs this on one CPU core, so leave headroom. Watch the event-loop delay; ping p95 above ~50 ms is the warning sign.
2. **You need high availability or zero-downtime deploys.** With one instance, a restart ends every live chat and clears reports, because state is in memory by design.

What changes when going multi-instance. `MatchmakingService` is the seam: handlers and the web app don't change.

| Concern | Single instance (now) | Multi-instance |
|---------|-----------------------|----------------|
| Cross-instance emits (partner on another node) | Local `io.to(socketId)` | `@socket.io/redis-adapter`; same call sites |
| Load balancer | — | Sticky sessions (or websocket-only transport) |
| Queues, sessions, matches, active-identity index | In-memory maps, synchronous and atomic | Redis hashes/sets with TTL heartbeats; **atomic pairing via a Lua script** (pick partner + remove both from queue + create match in one step), or a single elected "matchmaker" worker consuming join events |
| REST rate limits | `express-rate-limit` memory store | `rate-limit-redis` store |
| Socket connection caps | `ConnectionLimiter` (memory) | Redis `INCR` + `EXPIRE` on the salted key |
| Reports (temporary) | `ReportStore` (memory, 24 h) | Redis list/hash with 24 h TTL (still temporary, no MongoDB) |
| Live admin stats | Computed from local state | Aggregated from Redis (or each node publishes its counts) |
| Admin namespace broadcasts | Local | Via the adapter |

Estimated effort: 3–5 days, including tests. Redis data would remain temporary (TTL-bound), so the "no permanent activity history" rule still holds.

## Operational recommendations

- **Monitor:** process CPU and RSS, event-loop delay (`perf_hooks.monitorEventLoopDelay`) and the dashboard's relay count. Alert if RSS grows steadily over hours, or ping p95 exceeds 50 ms.
- **Before launch:** run `npm run load -- --users 200 --duration 300` against the production server (from another machine, with the socket caps raised temporarily), and do a real-camera call over mobile data.
