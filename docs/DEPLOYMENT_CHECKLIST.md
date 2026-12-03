# Deployment Requirements and Checks

This document lists **everything you need** before going live, and **everything that is checked** during and after deployment. For the step-by-step commands, see [DEPLOYMENT.md](DEPLOYMENT.md).

Replace `example.com` with your real domain everywhere.

---

## 1. What you need before you start

### Accounts and services to buy or create

| # | Item | What it is for | Minimum |
|---|------|----------------|---------|
| 1 | **Domain name** (e.g. `example.com`) | The website address | 1 domain |
| 2 | **App server (VPS)** | Runs the website, the API and nginx | Ubuntu 24.04, 2 vCPU, 2 GB RAM |
| 3 | **TURN server (VPS)** | Relays video when two people cannot connect directly (about 10–20 % of calls) | Ubuntu 24.04, 2 vCPU, 1 Gbps port, plenty of monthly bandwidth |
| 4 | **MongoDB database** | Stores accounts and logins only | MongoDB Atlas free or shared tier is enough |
| 5 | **Email address for the site** | Shown on the Contact page | Any mailbox you check |
| 6 | **Google account** | Google Search Console (SEO) | Free |
| 7 | **Uptime monitor** | Alerts you if the site goes down | Any service that can check a URL |

TURN bandwidth (from [PERFORMANCE.md](PERFORMANCE.md), for 100 people online):

| Mode | Bandwidth | Data per month |
|------|-----------|----------------|
| Normal (10–20 % of calls relayed) | 16–31 Mbps | about 1.7–3.4 TB |
| Pessimistic | about 62 Mbps | about 6.7 TB |
| Relay-only privacy mode | about 310 Mbps | about 33 TB |

### Three web addresses (DNS records)

| Address | Points to | Used for |
|---------|-----------|----------|
| `example.com` | App server IP | The website |
| `api.example.com` | App server IP | API and live chat connections |
| `turn.example.com` | TURN server IP | Video relay (if you use Cloudflare, this one must be **DNS only**, not proxied) |

### Skills and access

- SSH access to both servers, and basic Linux knowledge.
- Access to your domain's DNS settings.
- A Git repository with the project code. **The project has no commits yet**: commit and push it first.

---

## 2. Required settings

Settings live in two files on the app server. **Never commit these files to Git.**

### API settings: `apps/server/.env`

Template: `infra/env/server.env.production`.

| Setting | Required | What to put | Checked automatically |
|---------|----------|-------------|-----------------------|
| `NODE_ENV` | Yes | `production` | Turns on all production safety rules |
| `PORT` | Yes | `4000` | |
| `HOST` | Yes | `127.0.0.1` (only nginx can reach the API) | |
| `MONGODB_URI` | Yes | Your Atlas connection string | Server refuses to start if empty or `memory` |
| `CORS_ORIGINS` | Yes | `https://example.com` | Server refuses to start if empty |
| `JWT_SECRET` | Yes | Random, at least 32 characters | Refused if shorter than 32 characters |
| `ADMIN_JWT_SECRET` | Yes | A different random value | Refused if it equals another secret |
| `GUEST_TOKEN_SECRET` | Yes | A different random value | Refused if it equals another secret |
| `TURN_SECRET` | Yes (for video) | A different random value; **the same value goes into coturn** | Refused if shorter than 32 characters, or if `TURN_URLS` is set without it |
| `COOKIE_DOMAIN` | Yes | `.example.com` | |
| `TRUST_PROXY` | Yes | `true` (behind nginx) | |
| `TRUST_CF_HEADER` | Only with Cloudflare | `true` if Cloudflare proxies the site, otherwise `false` | |
| `STUN_URLS` | Yes | `stun:turn.example.com:3478` | |
| `TURN_URLS` | Yes | Already filled in the template for `turn.example.com` | |
| `TURN_CREDENTIAL_TTL_SECONDS` | No | `3600` | Must be 300–86,400 |
| `SOCKET_MAX_CONNECTIONS_PER_IP` | No | `30` | |
| `SOCKET_CONNECTIONS_PER_MINUTE_PER_IP` | No | `120` | |
| `RATE_LIMIT_MULTIPLIER` | No | `1` | Refused in production if not 1 |
| `DEV_ADMIN_*` | **Must not be set** | Remove them | Refused in production |

To generate the four secrets:

