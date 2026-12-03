# Stranger Chat — Phase 1 Architecture

Status: **Approved (Phase 2 started 2026-12-03 with the recommended defaults below)**
Date: 2026-12-03

## Decisions Adopted

The Phase 1 open questions were not answered explicitly, so these defaults are in effect until changed:

| # | Decision | Adopted default |
|---|----------|-----------------|
| D1 | Geolocation | `geoip-lite` offline lookup; `CF-IPCountry` when `TRUST_CF_HEADER=true` |
| D2 | Admin UI location | Same Next.js app under `/admin`, separate layout, server-side authorization |
| D3 | Text chat inside video page | Included |
| D4 | Country flags | SVG via `country-flag-icons` (emoji flags don't render on Windows) |
| D5 | 18+ confirmation | Required before chatting |
| D6 | Partner leaves | Remaining user goes to IDLE (no auto-requeue) |
| D7 | Dev MongoDB | Not installed on the dev machine yet. Needed from Phase 4 (local install, Docker or Atlas) |

## Phase Log

### Phase 2 — Project Setup (done)

Additions and deviations from the plan above:

- **`system:ping`** socket event (client → server, ack `{ serverTime }`) was added for connectivity checks. It is the only socket event so far.
- **`/status`** page in the web app shows REST, database and Socket.IO health. The placeholder home page links to it; Phase 3 replaces the home page.
- Theme CSS variables use the `--sc-` prefix (e.g. `--sc-primary`) and are mapped to Tailwind tokens `--color-*` in `globals.css`. A different prefix is needed because Tailwind's own `--color-*` names would otherwise reference themselves.
- Tailwind's default palette is disabled (`--color-*: initial`), so only semantic colours exist.
- **No workspaces and no shared package** (changed at the owner's request). `apps/web` and `apps/server` are independent npm projects, each with its own `node_modules`, `package-lock.json` and `tsconfig.json`. `packages/shared` and the root `tsconfig.base.json` were removed. Contract types (API response shape, error codes, health DTO, socket event maps) now exist in two copies: `apps/server/src/shared/` and `apps/web/src/shared/`. **Every contract change must be applied to both copies.** Phase 9 can add a test that compares the two folders to catch drift. Zod schemas planned for "shared" will also live per app.
- The `ws` override lives in both app `package.json` files.
- ESLint 10 (chosen by the Next.js template) prints `ERESOLVE overriding peer dependency` warnings for `eslint-plugin-import` and `eslint-plugin-jsx-a11y`, which have not declared ESLint 10 support yet. Lint runs correctly; this is a cosmetic install warning.
- The server starts without MongoDB and retries every 5 s. `bufferCommands` is off, so DB calls fail fast instead of hanging.
- An `overrides` entry pins `ws` to `^8.23.1` to fix GHSA-37g9-w4hg-h9qr in `socket.io-client`'s `engine.io-client` dependency. `npm audit` reports 0 vulnerabilities.
- Installed versions: Next.js 16.5.0, React 19.3.1, Tailwind 4.3.3, Express 5.3, Socket.IO 4.8.4, Mongoose 9.13, Zod 4.6, TypeScript 5.9, Vitest 5.1.
- Dependencies deferred to their phases: `argon2`, `jsonwebtoken`, `cookie-parser`, `express-rate-limit`, `geoip-lite`.

### Phase 3 — UI Development (done)

- **New dependencies (web):** `lucide-react` (icons, tree-shaken) and `country-flag-icons` (MIT). Flags are served as static SVG files from `public/flags/`, copied by `scripts/copy-flags.mjs`, so no flag JavaScript is bundled.
- **Route groups:** `(site)` with the public header/footer, `(chat)` with a compact full-height layout, and `admin/(dashboard)` with a sidebar shell. `admin/login` stands alone.
- **Chat session contract** (`src/lib/chat/chat-session.types.ts`): `status` (idle, searching, connected, ended), `matchId`, `partner.country`, `startedAt`, `endedAt`, `endReason`, `messages`, `strangerTyping`, `canReport`, plus actions `start`, `next`, `stop`, `sendMessage`, `setTyping`. `useMockChatSession` implements it now; Phase 5 adds a Socket.IO implementation with the same interface.
- **Media contract** (`src/lib/media/media.types.ts`): the permission states unknown, requesting, granted, denied, no-device, in-use and unsupported each have user-facing copy. `useMockMediaDevices` implements it now; Phase 7 adds the real `getUserMedia` version. Video Start stays disabled until permission is granted.
- **Admin live data contract** (`src/shared/admin.types.ts`): `LiveSnapshot` (totals, countries, connections) and `ReportRecord`. `CountryCount.code` is nullable for unknown countries.
- **18+ gate (D5):** shown before the first chat per browser session. It is stored in `sessionStorage` only, nothing is sent to the server, and it falls back to memory when storage is blocked.
- **Validation:** `src/shared/auth.schemas.ts` (zod) drives the login, register and profile forms. Password-match checks use zod's `when`, so they appear even while other fields are invalid. Phase 4 mirrors this file to the server.
- **Reusable UI:** Button/ButtonLink, Card, Input/Textarea (with password reveal), Checkbox, Modal (native `<dialog>`), Badge, Alert, Tabs, Skeleton, Spinner, StatusDot, EmptyState, CountryFlag, Logo, plus the Toast provider and the AdSlot.
- **`useNow`:** a shared ticking clock (`useSyncExternalStore`, one interval per period) used for chat and admin durations.
- **Testing done:** 14 routes at 1440×900 and 390×844 with no horizontal overflow, broken images or console errors. 10 scripted browser flows pass (Playwright): text chat lifecycle, Next, Stop, partner leaving, report validation and submit, video permission gating and toggles, register validation, admin report review, live duration ticking, mobile menu.
- **Not done (by design) in Phase 3:** real auth, sockets, WebRTC and admin data. The privacy and terms text is a draft and needs legal review.

### Phase 4 — Authentication (done)

- **No MongoDB install (owner's request).** `MONGODB_URI=memory` makes the server start `mongodb-memory-server` (dev dependency, MongoDB 8.2 binary under `node_modules/.cache`) with WiredTiger storage in `MONGODB_MEMORY_DB_PATH`, so data survives restarts and auto-reloads. It is loaded with a dynamic `import()` only in memory mode and is refused when `NODE_ENV=production`. Production uses a normal connection string.
- **New server dependencies:** `argon2` (argon2id: m=19 MiB, t=2, p=1, the OWASP baseline), `jsonwebtoken` (HS256 pinned, issuer and audience checked), `cookie-parser`, `express-rate-limit`. Dev only: `mongodb-memory-server`, `@types/*`.
- **`users` collection** exactly as designed in §6. `strict: 'throw'`, `versionKey: false`, `passwordHash`/`failedLoginCount`/`lockUntil` use `select: false`. Indexes: unique `email`, and unique `username` with case-insensitive collation. Automatic index building is off on the schema, and indexes are created explicitly after connecting (`ensureIndexes`). Mongoose's automatic init is cached and fails permanently if the model loads before the connection when `bufferCommands` is off, which was caught by the CLI test.
- **Endpoint additions and deviations from §7** (all in [API.md](API.md)):
  - `GET /auth/session` was added. It always returns 200 with `user` or `null`, so guests' browsers don't log a 401 on every page.
  - `DELETE /users/me` requires `{ password }`.
  - `POST /auth/logout` and `POST /admin/auth/logout` are idempotent and need no valid session.
- **CSRF:** state-changing requests must carry an allowed `Origin` header (§13), in addition to `SameSite=Lax`.
- **Login hardening:**
  - Unknown emails still run an argon2 verify, so timing doesn't reveal whether an account exists.
  - After 10 failed attempts the account is locked for 15 minutes, with a counter that increments atomically.
  - The `ACCOUNT_LOCKED` message reveals that the email exists. That's accepted, because registration (`EMAIL_TAKEN`) reveals it anyway.
- **Rate limits** are created per app instance and can be overridden in `createApp({ rateLimits })` (used by tests). The store is in memory and moves to Redis in Phase 10.
- **Admin creation:** `npm run admin:create` (real MongoDB) or `DEV_ADMIN_*` (development). Seeding re-hashes only when the password actually changed, so admin sessions survive dev reloads.
- **Web:**
  - `AuthProvider` (root) loads the session from `/auth/session`.
  - `RequireUser` guards `/profile`.
  - `AdminSessionProvider` and the per-page `AdminOnly` gate guard `/admin/*`.
  - Login and registration honour `?next=` with open-redirect protection (`//host` is rejected).
  - Server field errors (e.g. `EMAIL_TAKEN`) appear under the matching input.
- **Next.js 16 note (important for Phase 5/7):** with Cache Components, recently visited routes stay mounted but hidden (React `Activity`), and their state is preserved. Effects are cleaned up when a route is hidden and re-run when it is shown again.
  - Guards must decide only from fresh checks, not from preserved state. This caused a real bug, fixed here.
  - Socket connections, queue membership and camera tracks **must** be tied to effects, so leaving `/chat/*` disconnects and releases the camera.
  - Layouts must always render `{children}`, so guards live in pages (Next's instant-navigation validation requires this).
- **Testing:**
  - Server: 35 tests (Vitest + Supertest against in-memory MongoDB). They cover registration, duplicates, validation, role injection, stored fields, login and generic errors, lockout, sessions, forged cookies, logout, username and password change with other-device sign-out, deletion, guest tokens, admin login and cookie separation, demotion revoking access, Origin rejection, rate limiting, and 503 without a DB.
  - Browser: 10 end-to-end auth flows plus the 11 Phase 3 flows, all passing.
  - CLI: create, idempotent re-run, reset password, refusal in memory mode, invalid input.

### Phase 5 — Random Matchmaking (done)

- **Contract:** [SOCKET_EVENTS.md](SOCKET_EVENTS.md). Events match §8 for matchmaking: `queue:join` (+ `takeover` flag), `queue:leave`, `chat:next`, `chat:stop` → `session:ready`, `queue:searching`, `match:found`, `match:ended`, `session:replaced`.
- **Engine:** `MatchmakingService` is a pure synchronous class (sessions map, per-mode waiting queue with O(1) add/remove, matches map, active-identity index), with notifications injected through a `MatchmakingNotifier`. This is the seam for a future Redis implementation (Phase 10).
- **Deviation from §9.2: no instant re-match.** The planned "soft" previous-partner rule could never take effect: a newcomer always pairs with whoever is waiting, so each queue holds at most one person, and two users who both pressed Next were instantly re-paired. The replacement:
  - a pair that just ended is blocked for 10 s;
  - a `pairWaiting()` pass every 2 s pairs eligible waiting users;
  - a newcomer gets a random partner among everyone waiting.
- **Socket security:**
  - handshake `allowRequest` Origin check (WebSockets bypass CORS);
  - cookie or guest-token identity in `io.use`;
  - zod-validated payloads;
  - acks required;
  - per-socket token buckets;
  - disconnect after 20 violations;
  - a 500 ms join/next cooldown in the engine.
- **Config changes:** guest-token REST limit raised from 20 to 120 per hour per IP, because shared NAT (campus, office, mobile carriers) would otherwise lock out real users. New settings: `socket.sweepIntervalMs` 30 s and `socket.pairIntervalMs` 2 s.
- **Country is `null` in this phase.** Country lookup (`geoip-lite` / `CF-IPCountry`) lands with the admin statistics in Phase 8. The UI shows "Unknown".
- **Web:** `useChatSession` (real) replaces `useMockChatSession` (deleted) behind the same `ChatSession` interface.
  - Extra fields: `connection` (connecting, connected, reconnecting, unavailable), `conflict` + `takeOver()`, `messagingAvailable` (false until Phase 6).
  - New components: `ConnectionNotice` and `TakeoverModal`.
  - The socket lives in an effect, so hidden routes disconnect.
- **Testing:**
  - 18 unit tests for the engine, including a 5,000-step seeded random-operation test that checks every invariant after each step: no self or same-identity match, every member in exactly one match, at most one active session per identity, queue sizes consistent.
  - 13 socket integration tests: auth, forged token, foreign Origin, cookie identity, pairing roles, Next/Stop/disconnect notifications, validation, media requirement, multi-tab takeover, rate limiting, **100 concurrent clients → exactly 50 unique matches**, cleanup.
  - 7 multi-browser Playwright flows, plus server-down and retry.
  - 66 server tests in total.
- **Superseded tests:** the Phase 3 mock-chat browser flows (canned stranger replies) no longer apply now that sessions are real. They were replaced by the Phase 5 multi-browser flows.

### Phase 6 — Text Chat (done)

- **Events:** `chat:message` (ack with server id/time), `chat:typing` (fire-and-forget), `report:submit` (ack with report id). Full rules in [SOCKET_EVENTS.md](SOCKET_EVENTS.md).
- **Relay, no storage:** the server resolves the partner from the live match at send time and emits to that socket only. Message text is never stored, never logged, and never included in error logs.
- **Server-side normalisation** (`normalizeMessageText`) strips control and invisible characters, including bidirectional-override characters often used for spoofing, and trims. It is implemented with code-point ranges rather than regex escapes. Generating that file corrupted escapes such as `\u2028` into real line-separator characters and broke the build, so the code now avoids escapes entirely. A scan of all source files confirmed no control characters remain anywhere.
- **Reports (§11):**
  - In-memory `ReportStore`: cap 500, TTL 24 h, one per reporter per match, 5 per reporter per 10 min.
  - Reportable during the match or for 60 s after it ends, kept by the engine as `endedMatches` with participant snapshots, so a partner who disconnects can still be reported.
  - Each session gets an anonymous `sessionRef` for the report record.
  - `ReportRecord` gained `matchId`.
  - Admin review UI and API remain Phase 8.
- **Event wrapper:** now supports `ack: 'none'` for fire-and-forget events (typing).
- **Web:**
  - `useChatSession` sends with optimistic delivery status (sending, then the Delivered tick, or "Not delivered").
  - Typing is throttled to one `true` per 2 s plus `false` after 3 s idle, on blur, or on send. The stranger's indicator auto-hides after 5 s.
  - `report()` submits for real and hides the Report button after success.
  - Chat length limits now come from the shared `CHAT_LIMITS` rather than `app.config.ts`.
- **Testing:**
  - 82 server tests: report store (fields, duplicates, per-reporter limit, TTL and cap), normaliser (control, zero-width and RTL-override characters, emoji and non-Latin text kept), report window in the engine, and socket tests for relay both ways, no leaks to outsiders or old partners, validation, typing, reports during and after a match, duplicate and foreign-match rejection, and **no collections other than `users` in MongoDB**.
  - Browser: 9 two-browser messaging flows, including an XSS payload rendered inert, plus the Phase 5 and Phase 4 regression suites, all passing.

### Phase 7 — Video Chat (done)

- **Deviation from §7:** ICE servers are delivered over the authenticated socket (`rtc:config` with ack) instead of `GET /rtc/ice-servers`. The socket already carries the user or guest identity, so no second REST auth path is needed.
- **ICE configuration (env):**
  - `STUN_URLS`;
  - `TURN_URLS` plus either `TURN_SECRET` (coturn REST credentials: username `expiry:random`, credential `base64(HMAC-SHA1(secret, username))`, TTL from `TURN_CREDENTIAL_TTL_SECONDS`) or static `TURN_USERNAME`/`TURN_CREDENTIAL`.
  - The env is validated (TURN URLs require credentials; secret ≥ 32 characters).
- **Signaling:**
  - `rtc:ready`, `rtc:offer`, `rtc:answer`, `rtc:ice-candidate`, `rtc:media-state` are relayed only within the sender's current **video** match.
  - Offers are accepted only from the initiator and answers only from the receiver.
  - The `rtc:ready` handshake guarantees the receiver is listening before the offer is sent. Without it, the initiator's offer could be emitted before the receiver's React effect had registered listeners. Details in [SOCKET_EVENTS.md](SOCKET_EVENTS.md).
- **Web:**
  - `useMediaDevices` (real `getUserMedia`, 720p ideal / 30 fps, echo cancellation and noise suppression) replaces the mock. It maps DOM errors to denied, no-device, in-use or unsupported; auto-acquires when the Permissions API says the camera is already granted; and stops tracks on unmount or hide, re-acquiring when the page is shown again.
  - `useVideoCall` owns the `RTCPeerConnection` per `matchId`, with derived state keyed by match id (no synchronous setState in effects).
  - `VideoStage` shows the real remote and local video, overlays for each call state, "Stranger is muted", "camera off", and "Tap to enable sound" when the browser blocks autoplay with audio.
- **Not committed to the project:** `node-turn` was evaluated as a dev TURN server, but its dependency js-yaml 3.x has high-severity advisories with no fix available. It was used only from an isolated scratch folder for testing. The project audit stays at 0 vulnerabilities in both apps.
- **TURN testing findings:**
  - Relay-only calls connected through a local TURN server, with the selected candidate pair `relay ↔ relay` read from `getStats()`.
  - On Windows, once camera permission is granted, Chrome binds ICE sockets to the LAN interface and cannot reach a TURN server listening on `127.0.0.1`. Local TURN tests must use the LAN IP. This is a test-environment detail; production TURN is never on loopback.
  - Time-limited (`TURN_SECRET`) credentials are unit-tested against an independent HMAC computation but **not yet against a real coturn**. That is part of the Phase 11 deployment checklist.
- **Privacy note:** the development default STUN is Google's public server, which sees users' public IPs. Production should use the project's own coturn for STUN as well.
- **Testing:**
  - 91 server tests: ICE config (STUN only, static, REST credentials with independent HMAC check, unique usernames), signaling relay (handshake, offer/answer/candidate/media-state, role enforcement, drops for text, stale and outsider signals, oversized SDP).
  - Browser, real WebRTC between two Chromium instances with fake camera/mic: live local preview, call established with remote video playing on both sides, mute and camera-off reflected in track state and the partner's UI, Next closing the old connection and reconnecting, leaving the page stopping all tracks and closing connections, denied permission guidance, forced relay through TURN, and failure UI when TURN is unreachable.
  - Phase 5 and 6 suites updated for real media (fake devices) and passing.

### Phase 8 — Admin Live Monitoring (done)

- **Geolocation (D1):**
  - `geoip-country` (country-only MaxMind GeoLite2 data, 8.5 MB, refreshed upstream daily) instead of `geoip-lite` (115 MB). The GeoLite2 attribution was added to the Privacy Policy.
  - `CF-IPCountry` is honoured only with `TRUST_CF_HEADER=true`, and `X-Forwarded-For` only with `TRUST_PROXY=true` (nearest hop).
  - The IP is capped at 64 characters and validated with `net.isIP`.
  - **Dependency note:** `geoip-country` declares `ip-address@^6` (high-severity advisories). That library is used only by the package's optional `updatedb` script, not at runtime, but the server pins it to `^10.7.7` via `overrides` so the audit stays at 0.
- **Shared realtime state:** `createRealtimeState()` holds the matchmaking engine, report store and new `LiveStatsService`. It is passed to both `createApp({ realtime })` (REST admin routes) and `createRealtime(httpServer, { state })` (sockets).
- **`LiveStatsService`** computes snapshots on demand from engine state, in O(sessions + matches) work:
  - unique identities for active, guest and registered counts;
  - socket states for searching and chatting;
  - per-mode match counts;
  - countries (unknown last);
  - up to 200 connections;
  - a 60 s rolling disconnect counter.

  It contains no IPs, identity keys or socket ids (tested).
- **`/admin` namespace:**
  - admin-cookie authentication and session re-validation every 15 ticks (30 s);
  - snapshot on connect, then every 2 s only while admins are connected;
  - `admin:report-new` pushed through a `ReportStore.onAdd` listener.
- **REST** (see [API.md](API.md)): `GET /admin/live/snapshot`, `GET /admin/reports?status=`, `PATCH /admin/reports/:id` (statuses open, reviewed, dismissed; "Reopen" included). Still no block or ban (§5).
- **Web:**
  - `AdminLiveProvider` keeps one `/admin` socket (with `forceNew`) for all dashboard pages.
  - The header "Live" indicator reflects the real connection (Live, Connecting, Offline).
  - `ReportsPanel` uses REST with loading, error and empty states, plus live arrival with a toast.
  - All mock data (`src/lib/mock`, `useMockLiveSnapshot`) was deleted; there is no mock data left in the app.
- **Testing:**
  - 108 server tests: country resolver (IPv4/IPv6, private and malformed, mapped IPv6, XFF trust, CF trust and invalid codes), live stats (counts, unique identities, country ordering, no identifiers, disconnect window), admin namespace auth (none, user cookie, cookie swapped), immediate snapshot, real US/IN guests via `X-Forwarded-For` reflected in totals, countries and connections, the partner's country in `match:found`, disconnect counting, report push, report list/filter/update, input validation and auth on every endpoint.
  - Browser: admin dashboard with live updates, real countries for both strangers, ticking connection duration, an instant report with countries, review persisting across reload, disconnect counter, and no IPs in the page. For local country testing a throwaway reverse proxy (outside the project) set `X-Forwarded-For`, as nginx will in production. Injecting the header from the browser is correctly rejected by CORS.
  - Phase 4–7 browser suites all re-run and passing.
- **Test-only gotchas worth knowing:**
  - Socket.IO clients multiplex namespaces of the same host over one connection, so `/` and `/admin` sockets created in the same client share the first handshake's headers and cookies. The web app uses `forceNew` for the admin socket.
  - Next.js keeps hidden routes in the DOM, so queries must target visible elements.

### Phase 9 — Security & Testing (done)

- **Security review:** [SECURITY.md](SECURITY.md) lists controls, five findings fixed, and residual risks R1–R9 that need decisions. Fixes:
  - web security headers and CSP (built from the configured API origins), plus `poweredByHeader: false`;
  - per-IP Socket.IO connection caps (salted-hash keys);
  - P2P IP-exposure disclosure and the `NEXT_PUBLIC_WEBRTC_RELAY_ONLY` privacy mode;
  - `RATE_LIMIT_MULTIPLIER`, refused in production;
  - a contract-drift test.
- **New env:** `RATE_LIMIT_MULTIPLIER`, `SOCKET_MAX_CONNECTIONS_PER_IP`, `SOCKET_CONNECTIONS_PER_MINUTE_PER_IP` (server); `NEXT_PUBLIC_WEBRTC_RELAY_ONLY` (web); `NEXT_DIST_DIR` (web, used by E2E to build into `.next-e2e`).
- **Permanent E2E suite** ([TESTING.md](TESTING.md)):
  - `@playwright/test` 1.65.2 in `apps/web/e2e`, with 38 tests across desktop and mobile (Pixel 7) projects.
  - `webServer` starts an isolated API (port 4100, fresh memory DB) and a production web build (port 3100), so it never conflicts with dev servers or data.
  - Race-condition tests check the server invariant through the admin API.
  - Three consecutive green runs.
- The throwaway Python scripts used in Phases 3–8 are replaced by this suite.
- **Server tests:** 129, adding the connection limiter, contract drift and production env guards (spawned in a clean child process).

### Phase 10 — Performance & Scaling (done)

- **Results** ([PERFORMANCE.md](PERFORMANCE.md)), measured on an i3-9100 with the load generator on the same machine:
  - 100 users / 50 video calls: 1.7 % CPU, 124 MB, message p95 3 ms, 0 errors;
  - 1,000 users / 462 calls: 11 % CPU, 171 MB, message p95 3 ms, 0 errors;
  - a 6-round soak showed no leak.
- **New tooling:** `apps/server/tests/load/load-test.ts` (`npm run load`; `pidusage` dev dependency). It runs a production-mode server in a temp working directory with production rate limits; guest tokens are signed by the tool.
- **New permanent test:** "no state is retained" (all in-memory maps empty after repeated cycles); `endedMatchCount()` was added to the engine for it.
- **Optimization: video bitrate cap** of 1,500 kbps per sender via `setParameters` after the offer or answer. A first attempt with `addTransceiver(sendEncodings)` broke receiving video, because it bypasses transceiver reuse; caught by E2E.
- **Relay usage tracking:** new `rtc:transport` event; `MatchRecord.relayedBy`; `LiveTotals.relayedVideoChats` and `LiveConnection.relayed`; a dashboard stat card and a "via TURN" badge. Verified with a real TURN server.
- **Redis evaluated, not adopted:** one instance has ~10× the target headroom. Triggers and the migration design are in PERFORMANCE.md.

### Phase 11 — Deployment (done: kit + rehearsal)

- **Deployment kit** in `infra/`:
  - nginx bootstrap and full configs (TLS, WebSocket proxying, `X-Forwarded-For` overwrite, access logs off);
  - coturn `turnserver.conf` (REST auth, TLS on 443, private-range denial, quotas, logs off);
  - pm2 ecosystem (one API instance, required by the in-memory state);
  - production env templates and `deploy.sh`.

  Guide: [DEPLOYMENT.md](DEPLOYMENT.md).
- **Code changes:** a `HOST` env var (production binds to `127.0.0.1`).
- **New tool:** `tests/deploy/verify-deployment.ts` (`npm run verify:deploy`) with a dependency-free STUN/TURN client (`turn-client.ts`). It performs a binding request and a long-term-credential TURN Allocate + Refresh(0).
- **Production rehearsal on this machine:**
  - compiled API with `NODE_ENV=production` from an env-free folder, production web build, stand-alone MongoDB, real TURN server;
  - verifier: 11 passed, 0 failed; the API and web are unreachable via the LAN IP;
  - admin created with the compiled CLI; a `Secure` admin cookie; a real video call, chat and live dashboard under the production CSP with no violations;
  - only 2 operational log lines for the whole session.
- **Not done (needs your hosting choice):** provisioning real servers, DNS and certificates, and the `TURN_SECRET` check against a real coturn. Each is a checklist item in DEPLOYMENT.md §7.

### Phase 12 — Final Quality Review (done)

- **Requirements traceability:** [REQUIREMENTS.md](REQUIREMENTS.md) maps every specified requirement to its implementation and its test.
- **Bug found and fixed:** the `/status` page always reported Socket.IO as failing, because sockets require a guest token since Phase 5. It now gets a token first; new E2E `status.spec.ts` guards it.
- **Accessibility (axe, WCAG 2.0/2.1 A/AA + best practice, every page):** fixed contrast of red error text (new theme token `dangerText`), the danger button and the own-bubble timestamp; added an `h1` to `/status` and landmarks to `/admin/login`. Result: 0 violations. Keyboard: all controls reachable, visible focus ring, dialogs take and release focus, Escape closes them.
- **UI consistency:** rule scans clean (no hardcoded colours, no `any`, no comments, no `console.log`, no TODOs); desktop and 390 px mobile screenshots reviewed.
- **Docs:** `apps/web/README.md` boilerplate replaced; TESTING and SECURITY updated.

### SEO (after Phase 12)

- **Central config:** `apps/web/src/config/seo.config.ts` (site URL from `NEXT_PUBLIC_SITE_URL`, required in production builds) plus a page registry that drives metadata, breadcrumbs and the sitemap. Helpers are in `src/lib/seo/`. Details: [SEO.md](SEO.md).
- **New public pages**, all static: `/random-video-chat`, `/random-text-chat`, `/talk-to-strangers`, `/how-it-works`, `/safety`, `/faq`, `/about`, `/contact`. `/privacy` moved to `/privacy-policy` with a 308 redirect. The homepage was expanded with content sections and an FAQ.
- **Technical SEO:**
  - `robots.ts` and `sitemap.ts`;
  - canonical URLs, Open Graph and Twitter/X tags, and a generated 1200×630 social image and icons (from the theme colours);
  - JSON-LD: `WebSite`, `Organization`, `WebApplication`, `BreadcrumbList`, `FAQPage`;
  - a 404 page with `noindex` and links to popular pages.
- **Private routes:** `noindex` via meta tags and `X-Robots-Tag` (`next.config.ts`). The API sends `X-Robots-Tag: noindex, nofollow` on every response.
- **Performance:** links to `/chat/*` and `/status` are not prefetched, so public pages never download Socket.IO or WebRTC code. Lab LCP is about 1 s and CLS ≤ 0.03 on an emulated phone.
- **Tests:** new `e2e/seo.spec.ts` (28 tests), and SEO checks in `verify:deploy`.

---

## 1. Requirements Inspection — Key Constraints Extracted

| # | Constraint | Architectural consequence |
|---|-----------|---------------------------|
| 1 | Guests have no DB record | Guest identity = signed, short-lived token held by the browser; server keeps guest state in memory only |
| 2 | MongoDB stores only account/login data | Exactly one collection: `users`. No messages, reports, sessions, history |
| 3 | Live data is temporary | All presence, queues, matches, stats and reports live in in-process stores behind interfaces (swap to Redis later) |
| 4 | No self-match, no double match, no races | Single `MatchmakingService` owns all state transitions; transitions are synchronous (no `await` between "pick partner" and "commit match") |
| 5 | Video requires cam + mic | Client-side permission gate before `queue:join` with `mode: video`; server requires `mediaReady: true` for video queue |
| 6 | Text works without devices | Text queue is completely independent of media APIs |
| 7 | Never expose full IPs | IP is read once at socket handshake → converted to ISO country code → IP discarded. Never stored, logged, or sent to admin |
| 8 | Reports not persisted | In-memory report store with TTL + max size; lost on restart (documented limitation) |
| 9 | No block/ban/IP ban | Admin can only view, mark reviewed, or dismiss reports |
| 10 | One theme file | `apps/web/src/config/theme.config.ts` → CSS variables → Tailwind v4 `@theme` |
| 11 | Ads later, not now | `AdSlot` component renders nothing while `ads.enabled = false`; layout reserves positions outside chat/video areas |
| 12 | Scale target: 100 users / 50 calls | Single backend instance is sufficient; interfaces prepared for Redis + Socket.IO Redis adapter |

---

## 2. High-Level Architecture

```
                 ┌──────────────────────────── Browser ────────────────────────────┐
                 │  Next.js app (apps/web)                                          │
                 │   ├─ REST client (fetch, credentials: include)                    │
                 │   ├─ Socket.IO client  ── namespace "/"      (chat users)        │
                 │   │                    └─ namespace "/admin" (admin dashboard)   │
                 │   └─ RTCPeerConnection ◄──────── media (P2P or via TURN) ───────►│ other browser
                 └──────────────┬──────────────────────────┬───────────────────────┘
                                │ HTTPS (REST)             │ WSS (Socket.IO)
                 ┌──────────────▼──────────────────────────▼───────────────────────┐
                 │  Node.js + Express + Socket.IO (apps/server)                     │
                 │   ├─ REST: auth, account, admin, ICE config                      │
                 │   ├─ Socket "/": presence, matchmaking, text relay, RTC signaling│
                 │   ├─ Socket "/admin": live snapshots, new-report events          │
                 │   └─ In-memory stores: Presence, Queues, Matches, Reports        │
                 └──────────────┬──────────────────────────────────────────────────┘
                                │                         ┌──────────────────────┐
                        ┌───────▼───────┐                 │ coturn (STUN + TURN) │
                        │ MongoDB       │                 │ time-limited creds   │
                        │ users only    │                 └──────────────────────┘
                        └───────────────┘
```

Responsibilities:

- **Frontend**: UI, device permission handling, WebRTC peer connection, rendering live state. Holds no secrets.
- **Backend**: identity, authorization, matchmaking, message relay (not storage), signaling relay, live stats, TURN credential minting.
- **MongoDB**: registered accounts only.
- **coturn**: NAT traversal. Backend mints short-lived HMAC credentials (`use-auth-secret`); the static secret never leaves the server.

Media never passes through the Node server.

---

## 3. Repository & Folder Structure

Two fully independent npm projects (own `package.json`, lockfile, `node_modules`, tsconfig). There is no shared package: each app keeps its own copy of the contract types in `src/shared/` (see Phase 2 log). In each app, `src/shared/` holds error codes, API/DTO types, socket event maps and (later) zod schemas.

```
stranger-chat/
├─ package.json                     convenience scripts only, no dependencies
├─ .editorconfig
├─ .gitignore
├─ docs/
│  ├─ ARCHITECTURE.md               this document
│  ├─ API.md                        REST contract (Phase 4+)
│  ├─ SOCKET_EVENTS.md              event contract (Phase 5+)
│  ├─ TESTING.md                    (Phase 9)
│  └─ DEPLOYMENT.md                 (Phase 11)
│
├─ apps/
│  ├─ web/                          Next.js (App Router) + TypeScript + Tailwind v4
│  │  ├─ public/
│  │  └─ src/
│  │     ├─ app/
│  │     │  ├─ (public)/            landing, privacy, terms
│  │     │  │  ├─ page.tsx
│  │     │  │  ├─ privacy/page.tsx
│  │     │  │  └─ terms/page.tsx
│  │     │  ├─ (auth)/
│  │     │  │  ├─ login/page.tsx
│  │     │  │  └─ register/page.tsx
│  │     │  ├─ chat/
│  │     │  │  ├─ text/page.tsx
│  │     │  │  └─ video/page.tsx
│  │     │  ├─ profile/page.tsx
│  │     │  ├─ admin/
│  │     │  │  ├─ login/page.tsx
│  │     │  │  └─ (dashboard)/
│  │     │  │     ├─ layout.tsx     admin shell, separate from public layout
│  │     │  │     ├─ page.tsx       live overview
│  │     │  │     ├─ connections/page.tsx
│  │     │  │     └─ reports/page.tsx
│  │     │  ├─ layout.tsx           Inter font, theme vars injection
│  │     │  ├─ not-found.tsx
│  │     │  └─ globals.css          Tailwind import + @theme mapping to CSS vars
│  │     ├─ components/
│  │     │  ├─ ui/                  Button, Card, Input, Badge, Modal, Spinner, Toast, Select
│  │     │  ├─ layout/              Navbar, Footer, MobileNav, PageContainer
│  │     │  ├─ ads/                 AdSlot (renders null while disabled)
│  │     │  ├─ chat/                MessageList, MessageInput, ChatControls, StatusBar, ReportDialog
│  │     │  ├─ video/               VideoStage, LocalPreview, RemoteVideo, MediaControls, PermissionGate
│  │     │  └─ admin/               StatCard, CountryTable, ConnectionsTable, ReportsTable
│  │     ├─ config/
│  │     │  ├─ theme.config.ts      THE single colour source of truth
│  │     │  ├─ app.config.ts        app name, limits, feature flags (ads.enabled=false)
│  │     │  └─ env.ts               validated public env (NEXT_PUBLIC_* only)
│  │     ├─ lib/
│  │     │  ├─ api/                 typed REST client
│  │     │  ├─ socket/              socket factory (chat + admin)
│  │     │  ├─ webrtc/              PeerConnection manager, media helpers
│  │     │  └─ theme/               buildCssVariables(theme)
│  │     ├─ hooks/                  useAuth, useMatchmaking, useTextChat, useVideoChat, useMediaDevices, useAdminLive
│  │     ├─ providers/              AuthProvider, SocketProvider, ToastProvider
│  │     ├─ types/
│  │     └─ middleware.ts           route guards (UX only; real auth is on the server)
│  │
│  └─ server/                       Express + Socket.IO + TypeScript
│     └─ src/
│        ├─ config/
│        │  ├─ env.ts               zod-validated env, fails fast on boot
│        │  └─ app.config.ts        limits, timeouts, rate-limit values
│        ├─ db/
│        │  └─ mongoose.ts
│        ├─ models/
│        │  └─ user.model.ts
│        ├─ modules/
│        │  ├─ auth/                controller, service, routes, schemas
│        │  ├─ users/               profile, password change, account delete
│        │  ├─ admin/               admin auth, live snapshot, reports review
│        │  ├─ rtc/                 ICE server config + TURN credential minting
│        │  └─ health/
│        ├─ realtime/
│        │  ├─ io.ts                Socket.IO server setup, namespaces, CORS
│        │  ├─ middleware/          socketAuth, eventValidation, socketRateLimit
│        │  ├─ handlers/            queue, chat, rtc, report, admin
│        │  └─ services/
│        │     ├─ presence.service.ts
│        │     ├─ matchmaking.service.ts
│        │     ├─ chat-relay.service.ts
│        │     ├─ signaling.service.ts
│        │     ├─ report.service.ts
│        │     └─ live-stats.service.ts
│        ├─ stores/                 interfaces + in-memory implementations
│        │  ├─ presence.store.ts
│        │  ├─ queue.store.ts
│        │  ├─ match.store.ts
│        │  └─ report.store.ts
│        ├─ geo/                    ip → country code (IP discarded immediately)
│        ├─ middleware/             requireAuth, requireAdmin, errorHandler, rateLimiters, originCheck
│        ├─ utils/                  logger (pino, redacted), AppError, tokens
│        ├─ scripts/
│        │  └─ create-admin.ts      CLI to create/promote admin (no public admin signup)
│        ├─ app.ts                  express app (no listen, testable)
│        └─ server.ts               http server + io + listen + graceful shutdown
│     └─ tests/
│        ├─ unit/                   matchmaking, stores, token utils
│        ├─ integration/            REST via supertest, sockets via socket.io-client
│        └─ load/                   (Phase 10)
│
└─ infra/                           (Phase 11) nginx config, coturn config, pm2 ecosystem, docker-compose for local Mongo/coturn
```

---

## 4. Centralized Theme Design

Single source: `apps/web/src/config/theme.config.ts`

```ts
export const themes = {
  midnightNeon: {
    name: 'Midnight Neon',
    colors: {
      background: '#090D18',
      foreground: '#FFFFFF',
      primary: '#7C3AED',
      primaryHover: '#6D28D9',
      secondary: '#A78BFA',
      accent: '#22D3EE',
      card: '#171E31',
      cardHover: '#202A40',
      muted: '#94A3B8',
      border: '#293449',
      success: '#22C55E',
      warning: '#F59E0B',
      danger: '#EF4444',
      input: '#111827',
      inputBorder: '#334155',
    },
  },
} as const satisfies Record<string, ThemeDefinition>;

export const activeThemeKey = 'midnightNeon';
```

Pipeline:

1. `lib/theme/buildCssVariables.ts` converts the active theme into `:root { --color-primary: #7C3AED; ... }` (camelCase → kebab-case).
2. Root `layout.tsx` (server component) injects that CSS into `<head>` at render time, so no generated file can drift out of sync.
3. `globals.css` contains only the Tailwind v4 mapping, with **names, not colours**:
   ```css
   @import "tailwindcss";
   @theme inline {
     --color-background: var(--color-background);
     --color-primary: var(--color-primary);
     /* ...one line per semantic token... */
   }
   ```
4. Components use semantic utilities only: `bg-background`, `text-foreground`, `bg-primary hover:bg-primary-hover`, `border-border`, `text-muted`.
5. Gradients/glows are built from the same variables (e.g. `from-primary to-accent`).

Future themes: add another entry to `themes`; switching later only means changing which theme's variables are emitted (e.g. under `[data-theme="x"]`). Not implemented now.

Enforcement: an ESLint rule (`no-restricted-syntax` for hex/rgb literals in `components/` and `app/`) will flag hardcoded colours.

---

## 5. Identity Model

| Identity | How it is created | Where it lives | Lifetime |
|----------|-------------------|----------------|----------|
| Guest | `POST /api/auth/guest` returns a signed JWT `{ sub: "g_<random>", typ: "guest" }` | Browser `sessionStorage` + server memory while connected | 12 h max; nothing in DB |
| Registered user | Register/login → httpOnly session cookie | `users` collection + cookie | 7 days, revocable via `tokenVersion` |
| Admin | Same `users` collection, `role: "admin"`, created only via `create-admin` CLI | Separate cookie `sc_admin` with shorter TTL (8 h) | Revocable via `tokenVersion` |

- An **identity key** (`user:<id>` or `guest:<id>`) is used for matchmaking. This is what prevents self-matching across multiple tabs.
- **Multiple tabs**: one identity can have at most **one active chat session** (searching or matched). If a second tab tries to join, the server rejects it with `SESSION_ACTIVE_ELSEWHERE` and the UI offers "Use here instead", which ends the other tab's session cleanly.

---

## 6. Database Design (MongoDB)

Exactly one collection.

### `users`

| Field | Type | Notes |
|-------|------|-------|
| `_id` | ObjectId | |
| `email` | string | unique, lowercase, trimmed, max 254 |
| `username` | string | unique (case-insensitive index), 3–20 chars, `[a-zA-Z0-9_]` |
| `passwordHash` | string | argon2id; `select: false` |
| `role` | `"user" \| "admin"` | default `"user"` |
| `tokenVersion` | number | increments on logout-all / password change → invalidates old cookies |
| `failedLoginCount` | number | brute-force protection (login-related) |
| `lockUntil` | Date \| null | temporary lockout after repeated failures |
| `termsAcceptedAt` | Date | consent record for registration |
| `createdAt` / `updatedAt` | Date | Mongoose timestamps |

Indexes: `{ email: 1 } unique`, `{ username: 1 } unique` with collation strength 2.

Deliberately **not** stored: last-seen, last IP, country, login history, chat counts, reports, guest anything.

Account deletion (`DELETE /api/users/me`) hard-deletes the document.

---

## 7. REST API Design

Base: `/api/v1`. JSON only. All bodies validated with zod schemas (server copy in `apps/server/src/shared`, mirrored in `apps/web/src/shared` for client-side form validation).

Response shape:
```json
{ "ok": true,  "data": { } }
{ "ok": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "fields": { } } }
```

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/health` | none | liveness (no user data) |
| POST | `/auth/guest` | none | issue guest token |
| POST | `/auth/register` | none | create account, set cookie |
| POST | `/auth/login` | none | verify credentials, set cookie |
| POST | `/auth/logout` | user | clear cookie |
| GET | `/auth/me` | user | current user DTO |
| PATCH | `/users/me` | user | change username |
| PATCH | `/users/me/password` | user | change password (bumps `tokenVersion`) |
| DELETE | `/users/me` | user | delete account |
| GET | `/rtc/ice-servers` | guest or user | STUN + time-limited TURN credentials |
| POST | `/admin/auth/login` | none | admin login, sets `sc_admin` |
| POST | `/admin/auth/logout` | admin | clear admin cookie |
| GET | `/admin/auth/me` | admin | admin DTO |
| GET | `/admin/live/snapshot` | admin | initial live stats (then sockets take over) |
| GET | `/admin/reports` | admin | list in-memory reports (filter by status) |
| PATCH | `/admin/reports/:id` | admin | set status `reviewed` \| `dismissed` |

Not included: admin block/unblock, IP banning, user search, history endpoints.

---

## 8. Socket.IO Event Design

Two namespaces:

- `/`: chat users (guest or registered). Auth in the handshake: cookie for registered users, `auth.guestToken` for guests.
- `/admin`: admin only (via the `sc_admin` cookie). A non-admin connection is refused in middleware.

All client→server events use **acknowledgement callbacks** returning `{ ok: true, data } | { ok: false, error }`. Every payload is validated with zod; an invalid payload gets an error ack and is never processed.

### 8.1 Session state machine (per socket)

```
           queue:join                 partner found
  IDLE ───────────────► SEARCHING ────────────────► MATCHED
   ▲  ◄────────────────     │                          │
   │     queue:leave         │                          │ chat:next  → SEARCHING (same mode)
   │                          │                          │ chat:stop  → IDLE
   └──────────────────────────┴──────────────────────────┘ partner left → IDLE (partner gets match:ended)
                                                           disconnect  → removed entirely
```

### 8.2 Client → Server (`/`)

| Event | Payload | Valid in state | Effect |
|-------|---------|----------------|--------|
| `queue:join` | `{ mode: "text" \| "video", mediaReady?: true }` | IDLE | enqueue; video requires `mediaReady: true` |
| `queue:leave` | `{}` | SEARCHING | dequeue → IDLE |
| `chat:next` | `{}` | MATCHED or SEARCHING | end current match, re-enqueue same mode |
| `chat:stop` | `{}` | any | end match/dequeue → IDLE |
| `chat:message` | `{ clientId: string, text: string(1..1000) }` | MATCHED (text or video) | relay to partner; not stored |
| `chat:typing` | `{ isTyping: boolean }` | MATCHED | relay (throttled) |
| `rtc:offer` | `{ matchId, sdp }` | MATCHED video, initiator only | relay to partner |
| `rtc:answer` | `{ matchId, sdp }` | MATCHED video, receiver only | relay |
| `rtc:ice-candidate` | `{ matchId, candidate }` | MATCHED video | relay |
| `rtc:media-state` | `{ matchId, audio: boolean, video: boolean }` | MATCHED video | relay (shows "stranger muted") |
| `report:submit` | `{ matchId, reason, details?: string(0..300) }` | MATCHED, or within 60 s after the match ended | stored in memory; reported party resolved **server-side** |

The client **never** sends a partner ID. The server resolves the partner from its own match store, so signaling cannot be redirected to arbitrary users.

### 8.3 Server → Client (`/`)

| Event | Payload |
|-------|---------|
| `session:ready` | `{ identityType: "guest" \| "user", country: string \| null }` |
| `queue:searching` | `{ mode }` |
| `match:found` | `{ matchId, mode, role: "initiator" \| "receiver", partner: { country: string \| null } }` |
| `match:ended` | `{ matchId, reason: "partner_next" \| "partner_stop" \| "partner_disconnected" \| "self_next" \| "self_stop" \| "replaced" }` |
| `chat:message` | `{ id, text, at }` (always from the stranger) |
| `chat:typing` | `{ isTyping }` |
| `rtc:offer` / `rtc:answer` / `rtc:ice-candidate` / `rtc:media-state` | relayed payloads |
| `session:replaced` | identity took over from another tab |
| `error` | `{ code, message }` for unsolicited errors |

### 8.4 Admin namespace (`/admin`)

| Direction | Event | Payload |
|-----------|-------|---------|
| S→C | `admin:snapshot` | full live stats (see §10), pushed every 2 s **only while at least one admin is connected** |
| S→C | `admin:report-new` | report DTO |

Pushing a throttled snapshot (instead of one event per user action) keeps admin traffic constant regardless of user churn.

---

## 9. Matchmaking Design

### 9.1 Data structures (in-memory)

- `sessions: Map<socketId, Session>` where `Session = { socketId, identityKey, identityType, country, state, mode?, matchId?, joinedQueueAt?, lastNextAt }`
- `identityIndex: Map<identityKey, socketId>` enforces one active session per identity
- `queues: { text: QueueSet, video: QueueSet }`, where `QueueSet` is an array plus an index map (O(1) add, O(1) remove by swap-pop, O(1) random pick)
- `matches: Map<matchId, Match>` where `Match = { id, mode, a, b, startedAt }`

### 9.2 Pairing algorithm

`tryMatch(socketId)` runs **synchronously** (Node's single thread makes it atomic as long as it does not `await`):

1. Verify the session still exists, `state === SEARCHING`, and it is not already in a match.
2. Pick a random candidate from the same-mode queue, excluding:
   - itself
   - any session with the same `identityKey` (no self-match across tabs)
   - the immediate previous partner, so Next doesn't bounce straight back to the same person when others are waiting (soft rule, skipped if they are the only candidate)
3. If none is found, stay in the queue.
4. If one is found, remove both from the queue, create the `Match`, set both to MATCHED, then emit `match:found` to both (`a` = initiator).

Emits happen after the state is committed. A disconnect arriving between the commit and the emit is handled by the normal `endMatch` path.

### 9.3 Race-condition protections

| Risk | Protection |
|------|-----------|
| Two people matched with the same user | Synchronous commit; a candidate is removed from the queue before control returns to the event loop |
| Double `queue:join` | State guard: only valid in IDLE |
| Rapid Next clicks | `lastNextAt` cooldown (500 ms) + idempotent handling |
| Stale signaling after Next | Every RTC payload carries `matchId`; the server drops it if it ≠ the sender's current match |
| Stale UI events after Next | The client ignores events whose `matchId` ≠ its current match |
| Disconnect mid-match | `disconnect` → `endMatch(reason: partner_disconnected)` → partner notified → session deleted |
| Ghost queue entries | Queue removal on every state exit + periodic sweep (every 30 s) of sessions whose socket is gone |
| Two tabs, same identity | `identityIndex` check on `queue:join` |

### 9.4 Partner after the other side leaves

When a partner clicks Next/Stop or disconnects, the remaining user gets `match:ended` and goes to **IDLE**, seeing "Stranger disconnected — Find new stranger". They are not auto-requeued, which avoids surprise reconnects. This can be changed in `app.config.ts`.

---

## 10. Live Monitoring Design (Admin)

`LiveStatsService.snapshot()` computes the following from the in-memory stores on demand (O(n), n ≈ 100):

```ts
{
  totals: { active, guests, registered, searching, chatting, textChats, videoChats },
  countries: [{ code: "IN", name: "India", count: 35 }],
  connections: [{ matchId, userA: { country }, userB: { country }, mode, startedAt }],
  generatedAt
}
```

- Duration is rendered client-side from `startedAt`, ticking every second without server traffic.
- Country name comes from `Intl.DisplayNames` (no dependency).
- Flags: emoji flags **do not render on Windows** (they show "IN", "US"), so SVG flags are recommended via `country-flag-icons` (small, MIT). See decision D4.
- Admin never sees IPs, usernames of chatting users, or message content.
- User Status (Searching / Connected / Disconnected): "Disconnected" is shown only as a short-lived count of sessions that left in the last 60 s, held in memory and expired automatically. No history.

### Geolocation

1. If behind Cloudflare, trust the `CF-IPCountry` header (only when `TRUST_CF_HEADER=true`).
2. Otherwise do an offline lookup with `geoip-lite` (bundled GeoLite2 country data, no external API call).
3. Only the ISO country code is kept on the session. The IP is never written anywhere.

---

## 11. Reporting Design (Temporary)

- Reasons (shared constant): `nudity_sexual`, `harassment`, `hate_speech`, `spam_scam`, `underage`, `violence`, `other`.
- `ReportStore` is in-memory, capped at 500 entries, TTL 24 h, evicting oldest first.
- Report record: `{ id, createdAt, reason, details?, mode, matchId, reporter: { identityType, country }, reported: { identityType, country, sessionRef }, status: "open" | "reviewed" | "dismissed" }`.
- `sessionRef` is an opaque random ID for the reported session (not an IP or user ID). It lets the admin see repeated reports against the same live session.
- Rate limit: max 5 reports per session per 10 minutes, and one report per match.

**Documented limitations:** reports are lost on restart or deploy; there is no evidence (no message content is stored); and the admin cannot act on a reported user (no block/ban, by design). If you later approve report persistence, `ReportStore` gets a MongoDB implementation without changing the handlers.

---

## 12. WebRTC Design

- **Signaling**: Socket.IO relay only (§8). The server assigns roles (`initiator`/`receiver`), so both sides never send offers at once.
- **Media constraints**: `video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } }, audio: { echoCancellation: true, noiseSuppression: true }`.
- **Permission gate**: `PermissionGate` calls `getUserMedia` before showing "Start". On `NotAllowedError`, `NotFoundError` or `NotReadableError` it shows a specific message and **never** emits `queue:join` for video. The local stream is reused across Next clicks; only the `RTCPeerConnection` is recreated.
- **ICE**: `GET /api/v1/rtc/ice-servers` returns STUN plus TURN (`turn:` UDP/TCP and `turns:` 443) with HMAC credentials valid for 1 h, minted from `TURN_SECRET` (coturn `use-auth-secret`).
- **Failure handling**: on `iceConnectionState === "failed"` do one ICE restart; if that also fails, show "Connection failed" and offer Next. A 15 s connection timeout applies after `match:found`.
- **Cleanup**: on Next/Stop/unmount, close the peer connection, remove listeners, and clear the remote stream. On leaving the page, stop all local tracks so the camera light turns off.
- **Text chat in video mode**: a small side chat is supported by the same `chat:message` events (as on classic Omegle). It can be dropped if you don't want it.
- **TURN testing** (Phase 7/9): force `iceTransportPolicy: "relay"` in a debug flag to prove the TURN path works independently of direct P2P.

Bandwidth estimate for Phase 10: 720p ≈ 1.5–2.5 Mbps per direction. If all 50 calls relayed through TURN, that is ~150–250 Mbps in each direction on the TURN server. Typically only 10–20% of calls need relay.

---

## 13. Security Design

| Area | Approach |
|------|----------|
| Passwords | argon2id (`argon2` package); min 8 chars; max 128 |
| Session cookies | `httpOnly`, `Secure` (prod), `SameSite=Lax`, signed JWT (HS256) with `sub`, `role`, `tokenVersion`; user 7 d, admin 8 h, separate cookie names |
| Cross-site requests | Frontend and API on the same site (`app.example.com` / `api.example.com`) so `SameSite=Lax` works. Origin allow-list check on all state-changing requests (CSRF defence) |
| CORS | Explicit allow-list from env (`CORS_ORIGINS`), `credentials: true`; same list for Socket.IO |
| Headers | `helmet` on the API; CSP + security headers in Next config |
| Rate limiting (REST) | `express-rate-limit`: login 5/15 min per IP+email, register 5/h per IP, guest token 20/h per IP, global 300/15 min. IP used transiently in memory only |
| Rate limiting (socket) | Per-socket token bucket: messages 5/s burst 10, typing 2/s, signaling 50/s, joins/next 2/s. Abusive sockets get disconnected |
| Brute force | `failedLoginCount` + `lockUntil` (15 min after 10 failures) |
| Validation | zod on every REST body and socket payload; unknown keys stripped |
| Output | Messages are plain text rendered by React (auto-escaped); no HTML rendering |
| Admin | `requireAdmin` on every admin route and the `/admin` namespace; no public admin signup; generic "invalid credentials" errors |
| Errors | Central handler, no stack traces in production responses |
| Secrets | `.env` only on the server (`JWT_SECRET`, `ADMIN_JWT_SECRET`, `TURN_SECRET`, `MONGODB_URI`). Frontend only gets `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SOCKET_URL` |
| Logging | `pino` with redaction (cookies, auth headers, passwords, IPs). Operational errors only, no per-user activity logs |
| Connection cleanup | `disconnect` handler + periodic sweep + graceful shutdown that ends all matches and notifies clients |

---

## 14. Configuration & Environment

`apps/server/.env.example`
```
NODE_ENV=development
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/stranger_chat
CORS_ORIGINS=http://localhost:3000
JWT_SECRET=
ADMIN_JWT_SECRET=
GUEST_TOKEN_SECRET=
COOKIE_DOMAIN=
STUN_URLS=stun:stun.l.google.com:19302
TURN_URLS=
TURN_SECRET=
TURN_CREDENTIAL_TTL_SECONDS=3600
TRUST_PROXY=false
TRUST_CF_HEADER=false
```

`apps/web/.env.example`
```
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
NEXT_PUBLIC_SOCKET_URL=http://localhost:4000
```

Both are validated with zod at startup, so a missing secret stops the boot with a clear error.

---

## 15. Dependencies (planned)

Versions are pinned to the latest stable at Phase 2 install time.

| App | Runtime | Dev |
|-----|---------|-----|
| shared | `zod` | `typescript` |
| server | `express`, `socket.io`, `mongoose`, `zod`, `argon2`, `jsonwebtoken`, `cookie-parser`, `cors`, `helmet`, `express-rate-limit`, `pino`, `geoip-lite` | `tsx`, `typescript`, `vitest`, `supertest`, `socket.io-client`, `@types/*`, `eslint` |
| web | `next`, `react`, `react-dom`, `socket.io-client`, `zod`, `country-flag-icons` | `tailwindcss`, `@tailwindcss/postcss`, `typescript`, `eslint`, `@playwright/test` (Phase 9) |

Deferred until needed: `redis`, `@socket.io/redis-adapter` (Phase 10, only if multiple instances).

Not used: UI kits, state-management libraries (React context + hooks are enough), ORMs beyond Mongoose, analytics/ad SDKs.

Local prerequisites: Node 22 (installed: v22.21.1), npm 10 (installed), MongoDB (not detected on PATH; options are a local install, Docker, or an Atlas free tier), and coturn for TURN testing (Docker recommended; needed from Phase 7).

---

## 16. Scaling Path

- Phase 1–9: single Node instance. All four stores (`Presence`, `Queue`, `Match`, `Report`) are accessed only through interfaces.
- When going multi-instance: Redis implementations of the stores, Lua scripts for atomic dequeue-and-pair, `@socket.io/redis-adapter` for cross-instance emits, Redis-backed rate limiter, and sticky sessions at the load balancer. Redis keys have TTLs, so it stays temporary data, not history.
- 100 users / 50 calls is comfortably within a single small VPS for signaling. TURN bandwidth is the real cost driver.

---

## 17. Advertisement Architecture

- `AdSlot` with `position: "header" | "below-stage" | "sidebar" | "footer"`.
- `app.config.ts` contains `ads: { enabled: false, slots: { header: false, ... } }`, so every slot currently renders `null` (no empty boxes, no layout shift).
- Slots are placed only in layout regions outside `VideoStage`, `MessageList` and `ChatControls`; the chat/video components have no knowledge of ads.
- No tracking scripts, no ad dashboard.

---

## 18. Development Roadmap

| Phase | Deliverable | Exit criteria |
|-------|-------------|---------------|
| 1 | This document | Your approval of the open decisions below |
| 2 | Monorepo, Next.js + Tailwind v4 + theme pipeline, Express + Socket.IO skeleton, env validation, dev scripts | `npm run dev` starts both apps; web calls `/health` and opens a socket; lint + typecheck pass |
| 3 | All pages and reusable components with mock data, responsive | Every page renders on mobile/desktop; no hardcoded colours (lint rule) |
| 4 | Register/login/logout, guest token, admin login, guards, create-admin CLI | Integration tests for auth flows pass |
| 5 | Presence + matchmaking + Next/Stop/disconnect | Unit + multi-client socket tests incl. race scenarios pass |
| 6 | Text relay, typing, report submission | Two-browser manual test + socket tests |
| 7 | WebRTC video, permissions, STUN/TURN, controls | Two-device test; relay-only TURN test passes |
| 8 | Admin live dashboard + reports review | Live numbers match test clients |
| 9 | Test suite expansion: security, multi-tab, mobile, Playwright E2E with fake media | Test report in `docs/TESTING.md` |
| 10 | Load test (100 sockets, 50 pairs), resource and TURN measurements | Numbers recorded; Redis decision made |
| 11 | Nginx, HTTPS, pm2, coturn, production env | Production build verified on server |
| 12 | Final review and docs | Checklist complete |

---

## 19. Risks & Notes

1. **Moderation / legal risk.** Random video platforms attract abuse (including risks to minors). Omegle shut down in 2023 largely over this. With no persistent reports and no blocking, moderation capacity is minimal. At minimum: an **18+ confirmation** before chatting, clear Terms, and a visible report button. Have the Terms/Privacy reviewed legally before public launch.
2. Reports are lost on restart (by design for now).
3. Video gating is enforced client-side. The server trusts `mediaReady: true`, because it cannot verify a camera exists. The impact is low: a user without video just shows a black tile.
4. `geoip-lite` accuracy is country-level, and its data must be refreshed periodically.
5. Corporate/mobile networks frequently block UDP, so TURN over TCP/TLS on 443 is required for reliability.
