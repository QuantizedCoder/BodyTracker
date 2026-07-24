# Security Audit — Findings & Remediation Backlog

**Application:** Body Composition Tracker
**Audit date:** 2026-07-04
**Scope:** Frontend (`*.dc.html`, `support.js`, `mock-data.js`), backend (`backend/src/*`),
database schema (`db/init.sql`), Docker/compose/nginx configuration.

**Overall:** The application is architecturally solid — parameterized SQL, salted `scrypt`
password hashing, hashed session tokens, `httpOnly`/`SameSite=Lax` cookies, and **server-side
authorization enforced on every privileged route** (frontend gating is cosmetic only). No SQL
injection, no IDOR, and no admin-panel authorization bypass were found. The findings below are
predominantly **deployment / configuration hardening** issues whose severity rises sharply if
the app is exposed beyond a trusted LAN.

Legend — Effort: S ≤ 1h · M ≤ half-day · L ≥ 1 day. Priority: P1 (do first) … P4 (nice to have).

---

## Remediation log — 2026-07-04

The findings below are kept verbatim as the audit record. Current status:

| Finding | Status | What was done |
|---|---|---|
| C-1 | ✅ Fixed (code) / ⚠️ operator action left | `.env.example` added with placeholders; `ensureBootstrapAdmin()` now **refuses** passwords < 12 chars or known-weak values. **Still to do by operator: set a strong `ADMIN_PASSWORD` in `.env` (current `admin` value will be rejected at bootstrap) and rotate `POSTGRES_PASSWORD` if the old `changeme` ever ran.** |
| H-1 | ✅ Fixed | `db` host port mapping removed (internal-only; a commented `127.0.0.1` mapping documents the maintenance option). `frontend` now binds `127.0.0.1:7777` — reach it via the Cloudflare Tunnel. |
| H-2 | ✅ Fixed | TLS terminates at the Cloudflare Tunnel. Cookie `Secure` is driven by `COOKIE_SECURE` in `.env` (set `true` once behind the tunnel). Session TTL now 7 days (configurable `SESSION_TTL_DAYS`) with sliding renewal. |
| H-3 | ✅ Fixed | Dependency-free in-memory limiter on `/auth/login`: 5 failures / 15 min per IP+username, 30 / 15 min per IP, 429 + `Retry-After`, lockouts logged. |
| M-1 | ✅ Fixed | Server-side policy (≥ 12 chars + weak-password deny list) on user creation, password reset, and bootstrap; surfaced in the UI (hint + bilingual error). |
| M-2 | ✅ Fixed | `backend/`, `db/`, `*.md`, dotfiles etc. excluded via `.dockerignore`; nginx additionally denies `/backend/`, dotfiles, and `*.md/sql/yml` outright. |
| M-3 | ✅ Fixed | `cors()` removed entirely (same-origin app); `cors` dependency dropped. |
| M-4 | ✅ Fixed | Mutating requests with a browser `Origin`/`Referer` from a different host are rejected (403), on top of `SameSite=Lax`. |
| L-1 | ✅ Fixed | React/ReactDOM 18.3.1 vendored in `vendor/` (SRI-verified against the published hashes); CSP header added (`script-src 'self' 'unsafe-eval'`, no external hosts). |
| L-2 | ✅ Fixed | Unknown usernames burn a dummy `scrypt` verification to equalize login timing. |
| L-3 | ✅ Fixed | `/health` failures return a generic `503 { ok:false }`; detail goes to the server log. |
| L-4 | ✅ Fixed | Session writes validate every numeric field (finite + per-group plausible bounds) and return `400` instead of a Postgres 500. |
| L-5 | ✅ Fixed | Demoting the last remaining admin is refused (400). |
| L-6 | ✅ Fixed | Expired sessions purged on API boot and every 6 h. |
| L-7 | ✅ Fixed | Append-only `audit_log` table; all admin mutations (users, subjects, sessions, password resets) are recorded with actor/action/target. |

Also done alongside the audit items: seed data replaced with fictional demo subjects
(Alex/Maria mock data) — re-seed with `docker compose down -v && docker compose up -d --build`.

> Schema changed (`audit_log` table + new seed data): an existing `postgres_data` volume
> won't pick either up until the volume is recreated (`docker compose down -v`, destroys data).

---

## CRITICAL

### C-1 — Default & committed credentials (`admin` / `admin`, DB `changeme`)
- **Description:** `.env` ships `POSTGRES_PASSWORD=changeme` and bootstrap `ADMIN_USERNAME=admin`
  / `ADMIN_PASSWORD=admin`. On first boot `ensureBootstrapAdmin()` creates an `admin`/`admin`
  login. If deployed unchanged, anyone who reaches the app is a full admin, and anyone who
  reaches Postgres has `bodycomp`/`changeme`.
- **Risk:** Complete compromise of all user and measurement data; full admin takeover;
  direct database read/write.
- **Affected files:** `.env`, `backend/src/auth.js` (`ensureBootstrapAdmin`),
  `docker-compose.yml` (`db` service).
