# Changelog

## 2.3.0 — 2026-07-23 · Header identity, admin lockdown

- **Header**: the top bar and sidebar now show the linked record's full name
  (e.g. "Alex Demo") instead of the login username. The username is
  never displayed in the app chrome anymore (`AppShell.tsx`).
- **Removed**: the active-sessions / device-list feature ("how many times
  logged in, how many devices") end to end — header button, `DevicesDialog`,
  `useLoginSessions` hook, `GET /auth/sessions` and
  `DELETE /auth/sessions/others` endpoints, the underlying repository
  methods, related i18n strings, and its e2e test. Login sessions are still
  stored/expired as before; there's just no UI to list or revoke them.
- **Admin panel**: creating or editing a user can no longer set role to
  `admin` — the role picker was removed from both the create-user and
  edit-user forms. Enforced server-side too: `POST /admin/users` rejects
  `role: 'admin'`, and updates can no longer promote a user to admin. The
  single admin account remains bootstrapped solely from
  `ADMIN_USERNAME`/`ADMIN_PASSWORD` in `.env`.
- **Process**: added `CLAUDE.md` with a standing rule to log all future
  changes here automatically, without being asked.
- **Header**: removed the page-title `<h1>` under the top bar — it always
  duplicated the subject name now shown next to the theme/logout controls.
  The `title` prop was dropped from `AppShell` end to end, along with the
  now-unused `title`/`selectedSubject` computation in `App.tsx`.

## 2.2.0 — 2026-07-06 · 3D body dashboard

- **Dashboard redesign**: the Panel tab now centers on the measurement-driven 3D
  mannequin (see `BODY3D-INTEGRATION.md`) instead of the hero ring. The viewer
  fills the left column with floating measurement chips (arm, waist, abdomen,
  hip, upper thigh, calf) showing the latest tape values and deltas vs. the
  previous session; the somatotype graph and Goals card stack on the right.
- **Removed**: hero ring, the gauge-bar card (% fat / % muscle / visceral) and
  the Peso / IMC / Masa magra stat cards (`HeroRing`, `GaugeBar`, `StatCard`
  components deleted). Those numbers remain on the Detail and History tabs.
- **Assets**: `body3d.js` + vendored Three.js r160 served from `public/`
  (same-origin, CSP-safe, no bundler involvement; also precached by the
  service worker for offline use). The viewer follows the app's light/dark
  theme and ES/EN language.
- **Users tab**: the activity-log section is no longer rendered (too
  dev-oriented for end customers; `AuditLogSection` and the `/admin/audit`
  API remain in place, so re-adding the component to `UsersPage` restores it).
- **Users tab**: the "Registros" section is now a searchable dropdown (same
  pattern as the header's person switcher) instead of a flat vertical list —
  pick a record to see its details with edit/delete; scales to any number of
  records without eating the page.

## 2.1.0 — 2026-07-05 · Backlog sweep

Implements every open item from the v2.0 TODO backlog (except the two that are
explicitly conditional: distributed rate limiting and `style-src` tightening).
No breaking changes; the API contract of v2.0 is a strict subset of v2.1's.

### Goals (the reserved `goal` table is now live)

- **API**: `GET /subjects/:id/goals` (authed, own-subject for `user`),
  `PUT /subjects/:id/goals/:metricKey`, `DELETE /subjects/:id/goals/:metricKey` (admin).
  Metric vocabulary: top-level keys (`pesoKg`, `grasaPct`, …, including client-derived
  `imc` / `masaMagraKg`) and group-prefixed keys (`circ.cintura`, `pliegues.tricep`, …) so
  the two `pantorrilla`s can't collide. Targets validated against the measurement
  plausibility bounds.
- **Migration `20260705000001_goal_unique_subject_metric`**: unique index on
  `(subject_id, metric_key)` — one goal per metric per person; upsert semantics.
  (The table was reserved-but-empty, so the index applies safely to existing volumes;
  `0_init` remains untouched and the auto-baseline path is unchanged — verified against a
  database created from the legacy `init.sql`.)
- **Dashboard**: a Goals card with per-goal progress bars (baseline = first logged value,
  target = 100%; direction-agnostic, so fat-loss and muscle-gain goals both work), due
  dates, and admin add/edit/delete dialogs.
- **History**: dashed goal reference lines (with value label) on the matching trend charts.

### Export / import / backup

- `GET /subjects/:id/sessions/export?format=csv|json` — authenticated download
  (`Content-Disposition: attachment`); users can export their own data, admins anyone's.
  CSV uses flat camelCase columns (`date,pesoKg,…,circCintura,…,endomorfia`).
- `POST /subjects/:id/sessions/import` (admin) — bulk import in the same column format
  (CSV parsed client-side): every row validated with the full session schema, duplicate
  dates rejected, applied **all-or-nothing** in one transaction, upserting on date.
- Log-data tab ("Registrar"): CSV/JSON export buttons + "Import CSV" dialog, so the
  history can be maintained as a file. Downloads fetch in-page and use the iOS share
  sheet in standalone mode (a plain download link navigates an installed PWA to a
  dead-end file view).
- README gained a "Backups & export" section with a `pg_dump`/`pg_restore` recipe.

### API refinements

- `PATCH /subjects/:id/sessions/:date` (admin): partial corrections — only provided fields
  change, absent fields stay untouched, explicit `null`/`''` clears to SQL `NULL`; 404 for
  a date with no session; empty patches rejected. Removes the read-modify-write clobber
  risk of the PUT snapshot path when two admins edit concurrently.
- `GET /admin/audit`: filtered, paged view over the append-only audit log
  (`limit`/`offset`/`action` prefix/`actor` substring/`from`/`to` date range).
- `GET /auth/sessions` + `DELETE /auth/sessions/others`: the caller's active login
  sessions and a "log out other devices" action.
- New audit actions: `session.patch`, `session.import`, `goal.upsert`, `goal.delete`.

### Frontend

- **Audit log viewer** on the Users tab: action/actor/date filters, tone-coded action
  badges, load-more paging.
- **Password strength meter** (four segments + label) under both password inputs in the
  Users tab; mirrors the server policy floor (≥ 12 chars + deny list) and never overrules
  it.
- **Active-sessions dialog** in the header (all roles): session list with "this device"
  marker and one-click revoke-others.
- **Locale-aware numbers**: all displayed values follow the UI language via
  `Intl.NumberFormat` (Spanish `79,5` / English `79.5`, no grouping); form inputs and API
  payloads remain dot-decimal. Band-range rows on the Detail tab included.
- **Service worker offline shell** (`public/sw.js`, registered in production only):
  network-first navigations with the cached shell as offline fallback, cache-first for
  hashed `/assets/`, `/api/` never cached. Completes the PWA install experience.
- Bug fix: `Button asChild` rendered an array into Radix `Slot` (crashed the Detail tab's
  new export links); `asChild` now passes the single child through untouched.

### nginx

- Fixed a pre-existing CSP gap: the inline theme-before-first-paint script in `index.html`
  was silently blocked by `script-src 'self'` (dark-mode flash on every production load).
  Its SHA-256 hash is now allowed; recompute command documented in `nginx.conf`.

### Testing / CI

- Backend vitest: 27 → 46 tests (CSV serialization, PATCH schema semantics, goal
  schema/bounds). Frontend vitest: 21 → 40 tests (locale formatting, password scoring, CSV
  parsing, goal value/progress math).
- Playwright: 9 → 16 scenarios × desktop + mobile (export links, CSV import dialog, goal
  create → progress → chart line → delete, audit panel + filters, strength meter, device
  list revoke, offline shell). Full suite green against the compose stack.
- **CI added**: `.github/workflows/ci.yml` — backend job (typecheck + tests), frontend job
  (typecheck + tests + build), e2e job (compose stack + Playwright, report artifact on
  failure).

## 2.0.0 — 2026-07-05 · Full modernization

A complete, non-destructive rewrite of both tiers to production-quality tooling while
preserving every feature, the entire API contract, and the database (existing volumes and
passwords keep working untouched). The legacy frontend is preserved under `legacy/`.

### Frontend — rewritten

- **React 19 + TypeScript + Vite** replaces the single-file `.dc.html` app and its bespoke
  runtime template compiler (`support.js`). The compiler required CSP `script-src
  'unsafe-eval'`; the CSP is now `script-src 'self'`.
- **Tailwind CSS 4** design tokens (semantic roles, light/dark) replace ~2,000 inline style
  attributes. shadcn-style component primitives (button, card, input, select, dialog,
  popover, badge, skeleton, segmented control) built on **Radix** for focus management,
  ARIA wiring and keyboard navigation. **Lucide** icons, **Framer Motion** micro-animations
  (hero ring, gauges, expanding rows, tab transitions), **sonner** toasts.
- **TanStack Query** owns all server state (caching, invalidation, retries); hand-rolled
  fetch/setState orchestration is gone. **React Hook Form + Zod** drive the measurement
  form with inline bounds validation (same bounds table as the API).
- **Recharts** trend charts replace hand-built SVG polylines: crosshair + tooltip, clean
  axes, hairline grid, selective direct labels (min / max / latest), responsive.
  Chart behavior change: a metric with *some* missing values now still charts its
  available points (the legacy app hid the whole chart); the somatotype stays on the
  dashboard's custom somatochart (a domain-specific plot Recharts has no equivalent for).
- **Loading skeletons, empty states, error states with retry, and toasts** everywhere;
  the legacy app had none.
- Proper desktop layout (sidebar navigation, multi-column grids) alongside the phone-first
  layout; PWA manifest added; theme/language persisted and applied before first paint.
- Route-level code splitting: recharts loads only when the History tab is opened.
- Bug fixes over legacy behavior (documented, intentional):
  - Derived metrics now null-propagate — a missing input renders "—" instead of silently
    computing with `0` (the "null propagation gap" in the legacy known-limitations list).
  - The new-session date defaults to *today* (legacy hardcoded `2026-07-02`).
  - Duplicate-date warning when a new entry would overwrite an existing session.

### Backend — rewritten

- **Fastify 5 + TypeScript** replaces Express 4 + CommonJS. Layered architecture:
  `routes → controllers → services → repositories`, with typed `AppError`s mapped centrally
  to consistent `{ error }` responses, and pino structured logging.
- **Zod validation on every route** (bodies, params), including the legacy measurement
  plausibility bounds and real-calendar-date checking (a malformed date is now a clean 400,
  never a Postgres error).
- **Prisma ORM + migrations** replace raw SQL and the 30-positional-parameter upsert.
  `prisma/migrations/0_init` is byte-equivalent to the legacy `db/init.sql` DDL; the
  entrypoint auto-baselines pre-Prisma databases (`migrate resolve --applied 0_init`) and
  then runs `migrate deploy`. Demo seed runs only on a completely empty database.
- **Auth ported, not replaced** (evaluated Better Auth; rejected — no functional gain for
  admin-managed household accounts, real migration risk): identical scrypt `salt:hash`
  format, hashed session tokens, sliding TTL, login rate limiting, timing-equalized
  unknown-username handling, bootstrap-admin with password policy, same-origin mutation
  guard, append-only audit log. Verified by unit tests against the legacy algorithm.
- **API contract byte-compatible**: same routes, same JSON shapes (dates as `YYYY-MM-DD`
  strings, blank → `null`, `somatotype` only when complete), same status codes and error
  messages (last-admin guard, self-delete guard, slug collision suffixes, 409/400 mapping).

### Database

- Schema unchanged. Ownership moved from `db/init.sql` (kept as reference) to Prisma
  migrations; the Postgres init-script mount was removed from compose (the entrypoint
  handles both fresh and existing volumes).

### Docker / nginx

- **Multi-stage builds** for both images. The frontend image now contains only `dist/`
  (the legacy image shipped the whole repository and relied on nginx deny rules); the api
  image is production-deps-only and runs as the non-root `node` user.
- Healthchecks on all three services (fixed to IPv4 `127.0.0.1` — `localhost` resolves to
  `::1` in the containers while the servers bind IPv4); startup order enforced through
  `depends_on: service_healthy`.
- nginx: gzip enabled; hashed `/assets/` cached `immutable` for a year; `index.html`
  no-cache; SPA fallback (`try_files … /index.html`); CSP tightened (`script-src 'self'`,
  no eval); `X-Frame-Options` added; `/api/` responses `no-store`.
- `APP_PORT` variable for the published port (default 7777).

### Testing (new — there were no tests)

- **Vitest (backend)**: password hashing incl. legacy-hash compatibility, password policy,
  session-token generation, measurement schema bounds/coercion/null semantics, rate-limiter
  windows and lockouts, date validation, slug generation — 27 tests.
- **Vitest (frontend)**: derivation formulas pinned to seed-data values, age math, band
  classification edges, delta direction/tone logic, somatotype projection and
  interpretation, formatting, form field validation — 21 tests.
- **Playwright (e2e)**: auth (login/logout, wrong credentials, unauthenticated API
  rejection), dashboard/history/detail rendering, logging a session end-to-end, users tab,
  language toggle — 9 scenarios × desktop + mobile viewports.
- Full-stack verification performed against both a fresh database **and** a database
  created by the legacy `init.sql` (baseline path: data and logins preserved).

### Docs

- `README.md` rewritten for the new stack; `ARCHITECTURE.md` (current architecture, legacy
  weaknesses, decision log) and `TODO.md` (updated backlog) added; the 2026-07-04 security
  audit preserved verbatim in `docs/security-audit-2026-07-04.md`.

### Removed / relocated

- `Body Composition Tracker.dc.html`, `support.js`, `mock-data.js`, `vendor/` (React UMD
  builds), root `Dockerfile`/`nginx.conf` → moved to `legacy/`.
- `API.md` → `docs/legacy-api-notes.md`; audit `TODO.md` → `docs/security-audit-2026-07-04.md`.
- Express, `cors` (already unused), and the runtime template engine are gone.

---

## 1.x — legacy

The original hand-rolled stack: single-file declarative-component frontend compiled at
runtime, Express backend, raw SQL, no build step, no tests. Security hardening history is
recorded in `docs/security-audit-2026-07-04.md`.
