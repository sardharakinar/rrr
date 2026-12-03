# Stranger Chat

Random stranger text and video chat platform: a Next.js frontend and an Express + Socket.IO backend as two independent projects.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design, [docs/API.md](docs/API.md) for the REST contract, [docs/SOCKET_EVENTS.md](docs/SOCKET_EVENTS.md) for the real-time contract, [docs/TESTING.md](docs/TESTING.md) for the test suites, [docs/SECURITY.md](docs/SECURITY.md) for the security review and [docs/PERFORMANCE.md](docs/PERFORMANCE.md) for load-test results, TURN sizing and the Redis evaluation, [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for production deployment (configs in `infra/`), [docs/DEPLOYMENT_CHECKLIST.md](docs/DEPLOYMENT_CHECKLIST.md) for everything required and checked before going live, [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) for the requirement-by-requirement verification matrix, and [docs/SEO.md](docs/SEO.md) for SEO configuration, target keywords and search monitoring.

## Current status

| Phase | Status |
|-------|--------|
| 1. Planning & architecture | Done |
| 2. Project setup | Done |
| 3. UI development (mock data) | Done |
| 4. Authentication | Done |
| 5. Random matchmaking | Done |
| 6. Text chat | Done |
| 7. Video chat | Done |
| 8. Admin live monitoring | Done |
| 9. Security & testing | Done |
| 10. Performance & scaling | Done |
| 11. Deployment | Done (kit + local production rehearsal; real servers pending your hosting choice) |
| 12. Final quality review | Done |

## Requirements

- Node.js 22+
- npm 10+
- MongoDB: **not required for development.** With `MONGODB_URI=memory` the server starts a dev-only MongoDB from `node_modules` (`mongodb-memory-server`). Use a real MongoDB 7+ or Atlas in production.

## Layout

```
apps/web      Next.js 16 (App Router), TypeScript, Tailwind CSS v4
apps/server   Express 5, Socket.IO 4, Mongoose 9, TypeScript
infra/        nginx, coturn, pm2 and production env templates, deploy script
docs/         Architecture and phase documentation
```

The two projects are fully independent: each has its own `package.json`, `package-lock.json`, `node_modules` and `tsconfig.json`. There is no root `node_modules` and no shared package. The root `package.json` has no dependencies, only convenience scripts.

### API contract copies

Each app keeps its own copy of the REST/socket contract types:

- `apps/server/src/shared/` (imports use `.js` extensions, Node ESM)
- `apps/web/src/shared/` (imported as `@/shared`)

The files are the same apart from import extensions. **Any change to an API response, error code or socket event must be made in both folders.**

All shared files are now mirrored in both copies: `error-codes.ts`, `api.types.ts`, `chat.types.ts`, `socket.types.ts`, `socket.schemas.ts`, `admin.types.ts`, `user.types.ts`, `auth.schemas.ts`.

## First-time setup

```bash
cd apps/server && npm install && cp .env.example .env
cd ../web && npm install && cp .env.example .env.local
```

Or, from the root: `npm run install:all` (then copy the two env files).

Then fill in the three secrets in `apps/server/.env`. Each must be at least 32 characters and all three must differ. Generate each one with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

The first `npm install` in `apps/server` downloads the MongoDB binary used in memory mode (≈ 100 MB, into `node_modules/.cache`).

## Running (two terminals)

```bash
cd apps/server && npm run dev    # API + Socket.IO on http://localhost:4000
cd apps/web && npm run dev       # web on http://localhost:3000
```

## Scripts

Per project:

| Project | Command | What it does |
|---------|---------|--------------|
| server | `npm run dev` | API with auto-reload (tsx watch) |
| server | `npm run build` / `npm start` | Compile to `dist/` / run compiled build |
| server | `npm test` | Vitest + Supertest + socket.io-client |
| server | `npm run verify:deploy -- --web https://example.com --api https://api.example.com` | Check a deployment: headers, CORS, cookies, WebSocket, STUN and a real TURN allocation |
| server | `npm run load -- --users 100 --duration 120` | Build, then load-test a production-mode server with simulated users (see docs/PERFORMANCE.md) |
| server | `npm run typecheck` | TypeScript check |
| server | `npm run admin:create -- --email a@b.com --username admin [--reset-password]` | Create or promote an admin in a real MongoDB (password from `ADMIN_PASSWORD` env or prompt) |
| web | `npm run dev` | Next.js dev server |
| web | `npm run build` / `npm start` | Production build / serve |
| web | `npm run lint` | ESLint incl. no-hardcoded-colour rule |
| web | `npm run typecheck` | Route types + TypeScript check |
| web | `npm run e2e` | Playwright end-to-end suite on an isolated stack (ports 3100/4100, fresh DB, production build) |
| web | `npm run e2e:report` | Open the last E2E HTML report |

Root convenience scripts: `install:all`, `build`, `typecheck`, `lint`, `test`, `e2e`.

## Trying matchmaking

Open http://localhost:3000/chat/text in two different browsers (or one normal and one private window). Press **Start** in both and they are matched, then chat. **Next**, **Stop** and closing a tab are reported to the other side. Messages are never stored. Two tabs of the same logged-in account cannot chat at the same time; the second tab offers "Use this tab instead".

## Verifying the setup

1. Start the server and the web app (see above)
2. Open http://localhost:3000/status
3. Expect **REST API: Connected** and **Socket.IO: Connected**. **Database** shows *Degraded* until MongoDB is running at `MONGODB_URI`.

## Pages

Public pages (indexed, in the sitemap; see [docs/SEO.md](docs/SEO.md)):

| Route | Page |
|-------|------|
| `/` | Homepage: what random video chat is, how it works, text vs video, requirements, safety, FAQ |
| `/random-video-chat`, `/random-text-chat`, `/talk-to-strangers` | Landing pages for each way to chat |
| `/how-it-works`, `/safety`, `/faq` | Guides: matching, camera permissions, safety tips, questions |
| `/about`, `/contact` | About the service; how to report or get in touch |
| `/privacy-policy`, `/terms` | Draft legal pages, need legal review before launch (`/privacy` redirects to `/privacy-policy`) |

App and private pages (`noindex`):

| Route | Page |
|-------|------|
| `/chat/text` | Random text chat: matchmaking, messages, typing indicator, reporting |
| `/chat/video` | Random video chat: camera/mic, WebRTC (STUN/TURN), mute and camera toggles, side chat |
| `/login`, `/register` | Auth forms with real client-side validation, mock submit |
| `/profile` | Account details, change username/password, delete account (mock) |
| `/status` | API / database / Socket.IO health |
| `/admin/login` | Admin sign-in (mock) |
| `/admin`, `/admin/connections`, `/admin/reports` | Live overview, live connections, report review: real data pushed every 2 s; new reports appear instantly |

There is no mock data left in the app. Chat sessions (`useChatSession`), camera (`useMediaDevices`), calls (`useVideoCall`) and admin live data (`AdminLiveProvider`) are all real.

Flag SVGs are copied from `country-flag-icons` into `public/flags/` by `npm run flags:copy`, which runs automatically before `dev` and `build`. `public/flags/` is git-ignored.

Ad slots (`AdSlot`) are placed in the header, footer, below the chat/video stage and in the video sidebar. All are disabled in `src/config/app.config.ts` (`ads.enabled = false`), so they render nothing.

## Theme

All colours live in `apps/web/src/config/theme.config.ts`.

- `src/lib/theme/build-css-variables.ts` turns the active theme into `--sc-*` CSS variables, injected by the root layout.
- `src/app/globals.css` maps those variables to Tailwind tokens (`bg-primary`, `text-muted`, `border-border`, …). Tailwind's default colour palette is disabled, so only semantic colours exist.
- To add a colour: add the key to `ThemeColors` and every theme in `theme.config.ts`, then add one mapping line in `globals.css`.
- ESLint blocks hex/rgb/hsl literals and arbitrary colour classes anywhere in `src/` except `theme.config.ts`.

## Environment variables

Server (`apps/server/.env`, validated at boot — the process exits with a clear message if invalid):

| Variable | Example | Purpose |
|----------|---------|---------|
| `NODE_ENV` | `development` | `development` \| `test` \| `production` |
| `PORT` | `4000` | HTTP + Socket.IO port |
| `HOST` | `0.0.0.0` (dev) / `127.0.0.1` (production) | listen address; production binds to localhost so only nginx can reach it |
| `LOG_LEVEL` | `info` | pino log level |
| `MONGODB_URI` | `memory` or `mongodb+srv://…` | `memory` = dev-only embedded MongoDB (refused in production) |
| `MONGODB_MEMORY_DB_PATH` | `.data/mongodb` | where memory mode keeps data between restarts (git-ignored) |
| `CORS_ORIGINS` | `http://localhost:3000` | comma-separated allow-list (REST + Socket.IO + Origin check) |
| `TRUST_PROXY` | `false` | set `true` behind **one** reverse proxy (nginx). Then the nearest `X-Forwarded-For` hop is used for rate limits and country detection. Leave `false` if the API is exposed directly, or clients could fake their IP |
| `TRUST_CF_HEADER` | `false` | set `true` only if all traffic comes through Cloudflare; then `CF-IPCountry` is used for country detection |
| `JWT_SECRET` | 64 random chars | signs user session cookies |
| `ADMIN_JWT_SECRET` | 64 random chars | signs admin session cookies |
| `GUEST_TOKEN_SECRET` | 64 random chars | signs guest tokens |
| `COOKIE_DOMAIN` | empty / `.example.com` | set in production when web and API are on sibling subdomains |
| `DEV_ADMIN_EMAIL` / `DEV_ADMIN_USERNAME` / `DEV_ADMIN_PASSWORD` | — | development only: admin account created or updated on startup (refused in production) |
| `STUN_URLS` | `stun:stun.l.google.com:19302` | comma-separated STUN servers. Development default is Google's public STUN; in production use your own coturn (`stun:turn.example.com:3478`) so user IPs are not sent to a third party |
| `TURN_URLS` | `turn:turn.example.com:3478?transport=udp,turns:turn.example.com:443?transport=tcp` | comma-separated TURN servers. Include TCP/TLS on 443 for strict networks |
| `TURN_SECRET` | 48+ random chars | **recommended**: coturn `static-auth-secret`; the server mints time-limited credentials per call. Never sent to browsers |
| `TURN_USERNAME` / `TURN_CREDENTIAL` | — | alternative fixed credentials (testing only; anyone who opens the page can read them) |
| `TURN_CREDENTIAL_TTL_SECONDS` | `3600` | lifetime of minted TURN credentials |
| `SOCKET_MAX_CONNECTIONS_PER_IP` | `30` | concurrent chat sockets per IP (raise if many users share one NAT) |
| `SOCKET_CONNECTIONS_PER_MINUTE_PER_IP` | `120` | new chat-socket connections per IP per minute |
| `RATE_LIMIT_MULTIPLIER` | `1` | **tests only**: multiplies every rate limit; must be 1 in production (enforced) |

Web (`apps/web/.env.local`, public values only — never put secrets here):

| Variable | Example |
|----------|---------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000/api/v1` |
| `NEXT_PUBLIC_SOCKET_URL` | `http://localhost:4000` |
| `NEXT_PUBLIC_WEBRTC_RELAY_ONLY` | `false`. `true` sends every video call through TURN, so strangers never see each other's IP (needs TURN capacity) |
| `NEXT_PUBLIC_SITE_URL` | `https://example.com`: the public website address used for canonical URLs, the sitemap and social tags. **Required for production builds** (the build fails without it); defaults to `http://localhost:3000` in development |
| `NEXT_PUBLIC_CONTACT_EMAIL` | optional; shown on `/contact` when set |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | optional; Google Search Console HTML-tag verification code |

### Video calls and TURN

Video works locally without TURN: the browsers connect directly. On real networks roughly 10–20 % of calls need a TURN relay, because of symmetric NAT or firewalls. Production coturn settings that match `TURN_SECRET` mode:

```
listening-port=3478
tls-listening-port=443
use-auth-secret
static-auth-secret=<same value as TURN_SECRET>
realm=turn.example.com
fingerprint
no-cli
no-multicast-peers
denied-peer-ip=10.0.0.0-10.255.255.255
denied-peer-ip=172.16.0.0-172.31.255.255
denied-peer-ip=192.168.0.0-192.168.255.255
```

To test the relay path in development, add `?forceRelay=1` to `/chat/video` in both browsers. The call then connects only through TURN, or shows "Couldn't connect video" if TURN is unreachable. The parameter is ignored in production builds.

### Admin accounts

- **Development (memory mode):** set the three `DEV_ADMIN_*` variables and restart the server. The log shows `Development admin …: created`.
- **Real MongoDB:** `ADMIN_PASSWORD='…' npm run admin:create -- --email you@example.com --username site_admin` in `apps/server`.

There is no public admin sign-up.

### Resetting the development database

Stop the server and delete `apps/server/.data/`.
