# Architecture

This document records the architecture of the Body Composition Tracker in two parts:

1. **Current architecture** (post-modernization, 2026-07): the React 19 + Fastify + Prisma
   stack that lives in this repository today.
2. **The legacy architecture it replaced**, with the weaknesses and technical debt that
   motivated the rewrite — kept as the honest record of *why* each decision was made.

The prior security audit (2026-07-04) is preserved verbatim in
[`docs/security-audit-2026-07-04.md`](docs/security-audit-2026-07-04.md).

---

## 1. Current architecture

### Topology

Three Docker containers on an internal network — unchanged from the legacy deployment, so
existing operational knowledge (Cloudflare Tunnel, volume backups) carries over:

```
Internet ─► Cloudflare Tunnel ─► host:7777
                                    │
Browser ────────────────────────► nginx ── /api/* ──► api (Fastify/TS)  ──► Postgres 16
            HTTPS via tunnel      static SPA          :4000 (internal)      :5432 (internal)
                                  (built React app)
```

- **frontend** — nginx serving the *built* Vite bundle (hashed immutable assets), proxying
  `/api/` to the api container. Multi-stage image: `node:22-alpine` build → `nginx:alpine`.
- **api** — Fastify 5 + TypeScript + Prisma. Multi-stage image; runs `prisma migrate deploy`
  (with automatic baselining of pre-Prisma databases) before starting. Non-root user.
- **db** — `postgres:16-alpine`, no host port, named volume. Schema is now owned by Prisma
  migrations; `db/init.sql` remains only as historical reference.

### Backend layering

```
backend/src/
├── server.ts          # process entry: config, migrations already applied, listen
├── app.ts             # buildApp(): plugin + route registration (used by tests too)
├── config.ts          # Zod-validated environment (fail fast on bad config)
├── routes/            # route tables only — bind URL → schema → controller
├── controllers/       # HTTP layer: parse/validate (Zod), map service results/errors to statuses
├── services/          # business logic: auth, users, subjects, sessions, audit, rate limiting
├── repositories/      # all Prisma access; services never touch the ORM directly
├── schemas/           # Zod request/response schemas shared by controllers and tests
├── plugins/           # fastify plugins: auth decoration, same-origin guard, error handler
├── database/          # PrismaClient singleton
├── types/             # domain + fastify augmentation types
└── utils/             # password hashing (scrypt, legacy-compatible), dates, slugify
```

Request pipeline: `same-origin guard (mutations) → attachUser (session cookie → user) →
route schema validation (Zod) → controller → service → repository`.

Design rules:

- **Validation at the edge.** Every body/param is parsed with Zod before a controller runs.
  Numeric measurement bounds (the legacy `BOUNDS` table) are encoded in
  `schemas/session.schema.ts`, so garbage never reaches Postgres.
- **Services own invariants** (last-admin protection, role/subject coupling, audit writes,
  session revocation on password reset). Controllers only translate to HTTP.
- **Repositories own Prisma.** Swapping ORM or adding caching touches one layer.
- **Errors are typed.** Services throw `AppError` subclasses (`NotFoundError`,
  `ConflictError`, `ValidationFailedError`, `ForbiddenError`); a single error-handler plugin
  maps them to consistent `{ error }` JSON with correct status codes. Unknown errors log with
  a request id and return a generic 500.

### Authentication & authorization (unchanged semantics, new implementation)

The legacy auth design was sound and was ported, not replaced (evaluated Better Auth — see
Decision log):

- `scrypt` password hashes in the exact legacy `salt:hash` format → **existing users keep
  their passwords**.
- 256-bit random session token, stored SHA-256-hashed in `user_session`, sliding TTL
  (`SESSION_TTL_DAYS`, renewed past half-life), `httpOnly` + `SameSite=Lax` (+`Secure` when
  `COOKIE_SECURE=true`) cookie.
- Login rate limiting: 5 failures/15 min per IP+username, 30 per IP, `429` + `Retry-After`;
  unknown usernames burn a dummy scrypt verification (timing equalization).
- Roles: `admin` (all subjects, all writes, user management) and `user` (read-only,
  own subject). Every privileged route is enforced server-side; UI gating is cosmetic.
- Bootstrap admin from `ADMIN_USERNAME`/`ADMIN_PASSWORD` only when no admin exists; refuses
  weak passwords (≥ 12 chars + deny list).

### Database

PostgreSQL 16, schema unchanged (100% compatible with pre-rewrite volumes):
`subject`, `session` (one row per subject+date, ~30 nullable numeric measurement columns),
`goal` (reserved), `app_user`, `user_session`, `audit_log`.

Prisma now owns the schema:

- `prisma/schema.prisma` mirrors the legacy DDL exactly (verified against a live legacy DB).
- `prisma/migrations/0_init/` is the baseline migration. The api entrypoint runs
  `prisma migrate deploy`; if the database predates Prisma (tables exist, no
  `_prisma_migrations`), it is automatically baselined with `migrate resolve --applied 0_init`
  first. Fresh databases get the schema from the migration, then demo seed data
  (only when the database is completely empty).
