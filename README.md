# Body Composition Tracker

A self-hosted web app for logging and visualizing anthropometric / body-composition
measurements (weight, body-fat %, muscle %, circumferences, skinfolds, bone breadths, and
somatotype) for a fixed set of people over time. An **admin** logs measurement sessions and
manages accounts; each **user** logs in to view only their own history and dashboards.

Bilingual (Spanish / English), dark/light theme, phone-first (installable to the iOS home
screen) with a full desktop layout.

**Stack (2026-07 modernization):** React 19 + TypeScript + Vite + Tailwind CSS 4 +
TanStack Query + Recharts on the frontend; Fastify 5 + TypeScript + Prisma + Zod on the
backend; PostgreSQL 16; nginx; Docker Compose. The rationale for every major decision is in
[`ARCHITECTURE.md`](ARCHITECTURE.md) and [`CHANGELOG.md`](CHANGELOG.md).

---

## Table of contents

1. [Architecture](#architecture)
2. [Project structure](#project-structure)
3. [Quick start (Docker)](#quick-start-docker)
4. [Deploying on Linux, Windows & macOS](#deploying-on-linux-windows--macos)
5. [Running without Docker (native)](#running-without-docker-native)
6. [Environment variables](#environment-variables)
5. [Database](#database)
6. [Backups & export](#backups--export)
7. [API overview](#api-overview)
8. [Authentication & authorization](#authentication--authorization)
9. [Development workflow](#development-workflow)
10. [Testing](#testing)
11. [Production deployment](#production-deployment)
12. [Upgrading from the legacy (pre-2026-07) version](#upgrading-from-the-legacy-version)

---

## Architecture

Three Docker containers on one internal network:

```
 Internet ──► Cloudflare Tunnel ──► host:7777
                                       │
 Browser ──────────────────────────► nginx ── /api/* ──► api (Fastify) ──► Postgres 16
             HTTPS via tunnel        static SPA           :4000              :5432
                                     (built React app)   (internal only)   (internal only)
```

- **frontend** — nginx serving the compiled Vite bundle and reverse-proxying `/api/` to the
  api container (prefix stripped). Multi-stage image; only `dist/` ships.
- **api** — Fastify + Prisma. Applies database migrations on startup (with automatic
  baselining of pre-Prisma databases), seeds demo data only into a completely empty
  database, bootstraps the first admin from env vars, then serves.
- **db** — `postgres:16-alpine`; no host port; data in the `postgres_data` named volume.

Backend request pipeline:
`same-origin guard (mutations) → session-cookie auth → route guards → Zod validation →
controller → service (business rules + audit) → repository (Prisma)`.

Frontend state: server data lives in TanStack Query (caching/invalidation/loading/error
states); UI state (tab, theme, language, drafts) is local/context. All derived metrics
(BMI, kg masses, lean mass, waist ratios) are computed client-side from raw stored values.

## Project structure

```
├── docker-compose.yml        # 3 services: frontend, api, db
├── .env / .env.example       # secrets & deployment flags (see below)
│
├── frontend/                 # React 19 + TS + Vite + Tailwind 4
│   ├── Dockerfile            # build → nginx:alpine (multi-stage)
│   ├── nginx.conf            # static serving + /api proxy + CSP/security headers
│   └── src/
│       ├── pages/            # Login, Dashboard, Detail, History, LogData, Users
│       ├── layouts/          # AppShell (sidebar / bottom tab bar), navigation defs
│       ├── components/       # ui/ primitives, dashboard/, history/, logdata/, users/
│       ├── hooks/            # useAuth, useSubjects, useSessions, useUsers (TanStack Query)
│       ├── api/              # typed fetch client + endpoint functions
│       ├── lib/domain/       # measurement math: derive, classify, bands, somatotype
│       ├── contexts/ i18n/   # theme + language providers, ES/EN dictionaries
│       └── types/ styles/    # domain types, design tokens (globals.css)
│
├── backend/                  # Fastify 5 + TS + Prisma + Zod
│   ├── Dockerfile            # build → slim runtime (multi-stage, non-root)
│   ├── docker-entrypoint.sh  # migrate (+baseline) → seed-if-empty → serve
│   ├── prisma/               # schema.prisma + migrations/0_init (== legacy DDL)
│   └── src/
│       ├── routes/ controllers/ services/ repositories/
│       ├── schemas/          # Zod request schemas (incl. measurement bounds)
│       ├── plugins/          # auth, same-origin guard, error handler
│       ├── database/         # Prisma client, prepare (migrations), seed
│       └── config.ts types/ utils/
│
├── e2e/                      # Playwright suite (runs against the compose stack)
├── db/                       # legacy init.sql (reference only — Prisma owns the schema)
├── docs/                     # preserved security audit + legacy API notes
├── legacy/                   # the pre-rewrite frontend, kept for reference
└── ARCHITECTURE.md TODO.md CHANGELOG.md
```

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

First boot of a fresh database: migrations create the schema, two fictional demo subjects
(Alex, Maria) are seeded, and the first admin account is created from
`ADMIN_USERNAME`/`ADMIN_PASSWORD` (refused if the password is weak — see below). After the
first successful boot you can blank those two values in `.env`.

## Deploying on Linux, Windows & macOS

Docker Compose is the recommended path on **every** operating system — the same three
containers run identically everywhere, so you don't have to install Node, Postgres or nginx
on the host. Install Docker, then follow [Quick start](#quick-start-docker) above.

**Linux**

```bash
# Install Docker Engine + the compose plugin (Debian/Ubuntu example)
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker "$USER"   # log out/in so you can run docker without sudo

git clone <your-fork-url> bodytracker && cd bodytracker
cp .env.example .env              # then edit the secrets
docker compose up -d --build
```

Open `http://localhost:7777`. On a headless server replace `localhost` with the machine's
LAN IP or hostname. To have it start on boot, the `restart: unless-stopped` policy in
`docker-compose.yml` already handles it once the Docker service is enabled
(`sudo systemctl enable --now docker`).

**Windows**

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) (uses the WSL 2
   backend — accept the prompt to install WSL 2 if asked).
2. Clone the repo **inside your WSL 2 filesystem** (e.g. `\\wsl$\Ubuntu\home\you\…`), not on
   a Windows drive — bind-mount performance and file-watching are far better there. Using
   Git for Windows on a normal `C:\` path also works for Docker (the code runs inside the
   containers regardless).
3. In PowerShell or the WSL shell:
   ```powershell
   copy .env.example .env   # then edit the secrets (Notepad, VS Code, etc.)
   docker compose up -d --build
   ```
4. Browse to `http://localhost:7777`.

> Note: native `npm install` on a Windows/CIFS share can fail because the tree uses
> symlinks. This does **not** affect Docker (dependencies install inside the Linux image).
> If you want the native dev servers on Windows, run them from inside WSL 2.

**macOS**

Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Colima /
OrbStack), then the same `cp .env.example .env` + `docker compose up -d --build`. Apple
Silicon and Intel both work — every base image (`node`, `postgres:16-alpine`, `nginx:alpine`)
is multi-arch.

**Common operations** (any OS, from the repo root):

```bash
docker compose logs -f api          # follow backend logs
docker compose ps                   # container status/health
docker compose up -d --build        # rebuild + restart after pulling changes
docker compose down                 # stop (keeps the database volume)
docker compose down -v              # stop AND wipe the database (fresh start)
```

## Running without Docker (native)

For development, or hosts where you'd rather run the processes directly. You provide the
PostgreSQL server; the app is a standard Node backend + a static frontend bundle.

**Prerequisites:** Node ≥ 20, npm, and PostgreSQL ≥ 14 (16 recommended).

```bash
# 1. Create the database and a role (adjust names to taste; match them in step 3)
createdb bodycomp
createuser bodycomp --pwprompt        # or: CREATE ROLE ... in psql

# 2. Backend
cd backend
npm install
# Prisma reads DATABASE_URL; point it at your Postgres:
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

On **Windows**, run the native path from inside **WSL 2** (see the note above about
symlinks). On Linux/macOS the commands above work as-is; set the environment variables with
`export` (bash/zsh) — or drop them into a shell script / process manager (systemd,
`pm2`, etc.) for a long-running deployment.

The api seeds the two demo subjects and bootstraps the admin account on first start against
an empty database, exactly as in the Docker flow.

## Environment variables

All in `.env` (consumed via `env_file:` by `api` and `db`; `APP_PORT` by compose itself).

| Variable            | Used by  | Purpose |
|---------------------|----------|---------|
| `POSTGRES_DB`       | db, api  | Database name (`bodycomp`). |
| `POSTGRES_USER`     | db, api  | Database user (`bodycomp`). |
| `POSTGRES_PASSWORD` | db, api  | Database password — set a long random value before first boot. |
| `ADMIN_USERNAME`    | api      | Bootstrap admin username; only used while no admin exists. |
| `ADMIN_PASSWORD`    | api      | Bootstrap admin password. **≥ 12 chars and not a common value — the API refuses to bootstrap otherwise.** |
| `COOKIE_SECURE`     | api      | `true` once served over HTTPS → session cookie gets the `Secure` flag. Login breaks over plain HTTP while `true`. |
| `SESSION_TTL_DAYS`  | api      | Session lifetime in days (default 7); active sessions slide past half-life. |
| `APP_PORT`          | compose  | Host port for the frontend (default 7777). |

Set by compose (not secrets): `DB_HOST=db`, `DB_PORT=5432`, `PORT=4000`. The api derives
Prisma's `DATABASE_URL` from the discrete variables, so nothing else is needed.

## Database

PostgreSQL 16. Six tables (schema unchanged from the legacy version — existing volumes keep
working):

| Table          | Purpose |
|----------------|---------|
| `subject`      | A tracked person: `id` (text slug), `name`, `sex`, `birth_date`. |
| `session`      | One measurement session per `(subject_id, date)`; ~30 nullable numeric columns. |
| `goal`         | Per-metric targets (one per `(subject_id, metric_key)`), shown as dashboard progress and chart goal lines. |
| `app_user`     | Logins: `username`, scrypt `password_hash`, `role`, optional `subject_id`. |
| `user_session` | Active login sessions (token stored SHA-256-hashed, expiry). |
| `audit_log`    | Append-only trail of admin actions. |

**Migrations** are owned by Prisma (`backend/prisma/migrations`). The api entrypoint runs
`prisma migrate deploy` on every start; a database created before Prisma (identical legacy
DDL) is detected and baselined automatically. To add schema changes: edit
`schema.prisma`, run `npx prisma migrate dev --name <change>` against a dev database, and
commit the generated migration folder.

Inspect the database directly:

```bash
docker compose exec db psql -U bodycomp -d bodycomp
```

Re-seed from scratch (destroys all data): `docker compose down -v && docker compose up -d --build`.

## Backups & export

Two complementary mechanisms:

**In-app export (per person).** The Log-data tab ("Registrar") has CSV / JSON download buttons backed by
`GET /subjects/:id/sessions/export?format=csv|json` (authenticated; a `user` can export
only their own data). The CSV uses flat camelCase columns
(`date,pesoKg,…,circCintura,…,pliegueTricep,…,endomorfia,…`) and round-trips through the
CSV import on the same tab (`POST /subjects/:id/sessions/import` — validated
row-by-row, applied all-or-nothing, upserting on date).

**Database backup (everything).** The export covers measurements only — logins, goals and
the audit trail live in Postgres. Snapshot the whole database with `pg_dump`:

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
enough at this scale — no sidecar container needed.

## API overview

All paths under `/api/` (nginx strips the prefix). Responses are JSON; errors are
`{ "error": "message" }` with proper status codes. Every body/param is validated with Zod.

| Method | Path                              | Auth      | Description |
|--------|-----------------------------------|-----------|-------------|
| GET    | `/health`                         | none      | `{ ok: true }` if Postgres is reachable. |
| POST   | `/auth/login`                     | none      | Log in; sets `httpOnly` session cookie. Rate-limited. |
| POST   | `/auth/logout`                    | none      | Destroy current session. |
| GET    | `/auth/me`                        | authed    | `{ username, role, subjectId }`. |
| GET    | `/auth/sessions`                  | authed    | Caller's active login sessions (device list). |
| DELETE | `/auth/sessions/others`           | authed    | Revoke every session except the current one. |
| GET    | `/subjects`                       | authed    | Subjects visible to the caller (role-scoped). |
| GET    | `/subjects/:id/sessions`          | authed*   | Sessions for a subject (own-only for `user`). |
| GET    | `/subjects/:id/sessions/export`   | authed*   | Download sessions as CSV or JSON (`?format=`). |
| PUT    | `/subjects/:id/sessions/:date`    | admin     | Upsert a session (full snapshot). |
| PATCH  | `/subjects/:id/sessions/:date`    | admin     | Partial correction — only provided fields change. |
| DELETE | `/subjects/:id/sessions/:date`    | admin     | Delete a session. |
| POST   | `/subjects/:id/sessions/import`   | admin     | Bulk CSV import (validated, all-or-nothing). |
| GET    | `/subjects/:id/goals`             | authed*   | Per-metric goal targets. |
| PUT    | `/subjects/:id/goals/:metricKey`  | admin     | Set/replace a goal (`targetValue`, optional `dueDate`). |
| DELETE | `/subjects/:id/goals/:metricKey`  | admin     | Remove a goal. |
| GET    | `/admin/audit`                    | admin     | Audit-log page (`limit/offset/action/actor/from/to`). |
| GET    | `/admin/users`                    | admin     | List logins. |
| POST   | `/admin/users`                    | admin     | Create a login (password policy enforced). |
| PUT    | `/admin/users/:id`                | admin     | Edit username/role/linked subject (last-admin protected). |
| PUT    | `/admin/users/:id/password`       | admin     | Reset password (revokes that user's sessions). |
| DELETE | `/admin/users/:id`                | admin     | Delete a login (not your own). |
| POST   | `/admin/subjects`                 | admin     | Create a person (auto-slugged id). |
| PUT    | `/admin/subjects/:id`             | admin     | Edit a person. |
| DELETE | `/admin/subjects/:id`             | admin     | Delete a person + sessions/goals/logins (transactional). |

`*` 403 for a `user` requesting a subject other than their own.

Session JSON shape (unchanged from the legacy contract):

```json
{
  "date": "2026-06-30",
  "pesoKg": 80.0, "estaturaCm": 175.0,
  "grasaPct": 19.80, "musculoPct": 43.80, "masaVisceralPct": 24.0, "masaOseaPct": 14.10,
  "circ": { "brazo": 33, "cintura": 86.5, "...": null },
  "pliegues": { "tricep": 10, "...": null },
  "diametros": { "humeral": 7.0, "femoral": 9.6, "bioestiloideo": 5.6 },
  "somatotype": { "endomorfia": 3.53, "mesomorfia": 4.79, "ectomorfia": 1.64 }
}
```

Blank fields are stored as `NULL` (never 0); `somatotype` is present only when all three
components are set.

## Authentication & authorization

- **Passwords**: salted `scrypt` (`salt:hash`, byte-compatible with the legacy backend —
  existing accounts keep working), verified with `timingSafeEqual`. Server-side policy:
  ≥ 12 chars + weak-password deny list.
- **Sessions**: 256-bit random token in an `httpOnly` + `SameSite=Lax` (+`Secure` when
  `COOKIE_SECURE=true`) cookie; only the SHA-256 hash is stored. Sliding TTL; expired rows
  purged on boot and every 6 h. Password reset revokes the user's sessions.
- **Login throttle**: 5 failures/15 min per IP+username, 30 per IP → `429` + `Retry-After`.
  Unknown usernames burn a dummy scrypt verification (no timing enumeration).
- **Roles**: `admin` (everything) and `user` (read-only, own subject). Enforced
  server-side on every route; UI gating is cosmetic.
- **CSRF**: same-origin app+API (no CORS at all) + `SameSite=Lax` + an origin check that
  rejects mutating requests whose `Origin`/`Referer` names another host.
- **CSP**: `script-src 'self'` — no eval, no external hosts, no CDNs.
- **Audit**: all admin mutations recorded in the append-only `audit_log`.

## Development workflow

Local (Node ≥ 20 required):

```bash
# backend — needs a Postgres; easiest is the compose db with a temp port mapping
cd backend && npm install
npm run dev          # tsx watch, listens on :4000

# frontend — Vite dev server, proxies /api → localhost:4000
cd frontend && npm install
npm run dev          # http://localhost:5173

# typecheck everything
(cd backend && npm run typecheck) && (cd frontend && npm run typecheck)
```

In Docker, rebuild the changed service: `docker compose up -d --build frontend` (or `api`).

> The project directory may live on a Windows/CIFS share where symlinks are not permitted —
> `npm install` will fail there. Develop from a local clone (or rely on the Docker builds,
> which install inside the image).

## Testing

```bash
cd backend  && npm test        # Vitest: auth/password, schemas, rate limiter, dates, slugs
cd frontend && npm test        # Vitest: domain math, formatting, form validation

# End-to-end (against a running stack; writes data — use a test stack, not production)
cd e2e && npm install && npx playwright install chromium
BASE_URL=http://localhost:7777 E2E_ADMIN_USER=admin E2E_ADMIN_PASS='...' npm test
```

The e2e suite covers login/logout, wrong-credential and unauthenticated-API rejection,
dashboard/history/detail rendering, logging a session end-to-end, and the users tab, on
desktop and mobile viewports.

## Production deployment

The app expects to sit **behind a reverse proxy that terminates HTTPS** — the container
speaks plain HTTP on `APP_PORT`, and session login only works over HTTPS once
`COOKIE_SECURE=true`. Any of these work; pick one:

1. **Set strong secrets** in `.env` and set `COOKIE_SECURE=true`.
2. **Bind the frontend to localhost** so only your proxy can reach it — in
   `docker-compose.yml` change the port mapping to `127.0.0.1:${APP_PORT:-7777}:80`.
3. **Put a TLS proxy in front of `http://127.0.0.1:7777`.** Common options:
   - **Caddy** — automatic Let's Encrypt certs; a two-line `Caddyfile`:
     `your.domain { reverse_proxy 127.0.0.1:7777 }`.
   - **nginx / Traefik** — reverse-proxy your hostname to `127.0.0.1:7777` with a
     Let's Encrypt certificate (e.g. via certbot or Traefik's ACME resolver).
   - **Cloudflare Tunnel** — run `cloudflared` pointed at `http://127.0.0.1:7777`; no
     inbound ports need to be opened, and you can layer Cloudflare Access in front for
     an extra auth gate.
4. **Back up the database** regularly — see [Backups & export](#backups--export). Store the
   dumps off-host; they contain password hashes.

Because the app serves no CORS and enforces same-origin on mutations, the proxy must present
the app and its `/api/` under the **same hostname** (the bundled nginx already proxies
`/api/` to the backend, so proxying the single frontend origin is enough).

## Upgrading from the legacy version

Nothing manual is required for the database:

- Keep your `.env` (same variables) and the `postgres_data` volume.
- `docker compose build && docker compose up -d` — on first api start the existing schema
  is detected and baselined against Prisma's `0_init` migration; **all data and all user
  passwords keep working**.
- The old frontend files now live under `legacy/` for reference and are not served.

See [`CHANGELOG.md`](CHANGELOG.md) for the full migration notes.

## License

Released under the [MIT License](LICENSE). Update the copyright holder in `LICENSE` to your
name/organization, or swap in a different license, before publishing if you prefer.
