# REST API

Base URL: `/api/v1`. JSON only. All request bodies are validated with zod (`src/shared/auth.schemas.ts`), and unknown fields are dropped.

## Conventions

Success:
```json
{ "ok": true, "data": { } }
```

Failure:
```json
{ "ok": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "fields": { "email": "…" } } }
```

`fields` is present only when the error applies to specific inputs.

### Cross-site protection

Every `POST`, `PATCH` and `DELETE` must send an `Origin` header that is in `CORS_ORIGINS`. Otherwise the response is `403 ORIGIN_REJECTED`. Browsers send this header automatically.

### Sessions

| Cookie | Set by | Lifetime | Secret |
|--------|--------|----------|--------|
| `sc_session` | register, login, password change | 7 days | `JWT_SECRET` |
| `sc_admin` | admin login | 8 hours | `ADMIN_JWT_SECRET` |

Both are `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production, and use `Domain=COOKIE_DOMAIN` when that is set. Each token carries the user's `tokenVersion`. A password change bumps the version, which invalidates every older token. Admin tokens are also rejected if the account is no longer `admin`. The two cookies cannot be swapped: each has its own secret and audience.

### Error codes

| Code | HTTP | When |
|------|------|------|
| `VALIDATION_ERROR` | 400 | Body failed validation (`fields` explains) |
| `BAD_REQUEST` | 400 | Malformed JSON |
| `INVALID_CREDENTIALS` | 401 / 400 | Wrong email/password (401); wrong current password on account routes (400, with `fields`) |
| `UNAUTHORIZED` | 401 | Missing, expired or revoked session |
| `ORIGIN_REJECTED` | 403 | Missing or disallowed `Origin` on a state-changing request |
| `NOT_FOUND` | 404 | Unknown route |
| `EMAIL_TAKEN` / `USERNAME_TAKEN` | 409 | Uniqueness conflict (case-insensitive) |
| `PAYLOAD_TOO_LARGE` | 413 | Body over 16 KB |
| `RATE_LIMITED` | 429 | Rate limit hit |
| `ACCOUNT_LOCKED` | 429 | 10 failed logins; locked for 15 minutes |
| `SERVICE_UNAVAILABLE` | 503 | MongoDB not connected (`Retry-After: 5`) |
| `INTERNAL_ERROR` | 500 | Unexpected error (details only in server logs) |

### Rate limits (per client IP, in memory)

| Scope | Limit |
|-------|-------|
| All `/api/v1` routes | 300 / 15 min |
| `POST /auth/login`, `POST /admin/auth/login` | 5 / 15 min per IP + email |
| `POST /auth/register` | 5 / hour |
| `POST /auth/guest` | 20 / hour |
| `PATCH/DELETE /users/me*` | 20 / 15 min |

Responses include standard `RateLimit` and `RateLimit-Policy` headers.

## Endpoints

### Health

| Method | Path | Auth | Response `data` |
|--------|------|------|-----------------|
| GET | `/health` | none | `{ status, uptimeSeconds, database, serverTime }` |

### Auth

| Method | Path | Auth | Body | Response `data` |
|--------|------|------|------|-----------------|
| POST | `/auth/guest` | none | — | `201 { guestToken, expiresAt }` (signed, 12 h, **nothing stored**) |
| POST | `/auth/register` | none | `{ username, email, password, confirmPassword, acceptTerms: true }` | `201 { user }` + `sc_session` |
| POST | `/auth/login` | none | `{ email, password }` | `{ user }` + `sc_session` |
| POST | `/auth/logout` | none (idempotent) | — | `{ loggedOut: true }`, clears `sc_session` |
| GET | `/auth/session` | optional | — | `{ user \| null }`. Always 200, used by the web app on load |
| GET | `/auth/me` | user | — | `{ user }` or 401 |

### Account (`sc_session` required)

| Method | Path | Body | Response `data` |
|--------|------|------|-----------------|
| PATCH | `/users/me` | `{ username }` | `{ user }` |
| PATCH | `/users/me/password` | `{ currentPassword, newPassword, confirmPassword }` | `{ user }`, new `sc_session`; all other sessions are signed out |
| DELETE | `/users/me` | `{ password }` | `{ deleted: true }`, hard-deletes the account and clears both cookies |

### Admin auth

| Method | Path | Auth | Body | Response `data` |
|--------|------|------|------|-----------------|
| POST | `/admin/auth/login` | none | `{ email, password }` | `{ user }` + `sc_admin`. Non-admins get the same `INVALID_CREDENTIALS` |
| POST | `/admin/auth/logout` | none (idempotent) | — | `{ loggedOut: true }` |
| GET | `/admin/auth/me` | admin | — | `{ user }` or 401 |

`user` is a `UserDto`: `{ id, username, email, role, createdAt }`. Password hashes, token versions and lockout counters are never returned.

### Admin live data and reports (`sc_admin` required)

| Method | Path | Body / query | Response `data` |
|--------|------|--------------|-----------------|
| GET | `/admin/live/snapshot` | — | `LiveSnapshot`: `{ totals, countries, connections, generatedAt }` (also pushed every 2 s on the `/admin` socket) |
| GET | `/admin/reports` | `?status=open\|reviewed\|dismissed` (optional) | `{ reports: ReportRecord[], counts: { open, reviewed, dismissed } }`, newest first |
| PATCH | `/admin/reports/:id` | `{ status: 'open' \| 'reviewed' \| 'dismissed' }` | `{ report }`. 404 if unknown or expired |

`totals` contains `active` (unique people: several tabs count once), `guests`, `registered`, `searching`, `chatting`, `textChats`, `videoChats`, `relayedVideoChats` (live video calls currently using a TURN relay) and `recentlyDisconnected` (sockets that left in the last 60 s). Each connection also has `relayed`. `countries` is sorted by count, with unknown (`code: null`) last. `connections` lists up to 200 live matches, oldest first, with each side's country only.

There is no block, ban or user-lookup endpoint, by design. ICE servers are delivered over the socket (`rtc:config`, see [SOCKET_EVENTS.md](SOCKET_EVENTS.md)) rather than `GET /rtc/ice-servers`.
