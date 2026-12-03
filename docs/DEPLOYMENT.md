# Deployment Guide (Phase 11)

Written for: whoever deploys and operates Stranger Chat. You need basic Linux and SSH experience; no knowledge of the codebase is assumed.

Replace every `example.com` with your domain. All files mentioned are in `infra/`.

For a single list of everything you need and everything that is checked, see [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md).

## Target topology

```
                         ┌──────────────── App VPS (Ubuntu 24.04, 2 vCPU / 2 GB) ────────────────┐
Browser ── HTTPS 443 ───►│ nginx ─┬─► 127.0.0.1:3000  Next.js web   (pm2: stranger-chat-web)      │
                         │        └─► 127.0.0.1:4000  API + sockets  (pm2: stranger-chat-api)      │──► MongoDB Atlas
                         └────────────────────────────────────────────────────────────────────────┘
Browser ── UDP/TCP 3478, TLS 443, UDP 49152-50151 ──► TURN VPS (Ubuntu 24.04, 2 vCPU / 1 Gbps): coturn
```

| Decision | Default here | Why / alternatives |
|----------|--------------|--------------------|
| App server | One VPS, nginx + pm2 | Measured headroom ~10× the target (see [PERFORMANCE.md](PERFORMANCE.md)) |
| TURN | **Separate VPS** | coturn needs port 443 (TLS TURN for strict networks), which nginx already uses on the app VPS; relay bandwidth stays off the app server. On a single VPS, run coturn TLS on 5349 instead and drop the `turns:…:443` URL |
| Database | MongoDB Atlas (free/shared tier is enough: one small `users` collection) | Or self-hosted MongoDB 7+ bound to localhost, with backups |
| Domains | `example.com` (web), `api.example.com` (API), `turn.example.com` (TURN) | Sibling subdomains keep cookies same-site (`COOKIE_DOMAIN=.example.com`) |
| Cloudflare | Not used | If you proxy web and API through Cloudflare, set `TRUST_CF_HEADER=true` and enable WebSockets. `turn.example.com` must be **DNS-only** (grey cloud), because Cloudflare cannot proxy TURN |
| API instances | **Exactly 1** | All live state is in memory. Never run the API in pm2 cluster mode or with several instances until the Redis migration in PERFORMANCE.md is done |

## 1. DNS

| Record | Points to |
|--------|-----------|
| `example.com` A/AAAA | App VPS |
| `api.example.com` A/AAAA | App VPS |
| `turn.example.com` A | TURN VPS |

## 2. App VPS setup

```bash
sudo apt update && sudo apt -y upgrade
sudo apt -y install nginx certbot git ufw
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt -y install nodejs
sudo npm install -g pm2
sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp && sudo ufw enable
```

Create a non-root user to run the apps (e.g. `chat`), then as that user:

```bash
git clone <your repository> ~/stranger-chat
cd ~/stranger-chat
```

### Environment files (never commit these)

```bash
cp infra/env/server.env.production apps/server/.env
cp infra/env/web.env.production   apps/web/.env.production.local
node -e "for (let i = 0; i < 4; i++) console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Fill `apps/server/.env`:

| Variable | Value |
|----------|-------|
| `MONGODB_URI` | Your Atlas connection string (allow the app VPS IP in Atlas Network Access) |
| `JWT_SECRET`, `ADMIN_JWT_SECRET`, `GUEST_TOKEN_SECRET`, `TURN_SECRET` | The four generated values: all different, never reused |
| `CORS_ORIGINS` | `https://example.com` |
| `COOKIE_DOMAIN` | `.example.com` |
| `HOST` | `127.0.0.1`: the API is reachable only through nginx (verified in the rehearsal) |
| `TRUST_PROXY` | `true`: nginx sets `X-Forwarded-For` |
| `STUN_URLS` / `TURN_URLS` | Your `turn.example.com` host (template already filled) |

The server **refuses to start** in production with a memory DB, dev-admin variables, a rate-limit multiplier ≠ 1, reused secrets, or TURN URLs without credentials.

Fill `apps/web/.env.production.local` with your API URLs and `NEXT_PUBLIC_SITE_URL` (your public `https://` domain, never `localhost`: canonical URLs, the sitemap and social tags are built from it). These are baked into the web build, so **rebuild the web app after changing them**. Leave `NEXT_PUBLIC_WEBRTC_RELAY_ONLY=false` unless you've decided on relay-only mode and sized TURN for it (≈ 310 Mbps for 50 calls).