```bash
node -e "for (let i = 0; i < 4; i++) console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### Website settings: `apps/web/.env.production.local`

Template: `infra/env/web.env.production`. These values are **built into the website**, so **rebuild the website after changing any of them**.

| Setting | Required | What to put | Checked automatically |
|---------|----------|-------------|-----------------------|
| `NEXT_PUBLIC_API_URL` | Yes | `https://api.example.com/api/v1` | Build fails if missing or not a URL |
| `NEXT_PUBLIC_SOCKET_URL` | Yes | `https://api.example.com` | Build fails if missing or not a URL |
| `NEXT_PUBLIC_SITE_URL` | Yes | `https://example.com` (never `localhost`) | Build fails if missing; `verify:deploy` fails if it is `localhost` |
| `NEXT_PUBLIC_WEBRTC_RELAY_ONLY` | No | `false` (set `true` only if you choose relay-only mode) | |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Recommended | Your support email | Contact page hides the email section when empty |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | Optional | Code from Google Search Console | |

### TURN server settings: `/etc/turnserver.conf`

Template: `infra/coturn/turnserver.conf`.

| Setting | What to put |
|---------|-------------|
| `static-auth-secret` | **Exactly the same value as `TURN_SECRET`** |
| `realm` and `server-name` | `turn.example.com` |
| `external-ip` | Only if the server is behind NAT (AWS, GCP): `public IP/private IP` |

### Firewall ports

| Server | Open ports |
|--------|------------|
| App server | 22 (SSH), 80, 443 |
| TURN server | 22 (SSH), 80, 443/tcp, 3478 (UDP and TCP), UDP 49152–50151 |

---

## 3. Checks that run automatically

### When the API starts

The API **refuses to start** in production if:

- `MONGODB_URI` is empty or set to `memory`;
- any secret is shorter than 32 characters;
- two of the three login secrets are the same;
- `TURN_URLS` is set but there is no `TURN_SECRET` (or `TURN_USERNAME` + `TURN_CREDENTIAL`);
- `RATE_LIMIT_MULTIPLIER` is not 1;
- any `DEV_ADMIN_*` setting is present.

### When the website is built

The build **fails** if `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SOCKET_URL` or `NEXT_PUBLIC_SITE_URL` is missing or not a valid URL.

### When `infra/scripts/deploy.sh` runs

1. Checks that both settings files exist (`apps/server/.env` and `apps/web/.env.production.local`), and stops if not.
2. Pulls the latest code, installs packages, and builds the API and the website. It stops on any build error.
3. Restarts both apps with pm2 (exactly one API process).
4. Waits up to 60 seconds for `/api/v1/health` to report the database as `connected`. It fails if that does not happen.

---

## 4. The deployment check: `npm run verify:deploy`

Run this from your own computer after every deployment:

```bash
cd apps/server
npm run verify:deploy -- --web https://example.com --api https://api.example.com
```

Each line shows **PASS**, **WARN** or **FAIL**. **Go live only with 0 FAIL.** The command exits with an error code if anything fails, so it can also run as a scheduled health check.

| # | Check | What it confirms | If it fails |
|---|-------|------------------|-------------|
| 1 | Web serves the landing page | The homepage returns HTTP 200 | Check `pm2 status`, nginx config and DNS |
| 2 | Web security headers | The security policy allows your API, blocks framing, sends HSTS, hides `X-Powered-By`, and is not a development build | Rebuild the website with the correct API URL; make sure you ran `npm run build`, not `dev` |
| 3 | SEO: canonical URL, robots.txt and sitemap | Search engine addresses use your real domain, not `localhost`; robots.txt blocks `/admin` and points to the sitemap; the sitemap lists only your domain | Set `NEXT_PUBLIC_SITE_URL=https://example.com` and rebuild the website |
| 4 | SEO: private pages and the API are not indexable | `/admin/login` and the API send `noindex` | Make sure the latest code is deployed |
| 5 | API health and database | The API is up and MongoDB is connected | Check `MONGODB_URI`, and allow the app server's IP in Atlas Network Access |
| 6 | API rejects foreign origins | Other websites cannot send requests to your API | Check `CORS_ORIGINS` |
| 7 | API CORS allows the web origin | Your website can talk to the API | `CORS_ORIGINS` must be exactly `https://example.com` |
| 8 | Session cookie flags | Login cookies are `Secure`, `HttpOnly` and `SameSite=Lax` | Set `NODE_ENV=production`; serve over HTTPS |
| 9 | Guest token issued | Visitors can chat without an account | Check the API logs: `pm2 logs stranger-chat-api` |
| 10 | WebSocket connection and ICE configuration | Live chat connects through nginx, and video settings are sent | Check the nginx `/socket.io/` block and `NEXT_PUBLIC_SOCKET_URL` |
| 11 | WebSocket rejects foreign origins | Other websites cannot open chat connections | Check `CORS_ORIGINS` |
| 12 | STUN binding | Your STUN server answers | Check the TURN server firewall (port 3478) and that coturn is running |
| 13 | TURN allocation | A real video relay works with the API's credentials. This proves `TURN_SECRET` matches coturn | "401" means `TURN_SECRET` and coturn's `static-auth-secret` differ |

