# Testing

Two automated suites, both runnable at any time without touching your development data.

| Suite | Where | Command | What it covers | Time |
|-------|-------|---------|----------------|------|
| Server (unit + integration) | `apps/server/tests` | `cd apps/server && npm test` | Engine logic, REST, sockets, signaling, admin, security guards | ~15 s |
| End-to-end (browser) | `apps/web/e2e` | `cd apps/web && npm run e2e` | Real browsers against the real apps | ~2 min (+ build on first run) |

From the repository root, `npm test` runs the server suite.

## Server suite (132 tests, Vitest)

Integration tests use a throwaway in-memory MongoDB per file (`mongodb-memory-server`) and real Socket.IO clients.

| File | Covers |
|------|--------|
| `unit/matchmaking.service.test.ts` | Pairing, no self or same-identity match, mode separation, Next/Stop/disconnect, takeover, cooldown, no instant re-match, random partner choice, report window, sweep, **100-joiner pairing**, and a **5,000-step seeded random-operation test** that checks every invariant after each step |
| `unit/report.store.test.ts` | Stored fields, one report per match, per-reporter limit, TTL and cap, message normaliser (control, zero-width and RTL-override characters) |
| `unit/ice-config.test.ts` | STUN only, static TURN, coturn REST credentials (independent HMAC check), unique usernames |
| `unit/country-resolver.test.ts` | IPv4/IPv6 lookups, private and malformed IPs, mapped IPv6, `X-Forwarded-For` and `CF-IPCountry` trust rules |
| `unit/live-stats.test.ts` | Totals, unique people, country ordering, no identifiers in snapshots, disconnect window |
| `unit/connection-limiter.test.ts` | Per-IP concurrent and per-minute socket caps, salted-hash keys, pruning |
| `unit/shared-contract.test.ts` | The `src/shared` copies in server and web are identical (apart from `.js` import suffixes): **fails if someone edits only one copy** |
| `unit/env-production-guards.test.ts` | Production refuses: rate-limit multiplier, memory DB, dev admin, reused secrets, TURN without credentials |
| `integration/health.test.ts` | Health, CORS allow/deny, helmet headers, `X-Robots-Tag: noindex` on all API responses, 404, bad JSON, body limit |
| `integration/auth.test.ts` | Register/login/logout/session/me, duplicates, validation, role injection, stored fields, lockout, password change sign-out, delete, guest tokens, admin login, cookie separation, demotion, Origin check, rate limits |
| `integration/database-unavailable.test.ts` | 503 instead of hanging without MongoDB |
| `integration/socket.test.ts` | Socket auth, forged token, foreign Origin, pairing roles, Next/Stop/disconnect, validation, takeover, rate limits, **100 concurrent clients → 50 unique matches**, messaging, typing, reports, **no collections other than `users`**, WebRTC signaling relay rules, per-IP connection cap |
| `integration/admin.test.ts` | Admin namespace auth, live totals with real US/IN countries, partner country, disconnect count, report push, list, filter and update, endpoint protection |

## End-to-end suite (76 tests, Playwright)

`npm run e2e` (in `apps/web`) starts its **own isolated stack**:

- API on port **4100**: fresh in-memory MongoDB in `apps/server/.data/e2e-mongodb` (deleted at every start), a fixed test admin, `RATE_LIMIT_MULTIPLIER=20` and higher socket limits (everything comes from 127.0.0.1), and no external STUN.
- Web on port **3100**: a **production build** in `.next-e2e`, so the production CSP and headers are tested.

Your dev servers (3000/4000) and dev database are not touched. Chromium runs with a fake camera and microphone.

| Spec | Covers |
|------|--------|
| `auth.spec.ts` | Guard redirect with `next`, HttpOnly/SameSite cookie, reload, duplicate email, password change signing out another device, logout, open-redirect protection, account deletion |
| `chat.spec.ts` | Matching, messages both ways with delivery tick, typing indicator, XSS payload inert, Next/Stop notifications, leaving the page disconnects, reports during and after a chat, multi-tab takeover. **Race conditions:** simultaneous Next by four users, and spamming Next, each verified against the server invariant *chatting = 2 × matches* via the admin API |
| `video.spec.ts` | Real WebRTC call with remote video playing, mute and camera-off reaching the partner, leaving the page stopping camera tracks and closing the peer connection, denied permission blocking video matchmaking, text and video queues never mixing |
| `admin.spec.ts` | Admin guard and non-admin rejection, live totals, ticking connections, a report arriving instantly, review persisting across reload, no IPs or identifiers in the page |
| `security.spec.ts` | Web security headers (CSP, frame-ancestors, nosniff, Permissions-Policy, no `X-Powered-By`), no CSP violations, API headers, cross-origin POST rejected, admin API 401, the site cannot be framed |
| `video-bitrate.spec.ts` | Real call bitrate and resolution from `getStats()`; the 1,500 kbps cap is applied to the video sender |
| `seo.spec.ts` | With JavaScript disabled: metadata, canonical, Open Graph/Twitter, social images, one H1 and heading order, JSON-LD on all 11 public pages; unique titles; robots.txt; sitemap; FAQ markup matching visible text; `noindex` on 9 private routes; 404; redirects; no chat code downloaded on public pages ([SEO.md](SEO.md)) |
| `status.spec.ts` | The status page reports REST API, database and Socket.IO as connected |
| `mobile.spec.ts` (Pixel 7) | No horizontal overflow on 8 pages, mobile menu, two phones chatting, video controls in the viewport |

Reports: `npm run e2e:report` opens the HTML report. Failures keep a trace, screenshot and error context in `test-results/`.

The suite ran green 3 times in a row (38/38) before this phase was signed off.

## Load and soak tests

See [PERFORMANCE.md](PERFORMANCE.md): `npm run load` in `apps/server`.

## Deployment verification

`npm run verify:deploy -- --web <url> --api <url>` (in `apps/server`) checks a running deployment; see [DEPLOYMENT.md](DEPLOYMENT.md) §5. Rehearsed locally against a production-mode stack (compiled API with `NODE_ENV=production`, production web build, stand-alone MongoDB, real TURN server): 11 passed, 0 failed, with 2 expected warnings (plain HTTP locally, no TLS TURN locally).

## Manual checks (not automated)

| Check | How |
|-------|-----|
| TURN relay | Configure `TURN_URLS` + credentials. Open `/chat/video?forceRelay=1` in two browsers (dev only). The call must connect; `getStats()` shows a `relay` candidate pair. Use the TURN server's LAN IP, not `127.0.0.1` (Chrome on Windows binds to the LAN interface once camera permission is granted). |
| coturn `TURN_SECRET` mode | Against a real coturn with `use-auth-secret`, with `npm run verify:deploy` at deployment. |
| Accessibility | axe-core (WCAG 2.0/2.1 A/AA + best practice) on every page, injected with Playwright. Phase 12 result: 0 violations. Repeat after UI changes. |
| Real devices | Video on a real phone over mobile data, Safari/iOS, Firefox. |
| Countries | Behind nginx with `TRUST_PROXY=true`, or Cloudflare with `TRUST_CF_HEADER=true`. |