### Build and start

```bash
chmod +x infra/scripts/deploy.sh
./infra/scripts/deploy.sh
pm2 startup
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 20M && pm2 set pm2-logrotate:retain 7
```

`deploy.sh` pulls, runs `npm ci` and builds both apps, reloads them with pm2 (`infra/pm2/ecosystem.config.cjs`: one API process, one web process, both on 127.0.0.1, graceful 10–12 s shutdown, restart above 600 MB), and waits until `/api/v1/health` reports the database as connected.

### Create the admin account

```bash
cd apps/server
ADMIN_PASSWORD='a-long-unique-password' npm run admin:create -- --email you@example.com --username site_admin
```

Add `--reset-password` to change an existing admin's password. There is no public admin sign-up.

## 3. nginx and HTTPS

```bash
sudo mkdir -p /var/www/certbot
sudo cp infra/nginx/stranger-chat.bootstrap.conf /etc/nginx/sites-available/stranger-chat
sudo ln -sf /etc/nginx/sites-available/stranger-chat /etc/nginx/sites-enabled/stranger-chat
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot certonly --webroot -w /var/www/certbot -d example.com -d api.example.com
sudo cp infra/nginx/stranger-chat.conf /etc/nginx/sites-available/stranger-chat
sudo nginx -t && sudo systemctl reload nginx
```

Renewal runs automatically (`certbot.timer`) through the same webroot. Add `--deploy-hook "systemctl reload nginx"` to the renewal config, or reload nginx monthly.

What `stranger-chat.conf` does:
- HTTP → HTTPS redirect, TLS 1.2/1.3 only;
- `example.com` → web (port 3000), and `api.example.com` → API (port 4000) for `/api/` and `/socket.io/` (with WebSocket upgrade and a 75 s timeout);
- everything else on the API host returns 404;
- `X-Forwarded-For` is **overwritten** with the real client address, so clients can't spoof it;
- small body limits; HSTS on the API host (the web app sends its own headers);
- **`access_log off` and `error_log … crit`**: nginx's default logs record every visitor's IP, which would break the "no IP history" rule.

## 4. TURN VPS (coturn)

```bash
sudo apt -y install coturn certbot ufw
sudo ufw allow OpenSSH && sudo ufw allow 3478 && sudo ufw allow 443/tcp && sudo ufw allow 80/tcp && sudo ufw allow 49152:50151/udp && sudo ufw enable
sudo certbot certonly --standalone -d turn.example.com
sudo cp infra/coturn/turnserver.conf /etc/turnserver.conf
```

Edit `/etc/turnserver.conf`: set `static-auth-secret` to **the same value as `TURN_SECRET`**, and `realm`/`server-name` to `turn.example.com`. If the VPS sits behind 1:1 NAT (AWS, GCP), add `external-ip=<public IP>/<private IP>`. Then:

```bash
sudo setcap cap_net_bind_service=+ep /usr/bin/turnserver
sudo chmod 644 /etc/letsencrypt/live/turn.example.com/*.pem /etc/letsencrypt/archive/turn.example.com/*.pem
echo 'TURNSERVER_ENABLED=1' | sudo tee /etc/default/coturn
sudo systemctl enable --now coturn
```

Certificate renewal needs port 80 open; add `--deploy-hook "systemctl restart coturn"`.

What the coturn settings do:

| Setting | Purpose |
|---------|---------|
| `use-auth-secret` + `static-auth-secret` | Accepts only the time-limited credentials the API mints per call (`TURN_CREDENTIAL_TTL_SECONDS`) |
| `tls-listening-port=443`, `listening-port=3478` | TLS TURN for strict corporate and mobile networks, plus UDP/TCP 3478 |
| `min-port`/`max-port` 49152–50151 | Relay port range (1,000 allocations), matching the firewall |
| `denied-peer-ip` ranges | Stop the relay being used to reach private and internal networks (SSRF protection) |
| `user-quota`, `total-quota`, `max-bps=2500000` | Abuse limits; `max-bps` sits just above the app's 1.5 Mbps video cap plus audio |
| `no-tlsv1`, `no-tlsv1_1`, `no-cli`, `no-multicast-peers` | Hardening |
| `no-stdout-log`, `log-file=/dev/null` | **No relay logs**: coturn would otherwise log every client and peer IP |

