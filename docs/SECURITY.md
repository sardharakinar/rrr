# Security Review (Phase 9)

Scope: everything built in Phases 2–8. Each area lists the controls in place, what was **fixed in this review**, and the **residual risks** that remain by design or need a decision.

## Controls in place

| Area | Controls |
|------|----------|
| Passwords | argon2id (19 MiB, t=2, p=1); 8–128 characters; dummy verify for unknown emails (no timing leak); lockout after 10 failures for 15 min |
| Sessions | HS256 JWT pinned, issuer and audience checked; separate secrets and cookies for users (7 d) and admins (8 h); `HttpOnly`, `SameSite=Lax`, `Secure` in production; `tokenVersion` revocation on password change and demotion |
| CSRF | `SameSite=Lax` plus a mandatory allowed `Origin` on every POST/PATCH/DELETE |
| CORS | Explicit allow-list for REST and Socket.IO |
| Sockets | Handshake Origin check (prevents cross-site WebSocket hijacking); cookie or guest-token identity; zod-validated payloads; ack required; per-socket token buckets; disconnect after 20 violations; **per-IP connection caps (new)** |
| Input | zod on every REST body and socket payload; message normalisation strips control and bidi characters; React escaping (XSS tested end to end) |
| Rate limits | Login (per IP + email), register, guest tokens, account changes, global API, socket actions, socket connections |
| Admin | No public sign-up; CLI or dev seed only; role re-checked from DB on every request; admin socket sessions re-validated every 30 s |
| Privacy | MongoDB holds only accounts; chats, calls, reports and presence live in memory only; IP used once for the country and discarded; no IPs, IDs or message text in admin data (tested) |
| Secrets | Server-only env, validated at boot (min length, all different); the TURN secret never leaves the server (time-limited HMAC credentials) |
| Production guards | The server refuses to start in production with a memory DB, dev admin, rate-limit multiplier, reused secrets or TURN without credentials (tested) |
| Dependencies | `npm audit`: 0 vulnerabilities in both apps. Two vulnerable transitive packages pinned via `overrides` (`ws`, `ip-address`); `node-turn` was kept out of the project because its js-yaml has no fix |

## Fixed in this review

| # | Finding | Severity | Fix |
|---|---------|----------|-----|
| 1 | The web app sent **no security headers**: no CSP, framing allowed, `X-Powered-By: Next.js` | Medium | CSP (`default-src 'self'`, `connect-src` limited to the configured API and WS origins, `object-src 'none'`, `frame-ancestors 'none'`, `upgrade-insecure-requests` on HTTPS), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` (camera and microphone only for this site), COOP, HSTS on HTTPS, `poweredByHeader: false`. Verified by E2E, including a no-violations check and a framing test |
| 2 | **Unlimited Socket.IO connections per IP**: one machine could open thousands of sockets and exhaust memory | Medium | `ConnectionLimiter`: max concurrent sockets (`SOCKET_MAX_CONNECTIONS_PER_IP`, default 30) and connection attempts per minute (default 120) per IP. Keyed by a salted SHA-256 hash, so even this in-memory counter never holds raw IPs |
| 3 | **P2P video exposes each user's IP to the stranger** (inherent to WebRTC), not disclosed | Medium (privacy) | Disclosed in the Privacy Policy. New `NEXT_PUBLIC_WEBRTC_RELAY_ONLY=true` routes all calls through TURN, hiding IPs from strangers, at the cost of TURN bandwidth for every call. **Decision needed: see R2** |
| 4 | Load and E2E testing impossible without weakening production limits | Low | `RATE_LIMIT_MULTIPLIER` (refused unless it is 1 in production) |
| 5 | The two shared-contract copies could silently drift | Low | Unit test fails on any difference |

## Production hardening (Phase 11)

- API and web listen on `127.0.0.1` only (`HOST`); verified unreachable from the network in the rehearsal, so `X-Forwarded-For` cannot be spoofed by bypassing nginx.
- nginx overwrites `X-Forwarded-For`, and access logging is off. coturn logging is off. Together with the app's own logging (2 lines during a full rehearsal: start and DB connected), **no IP addresses are written to any log**.
- coturn: time-limited HMAC credentials, `denied-peer-ip` for private and internal ranges (SSRF), quotas, bandwidth cap, TLS 1.2+ only.

## Final review (Phase 12)

- Re-ran every server and E2E security test; dependency audits of both projects report 0 vulnerabilities.
- Re-scanned for `dangerouslySetInnerHTML` with user data, `any`, debugging output and secrets in tracked files: none found.
- `/status` no longer opens an unauthenticated socket attempt; it uses a guest token like the chat pages.

## Search engines and privacy

- Private and app routes (`/admin/*`, `/profile`, `/chat/*`, `/login`, `/register`, `/status`) send `noindex` as both a meta tag and an `X-Robots-Tag` header. The API host sends `X-Robots-Tag: noindex, nofollow` on every response. robots.txt is not relied on alone.
- Chats never have their own URL, so there is nothing per-session to index. Metadata, URLs and structured data contain no user, session or admin information (static content only). The E2E suite checks the JSON-LD for forbidden keys.
- `NEXT_PUBLIC_SITE_URL` is required for production builds, and `verify:deploy` fails if canonical URLs or the sitemap point to `localhost` or another host.
- No analytics are installed; adding any requires a privacy policy update and consent ([SEO.md](SEO.md)).

## Residual risks and recommendations

| # | Risk | Recommendation |
|---|------|----------------|
| R1 | **Moderation capacity is minimal** by your requirements: reports are in memory (lost on restart), there is no block or ban, and 18+ is self-declared. Abuse and minors are the main real-world risk for this kind of platform | Before public launch: decide on persistent reports and some enforcement (even temporary session bans), and have the Terms and Privacy Policy reviewed by a lawyer |
| R2 | P2P video reveals IPs to strangers (#3) | Decide whether to enable relay-only mode. It costs roughly 1.5–2.5 Mbps per user per call on the TURN server |
| R3 | CSP allows `'unsafe-inline'` scripts: Next.js injects inline scripts, and nonces would require dynamic rendering of every page | XSS protection relies on React escaping (no `dangerouslySetInnerHTML` with user data anywhere; the only use is the static theme CSS). Revisit nonces if pages become dynamic |
| R4 | Admin accounts have no 2FA | Add TOTP for admins before launch |
| R5 | Email addresses are not verified (no email is ever sent) | Acceptable while the app sends no email; add verification if password reset by email is added |
| R6 | Rate limits and connection caps are per server instance (in memory) | Move to Redis with multiple instances (Phase 10) |
| R7 | Dev default STUN is Google's public server (sees user IPs) | Use your own coturn for STUN in production |
| R8 | `TURN_SECRET` mode not yet verified against a real coturn | `npm run verify:deploy` now performs a real authenticated TURN allocation with server-minted credentials. It was validated against a TURN server with long-term credentials and correctly rejects wrong ones. Run it against your coturn at deployment (launch checklist) |
| R9 | Video gating is enforced client-side (`mediaReady` is trusted) | Low impact: a user without a camera only shows a black tile |
