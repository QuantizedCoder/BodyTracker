# Cloud Deployment Guide — Custom Domain via Cloudflare Tunnel

This guide moves the stack off a local machine and onto a small cloud server (VPS),
exposed on a **custom domain** through a **Cloudflare Tunnel** — no open inbound ports,
free TLS, and optional login-gating with Cloudflare Access.

The app is a 3-container Docker Compose stack (nginx SPA + Fastify API + PostgreSQL 16),
so the cloud setup is deliberately simple: **one cheap VPS runs the exact same
`docker compose up` you use locally**, plus a `cloudflared` container. Nothing in the
codebase changes.

```
 Internet ──HTTPS──► Cloudflare edge (your-domain.com)
                          │  outbound-only tunnel (no open ports on the VPS)
                          ▼
                    VPS: cloudflared ──► frontend (nginx :80) ──► api ──► Postgres
                                                                  └─ postgres_data volume
                                                                  └─ nightly pg_dump → R2/B2
```

**Monthly cost of the recommended setup: ~US$4–5 total** (VPS ~$4, Cloudflare free plan
$0, backup storage $0 on free tiers, domain ~$10/year).

---

## Table of contents

1. [Prerequisites](#1-prerequisites)
2. [Pick a VPS (price comparison)](#2-pick-a-vps)
3. [Server setup](#3-server-setup)
4. [Deploy the app](#4-deploy-the-app)
5. [Cloudflare Tunnel + custom domain](#5-cloudflare-tunnel--custom-domain)
6. [Lock it down](#6-lock-it-down)
7. [Storage & backups](#7-storage--backups)
8. [Optional: managed Postgres instead of the container](#8-optional-managed-postgres)
9. [Updates & maintenance](#9-updates--maintenance)
10. [Cost summary](#10-cost-summary)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. Prerequisites

- **A domain** the client owns (any registrar; Cloudflare Registrar sells at cost,
  ~US$10/yr for a `.com`).
- **A free Cloudflare account** with that domain added as a zone
  (dashboard → *Add a site* → follow the nameserver instructions; the **Free plan is
  enough** — tunnels, TLS, DNS, and Access for up to 50 users cost nothing).
- **A VPS** (next section) with Ubuntu 24.04 LTS or Debian 12.
- This repository (give the client access, or ship them a release tarball).

## 2. Pick a VPS

The whole stack idles at ~400–600 MB RAM, so the smallest tier anywhere is plenty.
Cheapest first:

| Provider | Plan | Specs | Price | Notes |
|---|---|---|---|---|
| **Oracle Cloud Free Tier** | Ampere A1 | up to 4 ARM cores, 24 GB RAM, 200 GB | **$0** | Genuinely free forever, but capacity in popular regions is often unavailable and accounts get reclaimed if idle. Fine if you tolerate that risk; images are multi-arch-ready if built on the host. |
| **Hetzner** ⭐ | CX22 | 2 vCPU, 4 GB RAM, 40 GB NVMe | **€3.79/mo (~$4.2)** | Best price/quality ratio; EU + US locations. **Recommended.** |
| **Ovh / Contabo** | starter tiers | 4–8 GB RAM | $4–6/mo | Cheap but variable performance/support. |
| **Vultr / DigitalOcean** | 1 GB regular | 1 vCPU, 1 GB RAM, 25 GB | $5–6/mo | 1 GB RAM is enough but tight during image builds — build with `--memory` care or use 2 GB ($12 on DO, $10 Vultr). |

⭐ **Recommendation: Hetzner CX22 (~$4.2/mo).** Cheapest *reliable* option with headroom
to build the Docker images on the box itself. If the client is in the Americas, pick
Hetzner's Ashburn/Hillsboro regions; latency is a non-issue anyway because Cloudflare
terminates TLS at its nearest edge.

> **Why not "serverless" (Cloudflare Workers/Pages, Fly.io, Railway)?** The backend is a
> long-running Fastify server with a session table in Postgres; porting it to Workers
> means a rewrite, and PaaS options (Railway ~$10+/mo, Fly ~$5–10/mo with a Postgres
> machine) cost more than the VPS for no benefit at this scale. One VPS + tunnel is both
> the cheapest and the simplest thing to hand to a client.

## 3. Server setup

SSH in as root (or a sudoer) and do the basics:

```bash
# 3.1 — OS updates + a non-root user
apt update && apt -y upgrade
adduser deploy && usermod -aG sudo deploy

# 3.2 — Docker (official convenience script installs engine + compose plugin)
curl -fsSL https://get.docker.com | sh
usermod -aG docker deploy

# 3.3 — firewall: allow ONLY ssh. The tunnel is outbound; the app needs no inbound port.
apt -y install ufw
ufw allow OpenSSH
ufw enable

# 3.4 — unattended security updates
apt -y install unattended-upgrades
dpkg-reconfigure -plow unattended-upgrades
```

Log back in as `deploy` for everything below.

## 4. Deploy the app

```bash
# 4.1 — get the code onto the server
git clone <your-repo-url> ~/bodytracker && cd ~/bodytracker
# (or: scp a tarball and extract it)

# 4.2 — secrets
cp .env.example .env
nano .env
```

Set in `.env`:

| Variable | Value for this deployment |
|---|---|
| `POSTGRES_PASSWORD` | `openssl rand -base64 24` output |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | client's first admin login (≥ 12 chars — the API refuses weak passwords) |
| `COOKIE_SECURE` | **`true`** (the tunnel gives you HTTPS) |
| `APP_PORT` | leave `7777` |

**4.3 — bind the frontend to localhost only.** The tunnel will be the only way in, so
don't publish the port to the internet. In `docker-compose.yml` change the frontend
`ports` entry to:

```yaml
    ports:
      - "127.0.0.1:${APP_PORT:-7777}:80"
```

**4.4 — build and start:**

```bash
docker compose build
docker compose up -d
curl -s http://127.0.0.1:7777/api/health   # → {"ok":true}
```

First boot runs migrations, seeds two demo subjects into the empty database, and creates
the admin account from `.env`. After confirming you can log in (step 5), blank
`ADMIN_USERNAME`/`ADMIN_PASSWORD` in `.env`.

## 5. Cloudflare Tunnel + custom domain

Run `cloudflared` as a fourth compose service so the whole deployment stays one
`docker compose up`. Two steps: create the tunnel in the dashboard, then add the service.

**5.1 — create the tunnel (dashboard method, easiest):**

1. Cloudflare dashboard → **Zero Trust** → **Networks → Tunnels** → **Create a tunnel**
   → type **Cloudflared** → name it (e.g. `bodytracker`).
2. On the connector page, select **Docker** — copy the token from the shown command
   (the long string after `--token`). You only need the token, not their command.
3. Under **Public Hostnames**, add:
   - **Subdomain/Domain**: e.g. `track.your-domain.com` (or the apex `your-domain.com`)
   - **Service**: `HTTP` → `frontend:80`
     *(container-to-container: cloudflared will share the compose network, so it reaches
     nginx by service name — no host networking needed)*
4. Save. Cloudflare creates the DNS record for the hostname automatically.

**5.2 — add the token to `.env`:**

```bash
echo 'TUNNEL_TOKEN=eyJh...your-token...' >> .env
```

**5.3 — add the service to `docker-compose.yml`:**

```yaml
  cloudflared:
    image: cloudflare/cloudflared:latest
    command: tunnel --no-autoupdate run
    environment:
      TUNNEL_TOKEN: ${TUNNEL_TOKEN}
    depends_on:
      - frontend
    restart: unless-stopped
```

> With this in place you can even remove the frontend `ports:` mapping entirely —
> cloudflared reaches nginx over the internal Docker network. Keep the
> `127.0.0.1` mapping if you want `curl` access from the VPS for debugging.

**5.4 — start it and test:**

```bash
docker compose up -d cloudflared
docker compose logs cloudflared   # look for "Registered tunnel connection"
```

Open `https://track.your-domain.com` — you should get the login page over HTTPS with a
valid certificate, having opened **zero** inbound ports on the VPS.

## 6. Lock it down

All in the Cloudflare dashboard (free plan):

- **SSL/TLS → Overview**: set mode to **Full** (the tunnel encrypts the leg to the VPS
  anyway; this just prevents accidental plain-HTTP config later).
- **SSL/TLS → Edge Certificates**: enable **Always Use HTTPS**.
- **Optional but recommended — Cloudflare Access**: Zero Trust → **Access →
  Applications → Add an application** → Self-hosted → hostname
  `track.your-domain.com` → policy *Allow* → *Emails* → list the client's users'
  email addresses. Visitors must pass a one-time email PIN **before the app is even
  reachable**. Free for up to 50 users. This is a second wall in front of the app's own
  login — great for a health-data app.
- The app itself already ships same-origin CSRF guards, rate-limited login, scrypt
  passwords, and an audit log (see `README.md` → Authentication), so no app-side changes
  are needed for production.

## 7. Storage & backups

**App storage:** the app has no file uploads — the only state is PostgreSQL, which lives
in the `postgres_data` Docker volume on the VPS's local disk (NVMe on Hetzner). At this
data volume (numeric measurement rows) even years of use is a few MB, so **no external
"storage service" is needed for the app itself**. What you *do* need is off-server
backups of the database.

**Recommended: nightly `pg_dump` → Cloudflare R2 (free tier).** R2's free tier
(10 GB storage, no egress fees) is orders of magnitude more than this database will ever
need, and it keeps everything in the one Cloudflare account. Backblaze B2 (10 GB free)
is an equally good alternative.

**7.1 — create the bucket:** Cloudflare dashboard → **R2** → *Create bucket* →
`bodytracker-backups`. Then *Manage API tokens* → create a token with **Object Read &
Write** on that bucket; note the Access Key ID, Secret, and the account's S3 endpoint
(`https://<account-id>.r2.cloudflarestorage.com`).

**7.2 — install and configure rclone on the VPS:**

```bash
sudo apt -y install rclone
rclone config create r2 s3 provider=Cloudflare \
  access_key_id=<KEY> secret_access_key=<SECRET> \
  endpoint=https://<account-id>.r2.cloudflarestorage.com
```

**7.3 — backup script** — save as `~/bodytracker/backup.sh`, `chmod +x` it:

```bash
#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
set -a; source .env; set +a

STAMP=$(date +%F)
FILE="backup-${STAMP}.dump"

docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "/tmp/$FILE"
rclone copyto "/tmp/$FILE" "r2:bodytracker-backups/$FILE"
rm "/tmp/$FILE"

# keep the last 30 days in the bucket
rclone delete r2:bodytracker-backups --min-age 30d
```

**7.4 — schedule it nightly:**

```bash
crontab -e
# add:
15 3 * * * /home/deploy/bodytracker/backup.sh >> /home/deploy/backup.log 2>&1
```

**7.5 — test a restore (do this once before selling it as "backed up"):**

```bash
rclone copyto r2:bodytracker-backups/backup-2026-07-06.dump /tmp/restore.dump
# into a fresh stack (or a scratch database):
docker compose exec -T db pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  --clean --if-exists < /tmp/restore.dump
```

Dumps contain password hashes — the bucket is private by default; keep it that way.

Users can additionally self-serve CSV/JSON exports of their measurements from the app's
Log-data tab at any time (see `README.md` → Backups & export).

## 8. Optional: managed Postgres

Not recommended at this scale — the containerized Postgres + nightly R2 dumps is cheaper
and simpler. But if the client insists on a managed database (e.g. their policy requires
it), the API already reads discrete `DB_HOST`/`DB_PORT`/`POSTGRES_*` variables:

- **Neon** (neon.tech) — serverless Postgres, **free tier** (0.5 GB) covers this app
  forever; paid starts at $5/mo. Set `DB_HOST`/`DB_PORT`/credentials in the compose
  `api` environment to the Neon endpoint and delete the `db` service.
- **Supabase** — free tier works, but pauses after a week of inactivity (bad for a
  client app).

Trade-offs: adds ~10–30 ms per query, and the free tiers are subject to change — the
local container has neither problem.

## 9. Updates & maintenance

```bash
cd ~/bodytracker
git pull                      # or extract the new release tarball
docker compose build
docker compose up -d          # api runs prisma migrate deploy automatically on start
```

Migrations and demo-data seeding are automatic and idempotent (see `README.md`).
Roll back = restore the previous night's dump + check out the previous release.

Housekeeping worth a calendar reminder:

- `docker system prune -f` occasionally (old build layers).
- OS security patches are automatic (`unattended-upgrades` from step 3.4).
- Watch VPS disk with `df -h` — dumps and images are the only growers.

## 10. Cost summary

| Item | Choice | Monthly |
|---|---|---|
| VPS | Hetzner CX22 | **~$4.20** |
| Domain | any registrar (~$10/yr) | ~$0.85 |
| TLS, DNS, Tunnel, Access | Cloudflare Free plan | $0 |
| Backup storage | Cloudflare R2 free tier (10 GB) | $0 |
| Database | Postgres container on the VPS | $0 |
| **Total** | | **≈ $5/month** |

Budget alternative: Oracle Cloud Free Tier brings it to ~$0.85/mo (domain only), at the
cost of Oracle-account reliability caveats. Everything in this guide is identical except
the provider.

## 11. Troubleshooting

| Symptom | Fix |
|---|---|
| Tunnel shows "Registered" but the domain 404s / 502s | Public hostname service must be `http://frontend:80` (container name), and `cloudflared` must be in the same compose project (same network). `docker compose exec cloudflared wget -qO- http://frontend:80` should return HTML. |
| Login does nothing / session never sticks | `COOKIE_SECURE=true` requires HTTPS end-to-end — always test via the `https://` domain, not `http://IP:7777`. |
| `{"ok":false}` from `/api/health` | API can't reach Postgres — `docker compose logs api db`. Usually a changed `POSTGRES_PASSWORD` after the volume was created; either restore the old value or reset the volume (destroys data). |
| Admin bootstrap refused on first boot | `ADMIN_PASSWORD` shorter than 12 chars or on the weak-password list — set a stronger one and `docker compose up -d` again. |
| Docker build killed on a 1 GB VPS | Add swap: `fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile`. |
