# Requirements Traceability

Each requirement from the original specification, where it is implemented, and how it was verified. "E2E" means the Playwright suite (`apps/web/e2e`), "Server" the Vitest suite (`apps/server/tests`). Phase 12 status: every row below was re-verified by the full regression run at the end of Phase 12.

## Core features

| Requirement | Implementation | Verification |
|-------------|----------------|--------------|
| Random one-to-one text chat | `realtime/matchmaking`, `realtime/handlers`, web `components/chat` | Server `socket.test.ts`; E2E `chat.spec.ts` |
| Random one-to-one video chat (WebRTC) | `realtime/rtc` signaling relay, web `lib/webrtc`, `components/video` | Server `socket.test.ts` (signaling rules); E2E `video.spec.ts`, `video-bitrate.spec.ts` |
| STUN/TURN support | `realtime/rtc/ice-config`, `infra/coturn` | Server `ice-config.test.ts`; manual relay check; `verify:deploy` TURN Allocate |
| Next / Stop / leave | Matchmaking service, chat and video pages | Server `matchmaking.service.test.ts`; E2E `chat.spec.ts` |
| Typing indicator, delivery tick | Chat handlers, `MessageList` | E2E `chat.spec.ts` |
| Guests can chat without an account | Guest tokens (`modules/auth`), no DB writes | Server `auth.test.ts` (guest tokens); `socket.test.ts` (no collections other than `users`) |
| Optional accounts: register, login, logout, password change, delete | `modules/auth`, `modules/users`, web `components/auth` | Server `auth.test.ts`; E2E `auth.spec.ts` |
| Video needs camera and mic; text works without them | `PermissionGate`, `mediaReady` flag on join | E2E `video.spec.ts` (denied permission blocks video matchmaking) |
| Text and video queues never mix | Separate queues per mode | Server `matchmaking.service.test.ts`; E2E `video.spec.ts` |
| Report a user (temporary) | `realtime/reports/ReportStore` (in memory, 24 h, cap 500) | Server `report.store.test.ts`, `socket.test.ts`; E2E `chat.spec.ts` |
| Admin live monitoring (online, chatting, countries, relayed calls) | `realtime/live`, `realtime/admin`, web `app/admin` | Server `admin.test.ts`, `live-stats.test.ts`; E2E `admin.spec.ts` |
| Admin report review | Admin namespace and REST | Server `admin.test.ts`; E2E `admin.spec.ts` |
| System status page | `components/system/ConnectivityStatus` | E2E `status.spec.ts` |

## Matchmaking rules

| Requirement | Implementation | Verification |
|-------------|----------------|--------------|
| No self-matching (same socket or same identity) | `MatchmakingService` | Unit tests plus 5,000-step seeded invariant test |
| No multiple active matches | One session per identity, multi-tab takeover | Unit tests; E2E multi-tab takeover |
| Race-condition protection | Synchronous engine, per-socket state machine | 100 concurrent clients → 50 unique matches; E2E simultaneous and spammed Next checked against *chatting = 2 × matches* |
| No instant re-match with the same partner | 10 s avoid window, `pairWaiting` sweep every 2 s | Unit tests |

## Privacy and business rules

| Requirement | Implementation | Verification |
|-------------|----------------|--------------|
| MongoDB stores only account and login data | Single `users` model | Server test: no collections other than `users` after chats, reports and calls |
| No stored chats, recordings or call history | Messages are relayed only; media is peer to peer | Code review; `socket.test.ts`; no state retained after load cycles (`PERFORMANCE.md`) |
| No stored guest sessions, IP, activity or country history | Countries counted live only; per-IP caps use salted hashes | `live-stats.test.ts` (no identifiers), `connection-limiter.test.ts`; E2E `admin.spec.ts` (no IPs in the page); no IPs in logs (`SECURITY.md`) |
| Reports temporary | In-memory store with TTL and cap | `report.store.test.ts` |
| No admin block/unblock, no IP blocking or banning | Not implemented by design | Code review; admin API surface in `API.md` |

## Non-functional requirements

| Requirement | Implementation | Verification |
|-------------|----------------|--------------|
| Single theme source, no hardcoded colours | `apps/web/src/config/theme.config.ts`, CSS variables via `@theme inline` | Phase 12 scan: no hex or rgb values outside the theme config |
| Accessible UI (WCAG 2.1 AA) | Semantic landmarks, labelled controls, contrast-safe tokens | Phase 12 axe audit of every page: 0 violations; keyboard walk-through |
| Mobile support | Responsive layouts | E2E `mobile.spec.ts` (Pixel 7); Phase 12 screenshot review |
| Security (auth, CSRF, XSS, headers, rate limits) | argon2id, JWT cookies, Origin check, helmet, CSP, limits | Server `auth.test.ts`, `health.test.ts`, `env-production-guards.test.ts`; E2E `security.spec.ts`; `SECURITY.md` |
| Performance target (1,000 concurrent users) | Single instance, in-memory state | `npm run load`: 1,000 users, p95 3 ms, 0 errors (`PERFORMANCE.md`) |
| SEO: public pages, metadata, sitemap, robots.txt, structured data, noindex on private routes | `src/config/seo.config.ts`, `src/lib/seo`, `src/app/{robots,sitemap,opengraph-image}.ts(x)`; [SEO.md](SEO.md) | E2E `seo.spec.ts`; `verify:deploy` SEO checks; axe on all public pages |
| Production deployment | `infra/` nginx, coturn, pm2, `deploy.sh` | Local production rehearsal; `verify:deploy` 11/11 (`DEPLOYMENT.md`) |
| No `any`, strict TypeScript | `strict` in both projects | Phase 12 scan; `tsc --noEmit` on both projects |
| Separate projects and dependencies | `apps/server`, `apps/web`, each with its own `src/shared` copy | `shared-contract.test.ts` fails if the copies drift |

## Not verified here

These need real infrastructure or devices and are on the launch checklist in `DEPLOYMENT.md` §7:

- the `TURN_SECRET` mode against a real coturn;
- video on real phones over mobile data, Safari/iOS and Firefox;
- country detection behind the real proxy.
