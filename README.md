# Body Composition Tracker

A self-hosted, private tracker for body-composition measurements — weight, body-fat %,
muscle %, circumferences, skinfolds, and body type — for a small, fixed group of people
over time. An **admin** logs sessions and manages accounts; each **user** logs in to see
only their own history and dashboards.

Bilingual (Spanish / English), dark/light theme, and phone-first (installable to your
home screen) with a full desktop layout too.

**Built with:** React, Fastify, PostgreSQL, and Docker Compose.

---

## Table of contents

1. [Quick start (Docker)](#quick-start-docker)
2. [Deploying on Linux, Windows & macOS](#deploying-on-linux-windows--macos)
3. [Running without Docker (native)](#running-without-docker-native)
4. [Environment variables](#environment-variables)
5. [Database](#database)
6. [Backups & export](#backups--export)
7. [Accounts & security](#accounts--security)
8. [Development workflow](#development-workflow)
9. [Testing](#testing)
10. [Production deployment](#production-deployment)

---

## Quick start (Docker)

Prerequisites: Docker + Docker Compose.

```bash
# 1. Configure secrets — copy the template and set strong values
cp .env.example .env   # edit: POSTGRES_PASSWORD, ADMIN_USERNAME, ADMIN_PASSWORD

# 2. Build and start
docker compose build
docker compose up -d
```

The app is served at `http://<host>:7777` (override with `APP_PORT` in `.env`).

On first boot: the database schema is created, two demo people (Alex, Maria) are seeded,
and the first admin account is created from `ADMIN_USERNAME`/`ADMIN_PASSWORD` (refused if
the password is weak — see below). After the first successful boot you can blank those two
values in `.env`.

## Deploying on Linux, Windows & macOS

Docker Compose is the recommended path on every operating system — the same containers run
identically everywhere, so you don't have to install anything else on the host. Install
Docker, then follow [Quick start](#quick-start-docker) above.

**Linux**

```bash
# Install Docker Engine + the compose plugin (Debian/Ubuntu example)
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker "$USER"   # log out/in so you can run docker without sudo

git clone <your-fork-url> bodytracker && cd bodytracker
cp .env.example .env              # then edit the secrets
docker compose up -d --build
```

Open `http://localhost:7777`. On a headless server, replace `localhost` with the machine's
LAN IP or hostname. It will start on boot automatically once the Docker service itself is
enabled (`sudo systemctl enable --now docker`).

**Windows**

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) (uses the WSL 2
   backend — accept the prompt to install WSL 2 if asked).
2. Clone the repo inside your WSL 2 filesystem for best performance (or a normal `C:\` path
   with Git for Windows also works — the app runs inside the containers either way).
3. In PowerShell or the WSL shell:
   ```powershell
   copy .env.example .env   # then edit the secrets (Notepad, VS Code, etc.)
   docker compose up -d --build
   ```
4. Browse to `http://localhost:7777`.

**macOS**

Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Colima /
OrbStack), then the same `cp .env.example .env` + `docker compose up -d --build`. Apple
Silicon and Intel both work.

**Common operations** (any OS, from the repo root):

```bash
docker compose logs -f api          # follow backend logs
docker compose ps                   # container status/health
docker compose up -d --build        # rebuild + restart after pulling changes
docker compose down                 # stop (keeps the database)
docker compose down -v              # stop AND wipe the database (fresh start)
```

## Running without Docker (native)

For development, or hosts where you'd rather run things directly. You provide the
PostgreSQL server; the app is a standard Node backend plus a static frontend bundle.

**Prerequisites:** Node ≥ 20, npm, and PostgreSQL ≥ 14 (16 recommended).

```bash
# 1. Create the database and a role (adjust names to taste; match them in step 3)
createdb bodycomp
createuser bodycomp --pwprompt

# 2. Backend
cd backend
npm install
export DATABASE_URL="postgresql://bodycomp:PASSWORD@localhost:5432/bodycomp"
export ADMIN_USERNAME=admin
export ADMIN_PASSWORD='choose-a-strong-12+char-password'
export COOKIE_SECURE=false            # true only when served over HTTPS
npx prisma migrate deploy             # create the schema
npm run build && node dist/server.js  # serves the API on :4000
#   (or, for live-reload during development: npm run dev)

# 3. Frontend — in a second terminal
cd frontend
npm install
npm run dev                           # dev server on :5173, proxies /api → :4000
#   For production instead: `npm run build` → static files in frontend/dist/,
#   serve them with any web server and reverse-proxy /api/ to the backend :4000.
```

On Windows, run the native path from inside WSL 2. On Linux/macOS the commands above work
as-is; for a long-running deployment, put the environment variables in a shell script or
process manager (systemd, `pm2`, etc.).

The app seeds the two demo people and bootstraps the admin account on first start against
an empty database, exactly as in the Docker flow.

## Environment variables

All set in `.env`.

| Variable            | Purpose |
|---------------------|---------|
| `POSTGRES_DB`       | Database name (`bodycomp`). |
| `POSTGRES_USER`     | Database user (`bodycomp`). |
| `POSTGRES_PASSWORD` | Database password — set a long random value before first boot. |
| `ADMIN_USERNAME`    | Bootstrap admin username; only used while no admin exists. |
| `ADMIN_PASSWORD`    | Bootstrap admin password. **≥ 12 chars and not a common value.** |
| `COOKIE_SECURE`     | `true` once served over HTTPS. Login breaks over plain HTTP while `true`. |
| `SESSION_TTL_DAYS`  | How many days a login stays valid (default 7). |
| `APP_PORT`          | Host port for the app (default 7777). |

## Database

PostgreSQL, storing the tracked people, their measurement sessions, goals, logins, and an
audit trail of admin actions. Migrations run automatically on startup — no manual steps
needed.

Inspect the database directly:

```bash
docker compose exec db psql -U bodycomp -d bodycomp
```

Re-seed from scratch (destroys all data): `docker compose down -v && docker compose up -d --build`.

## Backups & export

Two complementary options:

**In-app export (per person).** The Log-data tab has CSV / JSON download buttons for a
single person's measurement history, and the same tab can re-import a CSV.

**Database backup (everything).** The export above covers measurements only — logins,
goals, and the audit trail live in Postgres. Snapshot the whole database with `pg_dump`:

```bash
# dump (compressed custom format), e.g. from cron
docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc \
  > "backup-$(date +%F).dump"

# restore into a fresh stack (empty volume)
docker compose up -d db
docker compose exec -T db pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists \
  < backup-2026-07-05.dump
```

Store dumps off-host; they contain password hashes. A daily cron line on the docker host is
enough at this scale.

## Accounts & security

- **Roles**: `admin` (manages everyone's data and accounts) and `user` (sees only their own
  history — read-only). Enforced on the server, not just hidden in the UI.
- **Passwords**: stored securely hashed, never in plain text. Server-side policy requires
  12+ characters and rejects common/weak passwords.
- **Sessions**: login is a secure, `httpOnly` cookie that can't be read by page scripts;
  it expires automatically and slides forward while you're active.
- **Login throttling**: repeated failed logins are rate-limited to slow down guessing.
- **Audit log**: every admin action (edits, deletes, account changes) is recorded.

## Development workflow

Local (Node ≥ 20 required):

```bash
# backend — needs a Postgres; easiest is the compose db with a temp port mapping
cd backend && npm install
npm run dev          # listens on :4000

# frontend — Vite dev server, proxies /api → localhost:4000
cd frontend && npm install
npm run dev           # http://localhost:5173

# typecheck everything
(cd backend && npm run typecheck) && (cd frontend && npm run typecheck)
```

In Docker, rebuild the changed service: `docker compose up -d --build frontend` (or `api`).

## Testing

```bash
cd backend  && npm test        # unit tests
cd frontend && npm test        # unit tests

# End-to-end (against a running stack; writes data — use a test stack, not production)
cd e2e && npm install && npx playwright install chromium
BASE_URL=http://localhost:7777 E2E_ADMIN_USER=admin E2E_ADMIN_PASS='...' npm test
```

The end-to-end suite covers login/logout, dashboard/history/detail pages, logging a
session, and the users tab, on desktop and mobile viewports.

## Production deployment

The app expects to sit behind a reverse proxy that terminates HTTPS — the container speaks
plain HTTP, and login only works over HTTPS once `COOKIE_SECURE=true`. Any of these work;
pick one:

1. **Set strong secrets** in `.env` and set `COOKIE_SECURE=true`.
2. **Bind the app to localhost** so only your proxy can reach it — in
   `docker-compose.yml` change the port mapping to `127.0.0.1:${APP_PORT:-7777}:80`.
3. **Put a TLS proxy in front of `http://127.0.0.1:7777`.** Common options:
   - **Caddy** — automatic Let's Encrypt certs; a two-line `Caddyfile`:
     `your.domain { reverse_proxy 127.0.0.1:7777 }`.
   - **nginx / Traefik** — reverse-proxy your hostname to `127.0.0.1:7777` with a
     Let's Encrypt certificate.
   - **Cloudflare Tunnel** — run `cloudflared` pointed at `http://127.0.0.1:7777`; no
     inbound ports need to be opened, and you can layer Cloudflare Access in front for
     an extra login gate.
4. **Back up the database** regularly — see [Backups & export](#backups--export). Store the
   dumps off-host; they contain password hashes.

The proxy must present the app and its `/api/` under the same hostname — the bundled setup
already handles that internally, so proxying the single app origin is enough.

## License

Released under the [MIT License](LICENSE). Update the copyright holder in `LICENSE` to your
name/organization, or swap in a different license, before publishing if you prefer.
