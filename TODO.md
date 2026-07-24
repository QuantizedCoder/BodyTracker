# TODO — Improvement backlog

Status after the 2026-07 modernization (v2.0) and the 2026-07-05 backlog sweep (v2.1).
Items marked ✅ are done; open items are honest future work, not regressions. The original
2026-07-04 security audit (all findings remediated) is preserved in
[`docs/security-audit-2026-07-04.md`](docs/security-audit-2026-07-04.md).

## Critical

- ✅ ~~Retire the custom `.dc.html` template runtime (`new Function()` → CSP `unsafe-eval`)~~
  — replaced by a compiled React 19 + Vite bundle; CSP is now `script-src 'self'` plus the
  hash of the single inline theme snippet.
- ✅ ~~Stop shipping the whole repository inside the nginx image~~ — multi-stage build ships
  only `dist/`.
- ✅ ~~No input validation layer on the API~~ — Zod schemas on every route (body, params,
  querystring), including the measurement bounds table.
- (operator) Rotate `POSTGRES_PASSWORD` / `ADMIN_PASSWORD` if any pre-hardening value ever
  ran in production, and keep `COOKIE_SECURE=true` behind the tunnel. Unchanged advice from
  the original audit.

## High

- ✅ ~~No tests~~ — Vitest unit suites (backend + frontend) and Playwright e2e.
- ✅ ~~No migration tooling~~ — Prisma migrations with automatic baselining of pre-Prisma
  databases.
- ✅ ~~Untyped 30-column positional SQL mapping~~ — typed Prisma model + one mapper module
  with contract tests.
- ✅ ~~No loading/empty/error states~~ — skeletons, empty states, error banners and toasts
  throughout.
- ✅ ~~Backup/export~~ — authenticated CSV/JSON export endpoint + download buttons on the
  Log-data tab; `pg_dump` backup recipe documented in the README ("Backups & export").
- ✅ ~~CI pipeline~~ — GitHub Actions (`.github/workflows/ci.yml`): typecheck + vitest for
  both tiers, frontend build, and Playwright against the compose stack.

## Medium

- ✅ ~~Goals feature~~ — the `goal` table is live: per-metric targets
  (`PUT/DELETE /subjects/:id/goals/:metricKey`, unique per subject+metric), a dashboard
  progress card (baseline → target, direction-agnostic), and dashed goal lines on the
  history charts.
- ✅ ~~Session-write PATCH semantics~~ — `PATCH /subjects/:id/sessions/:date` updates only
  the provided fields (absent ≠ null), for single-field corrections without clobber risk.
- ✅ ~~Audit log UI~~ — read-only "Activity log" panel on the Users tab with action/actor/
  date-range filters and paging, backed by `GET /admin/audit`.
- ✅ ~~Password strength meter~~ — four-segment meter under both password inputs in the
  Users tab (server policy of ≥ 12 chars + deny list is still the authority).
- **Rate limiter**: still in-memory/single-instance (fine at this scale). If the api is ever
  replicated, move counters to Postgres or Redis.

## Low

- ✅ ~~PWA service worker~~ — hand-rolled offline shell (`frontend/public/sw.js`):
  network-first navigations with cached fallback, cache-first hashed assets, `/api/` never
  cached.
- ✅ ~~Per-metric goal lines on history charts~~ — shipped with the Goals feature.
- ✅ ~~CSV import~~ — admin-only bulk import on the Log-data tab; same column format as the
  CSV export (round-trips), validated row-by-row, applied all-or-nothing.
- ✅ ~~Locale-aware number formatting~~ — display numbers follow the UI language
  (es → `79,5`, en → `79.5`) via `Intl.NumberFormat`; inputs and API payloads stay
  dot-decimal.
- ✅ ~~Session device list~~ — "Active sessions" dialog in the header with a
  "log out other devices" action (`GET /auth/sessions`, `DELETE /auth/sessions/others`).
- **`style-src` tightening**: Recharts/Radix rely on inline style attributes;
  revisit CSP `style-src 'unsafe-inline'` if/when nonce-based styles become practical.
- **Session device metadata**: the device list shows created/expiry times only; storing a
  user-agent summary and rough IP at login would make the entries recognizable (needs a
  `user_session` migration).
- **Goal notifications**: nothing announces a reached/overdue goal beyond the dashboard
  card; a toast on reach (or due-date highlight) would close the loop.