- `DATE` columns are serialized as `YYYY-MM-DD` strings at the mapper layer (no timezone
  drift); `NUMERIC` columns are converted `Decimal → number` in one place
  (`sessionRecordToJson`).

### Frontend

```
frontend/src/
├── main.tsx / App.tsx     # providers (QueryClient, Theme, Language, Auth) + shell
├── pages/                 # Login, Dashboard, Detail, History, LogData (admin), Users (admin)
├── layouts/               # AppShell: desktop sidebar / mobile bottom tab bar, header
├── components/
│   ├── ui/                # shadcn-style primitives (button, card, input, select, dialog, …)
│   ├── charts/            # Recharts wrappers (trend charts, somatotype plot, gauge bars)
│   └── …                  # MetricCard, DeltaBadge, BandPill, EmptyState, ErrorState, …
├── hooks/                 # useAuth, useSubjects, useSessions, useUsers (TanStack Query)
├── contexts/              # ThemeProvider (dark/light, persisted), LanguageProvider (es/en)
├── api/                   # typed fetch client + endpoint functions (single API surface)
├── lib/                   # domain math ported from mock-data.js: derive, classify, somatotype
├── i18n/                  # es/en dictionaries (all legacy copy preserved)
├── types/                 # Subject, MeasurementSession, User, …
└── styles/                # Tailwind v4 theme (design tokens, dark mode)
```

- **State**: server state lives in TanStack Query (caching, invalidation, retries,
  loading/error states); UI state (tab, language, theme, form drafts) is local/context.
  Auth is a query on `/api/auth/me` + mutations for login/logout.
- **Forms**: React Hook Form + Zod resolvers; the measurement form shares its bounds schema
  with the backend's expectations.
- **Charts**: Recharts with a consistent token-driven palette, animated tooltips, reference
  bands, and responsive containers. The somatotype chart remains a custom SVG (it is a
  domain-specific ternary-style plot, not a standard chart type).
- **Design system**: Tailwind v4 CSS-first tokens; dark mode via `class` strategy synced to
  `prefers-color-scheme` and a manual toggle (persisted). All copy bilingual ES/EN.
- **Accessibility**: Radix primitives (dialogs, selects, tabs) give focus trapping, ARIA
  wiring and keyboard navigation; focus-visible rings on all interactive elements.

### Build, test, deploy

- `npm run dev` in `frontend/` (Vite, proxies `/api` → localhost api) and `backend/` (tsx watch).
- Vitest unit tests: backend (password utils, schemas, rate limiter, services) and frontend
  (domain math, formatting). Playwright e2e (login → dashboard → log session → history)
  against the compose stack.
- Docker: `docker compose build && docker compose up -d`. Startup order enforced via
  healthchecks. See README for operations detail.

---

## 2. Legacy architecture (what was replaced, and why)

### Summary

The pre-2026-07 application was a hand-rolled stack: the entire SPA lived in one 1,980-line
`Body Composition Tracker.dc.html` file (markup + a single 1,000+ line component class),
compiled at runtime by a bespoke 1,700-line template engine (`support.js`) into
`React.createElement` calls against vendored React 18 UMD builds. The backend was a single
Express file with five sibling modules, plain CommonJS, no types, no validation library, raw
`pg` SQL. No build step, no tests, no migration tooling.

It worked — and its *security design* was genuinely good (see the preserved audit) — but it
had reached the end of its maintainability runway.

### Weaknesses / technical debt (the motivation for this rewrite)

**Frontend**
- **God file**: one component class held every feature: auth, five tabs, three CRUD panels,
  charts, i18n, theming. Any change risked everything; no reuse, no isolation, no tests.
- **Bespoke framework risk**: `support.js` was a private template compiler using
  `new Function()` — which forced `script-src 'unsafe-eval'` into the CSP (a real security
  cost), defeated TypeScript/IDE tooling entirely, and made onboarding anyone else ~impossible.
- **Inline everything**: thousands of inline `style="…"` attributes with interpolated theme
  values; no design tokens; visual drift between screens; `style-src 'unsafe-inline'` required.
- **View-model explosion**: `renderVals()` rebuilt every derived object (all tabs, all rows,
  all handlers) on every keystroke — O(app) work per input event, plus a 40-key placeholder
  object duplicated for the logged-out state.
- **Hand-rolled charts**: fixed-viewBox SVG polylines with manual label collision heuristics;
  no axes, no zoom, poor information density on desktop.
- **No routing/deep-linking, no code splitting, no bundling** (HTML+JS shipped as authored).

**Backend**
- **No schema validation layer**: ad-hoc `if (!x) return 400` checks per route; the
  measurement bounds table was the only systematic validation.
- **No types**: the session JSON ↔ column mapping (`mappers.js`) was 30 positional
  parameters ordered by hand against a 30-column INSERT — one transposition away from silent
  data corruption.
- **Route/logic/data access mixed** in one file; audit logging manually sprinkled per route.
- **No migration tool**: schema changes required destroying the data volume or hand-run DDL.
- **No tests of any kind.**