**Warnings** (not failures, but fix them before launch):

| Warning | Meaning |
|---------|---------|
| HTTPS | The website address is not `https://` |
| STUN / TURN not configured | Some users will not be able to video chat |
| TURN over TLS | No `turns:` address; users on strict networks may not connect |

---

## 5. Checks you must do by hand

| # | Check | How | Pass when |
|---|-------|-----|-----------|
| 1 | Real video call | Phone on **mobile data** plus a laptop on Wi-Fi | Both see and hear each other |
| 2 | Video quality | Open `chrome://webrtc-internals` during a call | Video is about 1.5 Mbps or less |
| 3 | Browsers | Test Chrome, Safari on iPhone, and Firefox | Text and video work in each |
| 4 | Text chat | Two browsers: match, messages, Next, Stop, Report | Everything works |
| 5 | Admin dashboard | Sign in at `/admin/login` | Live users, calls and reports appear; "via TURN" shows for relayed calls |
| 6 | Accounts | Register, log in, change password, delete account | Everything works |
| 7 | Status page | Open `/status` | REST API, Database and Socket.IO all show **Connected** |
| 8 | No IPs in logs | `pm2 logs` on the app server; check that nginx and coturn logging is off | No visitor IP addresses appear |
| 9 | Certificates renew | `sudo certbot renew --dry-run` on both servers | No errors |
| 10 | Restart survival | Reboot the app server | Both apps come back on their own (`pm2 startup` was run) |

---

## 6. Decisions you must make before public launch

These cannot be done in code until you decide. Details are in [SECURITY.md](SECURITY.md).

| # | Decision | Why it matters |
|---|----------|----------------|
| 1 | **Moderation:** keep reports permanently? Add temporary bans? | Reports are now lost when the server restarts, and nobody can be banned. Abuse and underage users are the biggest real-world risk for this kind of site |
| 2 | **Relay-only video** | Right now, people in a video call may see each other's IP address. Relay-only mode hides it, but needs about 10× more TURN bandwidth |
| 3 | **Two-step login (2FA) for admins** | Protects the admin dashboard if a password leaks |
| 4 | **Legal review** | A lawyer must review the Privacy Policy and Terms. Then remove the "Draft template" notice in `apps/web/src/components/layout/LegalPage.tsx` |
| 5 | **Analytics** | Not installed. Adding Google Analytics needs a privacy policy update and a cookie consent banner ([SEO.md](SEO.md)) |
| 6 | **Hosting provider** | Choose the provider for the two servers and the database |

---

## 7. Launch checklist (in order)

**Preparation**

- [ ] Code committed and pushed to your Git repository
- [ ] Domain bought; three DNS records created
- [ ] App server and TURN server created; firewalls set
- [ ] MongoDB Atlas cluster created; app server IP allowed

**Configuration**

- [ ] `apps/server/.env` filled: production values, four different secrets, `HOST=127.0.0.1`, `TRUST_PROXY=true`, no `DEV_ADMIN_*`
- [ ] `apps/web/.env.production.local` filled: HTTPS API URLs, `NEXT_PUBLIC_SITE_URL`, contact email
- [ ] coturn `static-auth-secret` equals `TURN_SECRET`
- [ ] `STUN_URLS` points at your own TURN server, not Google's

**Deployment**

- [ ] TLS certificates issued for `example.com`, `api.example.com` and `turn.example.com`
- [ ] nginx full config installed (`infra/nginx/stranger-chat.conf`)
- [ ] `./infra/scripts/deploy.sh` finished with "API healthy"
- [ ] `pm2 startup` and log rotation set
- [ ] Admin account created with `npm run admin:create`

**Verification**

- [ ] `npm run verify:deploy`: **0 FAIL**, including the TURN allocation
- [ ] All manual checks in section 5 done

**Before announcing**

- [ ] Decisions in section 6 made
- [ ] Legal pages reviewed; "Draft template" notice removed
- [ ] Uptime monitor on `https://api.example.com/api/v1/health` (alert if `database` is not `connected`)
- [ ] MongoDB backups switched on

**After launch (SEO)**

- [ ] Google Search Console: site verified and `https://example.com/sitemap.xml` submitted
- [ ] Rich Results Test run on `/` and `/faq`: no errors
- [ ] PageSpeed Insights run on `/` (mobile and desktop)
- [ ] After a few weeks, Search Console shows the public pages indexed, and `/chat/*` as "Excluded by noindex"

---

## 8. Every update after launch

1. Deploy at a quiet time: **an update ends all live chats.**
2. Run `./infra/scripts/deploy.sh`.
3. Run `npm run verify:deploy` and confirm 0 FAIL.
4. If something is wrong, roll back: `git checkout <previous version>`, then run `./infra/scripts/deploy.sh` again.