- **Recommended fix:** Ship `.env.example` with placeholders instead of real defaults; require
  operator to set strong values before first boot. Consider refusing to bootstrap when
  `ADMIN_PASSWORD` equals a known-weak value. Document credential rotation (already added to
  README). Rotate immediately on any existing deployment.
- **Effort:** S · **Priority:** P1

---

## HIGH

### H-1 — PostgreSQL published to the host / LAN (`5433:5432`)
- **Description:** The `db` service maps `5433:5432` to the host. The database is reachable from
  any machine that can reach the docker host, authenticating with the (default) `changeme`
  password. The API reaches Postgres over the internal docker network and does **not** need
  this mapping.
- **Risk:** Direct database exfiltration / tampering bypassing all application authorization,
  especially combined with C-1.
- **Affected files:** `docker-compose.yml` (`db.ports`).
- **Recommended fix:** Remove the `ports:` mapping from the `db` service (keep it internal-only).
  If host access is genuinely needed for maintenance, bind to `127.0.0.1:5433:5432` and use a
  strong password.
- **Effort:** S · **Priority:** P1

### H-2 — No TLS; session cookie lacks `Secure`; long-lived sessions
- **Description:** The app is served over plaintext HTTP. `SESSION_COOKIE_OPTS` sets `httpOnly`
  and `SameSite=Lax` but not `Secure`. Session TTL is 30 days with no rotation or idle timeout.
- **Risk:** Session tokens and credentials are sniffable on the network; a captured cookie is
  valid for up to a month. Low risk on a switched trusted LAN, high risk if exposed or on shared
  Wi-Fi.
- **Affected files:** `backend/src/server.js` (`SESSION_COOKIE_OPTS`),
  `backend/src/auth.js` (`SESSION_TTL_MS`), deployment (no TLS terminator).
- **Recommended fix:** Terminate TLS in front of the app (reverse proxy / tunnel). Set the
  cookie `Secure` once HTTPS is present (ideally driven by an env flag). Consider a shorter TTL
  and/or sliding expiration.
- **Effort:** M · **Priority:** P1

### H-3 — No rate limiting / lockout on `/auth/login`
- **Description:** `POST /auth/login` has no throttling, lockout, or backoff. `scrypt` slows each
  attempt but does not prevent sustained online brute-force or credential stuffing.
- **Risk:** Password guessing against known/weak accounts, especially the default `admin`.
- **Affected files:** `backend/src/server.js` (`/auth/login`).
- **Recommended fix:** Add per-IP and per-username rate limiting (e.g. `express-rate-limit`) and
  exponential backoff / temporary lockout after repeated failures. Log repeated failures.
- **Effort:** M · **Priority:** P2

---

## MEDIUM

### M-1 — No password policy on user creation / reset
- **Description:** `POST /admin/users` and `PUT /admin/users/:id/password` accept any non-empty
  password (a single character is allowed).
- **Risk:** Weak account passwords undermine H-3 and the overall auth strength.
- **Affected files:** `backend/src/server.js` (`createUser`, password reset route).
- **Recommended fix:** Enforce a minimum length (e.g. ≥ 12) and basic complexity/length server-side;
  surface the rule in the UI.
- **Effort:** S · **Priority:** P2

### M-2 — Backend source code served by nginx
- **Description:** The frontend `Dockerfile` runs `COPY . /usr/share/nginx/html`, and the root
  `.dockerignore` excludes `.env`, `db/`, and the compose file but **not** `backend/`. As a
  result `backend/src/server.js`, `auth.js`, etc. and `API.md` are downloadable at
  `http://<host>:7777/backend/src/...`.
- **Risk:** Information disclosure — reveals full backend logic, routes, and auth mechanics,
  aiding an attacker. (No secrets are in source; `.env` is correctly excluded.)
- **Affected files:** `.dockerignore`, `Dockerfile`, `nginx.conf`.
- **Recommended fix:** Add `backend/`, `API.md`, `README.md`, `TODO.md`, and `*.md` to the
  frontend `.dockerignore`, and/or restructure so only the intended static assets are copied.
  Optionally block dot/other paths in nginx.
- **Effort:** S · **Priority:** P2

### M-3 — Wildcard CORS enabled
- **Description:** `app.use(cors())` reflects `Access-Control-Allow-Origin: *` for all routes.
- **Risk:** Low in the current design (cookies are `same-origin` + `SameSite=Lax`, and `*`
  disallows credentialed CORS), but it is unnecessary attack surface and a footgun if the auth
  model ever changes (e.g. token in header).
- **Affected files:** `backend/src/server.js` (`app.use(cors())`).
- **Recommended fix:** Since the frontend and API are same-origin (via the nginx proxy), remove
  CORS entirely, or restrict it to the known origin.
- **Effort:** S · **Priority:** P3

### M-4 — No CSRF defense beyond `SameSite=Lax`
- **Description:** State-changing routes rely solely on the `SameSite=Lax` cookie for CSRF
  protection; there is no CSRF token or origin check.
- **Risk:** `SameSite=Lax` blocks cross-site `POST`/`fetch` cookies, so practical CSRF risk is
  low today. It becomes real if the cookie policy is ever loosened to `None`, or against older
  browsers.