## 5. Verify the deployment

From your own computer (needs the dev dependencies):

```bash
cd apps/server
npm run verify:deploy -- --web https://example.com --api https://api.example.com
```

It checks:
- web headers (CSP allowing your API, framing blocked, HSTS, no `X-Powered-By`, no dev build);
- API health with the database connected;
- foreign origins rejected for REST, CORS and WebSocket;
- the web origin allowed;
- cookie flags (`Secure`, `HttpOnly`, `SameSite=Lax`, domain);
- guest token issuance;
- a real WebSocket session and the ICE configuration;
- STUN binding;
- a **real TURN allocation with the credentials your API mints**. This proves `TURN_SECRET` matches coturn's `static-auth-secret`. A mismatch fails with "TURN rejected the credentials (401)".

The exit code is non-zero on any failure, so it can run in CI or as a cron health check.

Then by hand:
- a video call between a phone on mobile data and a laptop on Wi-Fi;
- the admin dashboard showing both, and the "via TURN" badge if relayed;
- `/privacy` and `/terms` reviewed by a lawyer.

## 6. Operations

| Task | How |
|------|-----|
| Deploy an update | `./infra/scripts/deploy.sh`. **Ends all live chats** (in-memory state); deploy at quiet hours |
| Roll back | `git checkout <previous tag>` then `./infra/scripts/deploy.sh` |
| Logs | `pm2 logs stranger-chat-api` (JSON, operational events only: start, DB connection, errors; no IPs, emails, messages or user activity; rotated daily, 7 kept) |
| Status | `pm2 status`, `curl -s https://api.example.com/api/v1/health` |
| Uptime monitoring | An external monitor on `/api/v1/health`, alerting if `database` ≠ `connected` |
| Capacity | Admin dashboard (live users, calls, relayed calls). Re-run `npm run load` before marketing pushes |
| Backups | Atlas: enable continuous backups or daily snapshots. Self-hosted: daily `mongodump --uri "$MONGODB_URI" --gzip --archive=/backups/users-$(date +%F).gz`, keeping 14 days. Only account data exists to back up |
| Secrets rotation | Change `JWT_SECRET`/`ADMIN_JWT_SECRET` to sign everyone out; change `TURN_SECRET` in **both** `.env` and coturn, then restart both |
| OS updates | `unattended-upgrades` on both VPSs; reboot monthly at quiet hours |

## 7. Launch checklist

- [ ] DNS for the three hostnames; TLS certificates issued and auto-renewing
- [ ] `apps/server/.env`: production values, four unique secrets, `HOST=127.0.0.1`, `TRUST_PROXY=true`
- [ ] `apps/web/.env.production.local`: HTTPS API URLs and `NEXT_PUBLIC_SITE_URL`; web rebuilt after any change
- [ ] Firewalls: app VPS 22/80/443 only; TURN VPS 22/80/443/3478 and UDP 49152–50151
- [ ] coturn `static-auth-secret` = `TURN_SECRET`
- [ ] `npm run verify:deploy`: 0 failures, including the TURN allocation
- [ ] Admin account created; dev admin variables absent
- [ ] Real-device video test over mobile data; check the bitrate in `chrome://webrtc-internals` (≈ ≤ 1.5 Mbps video)
- [ ] Uptime monitor and MongoDB backups configured
- [ ] Decisions from [SECURITY.md](SECURITY.md) made (moderation and persistent reports, relay-only mode, admin 2FA)
- [ ] Privacy Policy and Terms reviewed by a lawyer; the "Draft template" notice removed from `LegalPage.tsx`
- [ ] Google STUN removed (`STUN_URLS` points at your coturn)
- [ ] SEO: `verify:deploy` SEO checks pass; sitemap submitted in Google Search Console; Rich Results Test and PageSpeed Insights run on `/` and `/faq` ([SEO.md](SEO.md) "Monitoring after launch")
- [ ] Contact email set (`NEXT_PUBLIC_CONTACT_EMAIL`) so `/contact` offers a way to reach you