**Operations**
- Frontend image was `COPY . /usr/share/nginx/html` — the *entire repo* (minus dockerignore
  entries) shipped into the image, with nginx deny rules as a second line of defense.
- Single-stage images; api image carried npm cache; everything ran as root.
- `Cache-Control: no-cache` on all assets (no hashed filenames → no immutable caching).
- No compression configured.

**Security concerns that the rewrite retires**
- `script-src 'unsafe-eval'` (required by the template compiler) — gone; CSP is now
  `script-src 'self'`.
- Repo-in-image exposure surface — gone; the image contains only built assets.
- Unvalidated request bodies beyond measurements — gone; Zod at every edge.

**Scalability / product concerns (unchanged by design)**
- Single api instance with in-memory login throttle; per-(subject,date) session granularity;
  no self-service signup or password recovery. All acceptable for the intended
  single-household scale and documented in TODO.md as future work.

**UX concerns addressed**
- No loading/skeleton states (blank flash on load); no empty states for new subjects; no
  toasts (inline text only); modest desktop layout (mobile CSS stretched with media queries);
  no keyboard navigation in menus; delta arrows and band pills carried no accessible labels.

### Decision log (major architectural decisions)

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | **Rewrite frontend on React 19 + Vite + TS** instead of evolving the `.dc.html` runtime | The custom compiler was the root cause of CSP `unsafe-eval`, untypeability and the god-file structure. Its author-time convenience is fully replaced by JSX. |
| 2 | **Port, don't redesign, the auth system** (no Better Auth) | The existing scrypt + hashed-session-token design passed audit; Better Auth would add a dependency, new tables, and a migration risk for zero functional gain in a household app with admin-managed accounts. Hash format kept byte-compatible so no password resets are needed. |
| 3 | **Fastify over Express** | First-class TypeScript, schema-based validation hooks, structured logging (pino), measurably lower overhead, active maintenance. |
| 4 | **Prisma with a baseline migration equal to the legacy DDL** | Gets migrations + a typed data layer without touching existing volumes: pre-Prisma databases are auto-baselined at startup; fresh ones are created from the same migration. Zero data migration. |
| 5 | **Keep the session JSON API contract byte-identical** | Lets frontend and backend be replaced independently and keeps any external consumers (curl scripts) working. Verified by contract tests. |
| 6 | **Domain math ported verbatim** (`computeDerived`, `classify`, bands, somatotype geometry) | These encode measurement methodology, not code style. They moved from `mock-data.js` to typed `frontend/src/lib/domain/` with unit tests pinning legacy behavior. |
| 7 | **TanStack Query for all server state** | Replaces ~400 lines of hand-rolled fetch/setState orchestration with declarative caching + invalidation; gives loading/error states for free. |
| 8 | **Tailwind v4 + shadcn-style components over a component library** | Design tokens + owned primitives keep the bundle small and the app's InBody-inspired identity, while Radix underneath supplies a11y. |
| 9 | **Custom SVG kept for the somatotype chart only** | It is a domain-specific somatochart (ternary projection); Recharts has no equivalent. Everything time-series moved to Recharts. |
| 10 | **nginx keeps serving + proxying** | Same-origin app+API remains the simplest correct CSRF/CORS posture (no CORS at all, origin check on mutations, `SameSite=Lax`). |

Decisions added by the v2.1 backlog sweep (2026-07-05):

| # | Decision | Rationale |
|---|----------|-----------|
| 11 | **Goal metric keys: top-level + group-prefixed strings** (`grasaPct`, `circ.cintura`, `pliegues.pantorrilla`) | Matches the frontend's metric vocabulary one-to-one (including client-derived `imc`/`masaMagraKg`, which are perfectly valid as targets), and disambiguates the two `pantorrilla`s. A new migration adds a unique index on `(subject_id, metric_key)`; `0_init` stays untouched so auto-baselining keeps working. |
| 12 | **Goal progress = first-logged-value → target** | The `goal` table has no "start value" column and adding one would need a migration plus admin ceremony. The first logged value of the metric is a natural, explainable baseline and makes the formula direction-agnostic (loss and gain goals both work). |
| 13 | **CSV import parses client-side, imports as JSON** | Avoids multipart handling on the API; the browser turns the CSV (same flat column format the export produces, so files round-trip) into validated session bodies. The server still re-validates every row and applies the batch all-or-nothing. |
| 14 | **PATCH added alongside PUT, not replacing it** | The measurement form is a full-snapshot editor, so PUT-upsert stays its write path (legacy contract). PATCH exists for single-field corrections where "absent" must differ from "clear to NULL" — the schema encodes exactly that distinction. |
| 15 | **Hand-rolled ~90-line service worker over Workbox/vite-plugin-pwa** | The offline requirement is just an app shell: network-first navigations, cache-first hashed assets, never touch `/api/`. A dependency-free worker is auditable at a glance and adds no build coupling. |
| 16 | **Locale-aware display via module-level `Intl.NumberFormat` state** | One `fmt()` call site serves the whole app; the language provider flips the locale before first paint. Inputs and API payloads deliberately stay dot-decimal — only *display* is localized. |