- **Affected files:** `backend/src/server.js` (all mutating routes).
- **Recommended fix:** Optionally add an `Origin`/`Referer` allowlist check on mutating requests
  as defense-in-depth. Keep `SameSite=Lax` (or `Strict`).
- **Effort:** M · **Priority:** P3

---

## LOW

### L-1 — Runtime dependency on external CDN (unpkg) for React
- **Description:** `support.js` loads `react@18.3.1` / `react-dom@18.3.1` from `unpkg.com` at
  runtime. SRI hashes are set (mitigating tampering), but the app breaks without outbound
  internet, and there is no CSP restricting script sources.
- **Risk:** Availability (offline LAN) and supply-chain exposure (mitigated by SRI). No CSP means
  no second layer if SRI is ever removed.
- **Affected files:** `support.js` (`REACT_URL`, `REACT_DOM_URL`), `nginx.conf` (no CSP).
- **Recommended fix:** Vendor React/ReactDOM locally and serve them from the frontend image; add
  a `Content-Security-Policy` header scoped to self.
- **Effort:** M · **Priority:** P3

### L-2 — Username enumeration via login timing
- **Description:** For a non-existent username, `verifyPassword` is never called (fast return);
  for an existing username, `scrypt` runs (slow). The timing difference can distinguish valid
  usernames. Error messages are correctly generic.
- **Risk:** Aids targeted brute-force by confirming which usernames exist.
- **Affected files:** `backend/src/server.js` (`/auth/login`).
- **Recommended fix:** Perform a dummy `scrypt` verification against a constant hash when the
  user is not found, to equalize response time.
- **Effort:** S · **Priority:** P4

### L-3 — `/health` discloses database error detail
- **Description:** On failure, `GET /health` returns `{ ok:false, error: e.message }`, which may
  include Postgres connection detail. The route is unauthenticated.
- **Risk:** Minor information disclosure about internal infrastructure.
- **Affected files:** `backend/src/server.js` (`/health`).
- **Recommended fix:** Return a generic `503` body without `e.message`; log detail server-side.
- **Effort:** S · **Priority:** P4

### L-4 — No numeric range/type validation on session writes
- **Description:** `sessionToParams` coerces inputs with `Number(...)` but does not validate
  ranges or reject `NaN`. Out-of-range or nonsensical measurements are accepted (subject to
  column precision limits, which may raise a 500 rather than a clean 400).
- **Risk:** Data integrity, not a direct security breach. Admin-only route reduces exposure.
- **Affected files:** `backend/src/mappers.js` (`sessionToParams`),
  `backend/src/server.js` (upsert route).
- **Recommended fix:** Validate that provided values are finite numbers within plausible bounds;
  return `400` on violation.
- **Effort:** M · **Priority:** P4

### L-5 — Admin self-lockout via role change
- **Description:** `PUT /admin/users/:id` prevents nothing when an admin demotes themselves (or
  the last admin) to `user`. `DELETE` blocks deleting your own account, but role editing has no
  equivalent guard.
- **Risk:** Operational — an admin could remove the last admin path, requiring DB-level recovery.
  Not an external attack.
- **Affected files:** `backend/src/server.js` (`PUT /admin/users/:id`).
- **Recommended fix:** Refuse to demote the last remaining admin (and/or your own account).
- **Effort:** S · **Priority:** P4

### L-6 — Expired session rows are never purged
- **Description:** `user_session` rows are only deleted on logout / password reset / user delete;
  expired-but-not-logged-out rows accumulate (they are correctly ignored at auth time via
  `expires_at > now()`).
- **Risk:** Table growth only; no direct security impact.
- **Affected files:** `backend/src/auth.js`, schema.
- **Recommended fix:** Periodically `DELETE FROM user_session WHERE expires_at < now()`
  (cron/interval).
- **Effort:** S · **Priority:** P4

### L-7 — No audit logging of administrative actions
- **Description:** User/subject creation, edits, deletions, and password resets are not recorded.
- **Risk:** No forensic trail for a tool handling personal/health-adjacent data.
- **Affected files:** `backend/src/server.js` (all `/admin/*` routes).
- **Recommended fix:** Add an append-only audit log (actor, action, target, timestamp).
- **Effort:** M · **Priority:** P4

---

## Confirmed NON-issues (checked, no action needed)

- **SQL injection** — every query is parameterized; no string interpolation of user input.
- **IDOR / broken access control** — `GET /subjects/:id/sessions` enforces own-subject scoping
  for `user`; `GET /subjects` filters by role; all writes and `/admin/*` require `admin`.
- **Admin panel authorization** — the frontend `isAdmin` flag is display-only; the backend
  independently enforces `requireAdmin` on every admin route. No forced-browsing or hidden-
  endpoint bypass.
- **Password storage** — salted `scrypt`, compared with `timingSafeEqual`.
- **Session tokens** — 256-bit random, stored SHA-256-hashed (raw token never persisted).
- **XSS** — templating compiles to `React.createElement`, so interpolated text is auto-escaped.
- **Secrets in the frontend image** — `.env` and `db/` are excluded via `.dockerignore`.
