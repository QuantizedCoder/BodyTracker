# Backend API

Added so sessions logged in the **Registrar** tab are actually saved to Postgres instead of living only in the browser tab's memory. Previously the app kept everything in React state, backed by hardcoded seed data in `mock-data.js`; a page reload wiped anything you'd added or edited.

## Architecture

Three containers now, all in `docker-compose.yml`:

```
Safari (phone) → nginx :7777 → api :4000 → Postgres :5432
                      │
                      └─ serves the static app files directly (no change there)
```

- **frontend** (`nginx`) — unchanged except for one addition: `location /api/` reverse-proxies to the `api` service. The app is still served from the same `:7777` port; nothing new to open on your router/firewall.
- **api** (new, `backend/`) — a small Node.js + Express service. Not published to the host — only reachable from `frontend` over the internal Docker network as `http://api:4000`.
- **db** (`postgres:16-alpine`) — unchanged. `db/init.sql` already had the full schema and seed data sitting there unused since before this session; the API now actually reads/writes it.

`mock-data.js` no longer hardcodes `SESSIONS` — it now only holds things that are genuinely static (subject list, labels, band thresholds, the somatotype math, etc.). Session data is fetched from the API on load and after every save.

## Endpoints

All paths below are relative to `/api/` (e.g. the frontend calls `fetch('/api/subjects')`).

| Method | Path | Description |
|---|---|---|
| GET | `/health` | `{ ok: true }` if the API can reach Postgres. Used by the Docker healthcheck. |
| GET | `/subjects` | List of subjects: `[{ id, name, sex, birthDate }]`. |
| GET | `/subjects/:id/sessions` | All sessions for a subject, sorted by date ascending. Shape matches what the frontend already expects (see below). |
| PUT | `/subjects/:id/sessions/:date` | **Upsert.** Creates the session if `(subject_id, date)` doesn't exist yet, otherwise overwrites it in place. Body is the session JSON (see below). |
| DELETE | `/subjects/:id/sessions/:date` | Deletes one session. The frontend calls this when you change the date field on an entry you're editing, so the old date doesn't stick around as a duplicate. |

`:id` is a subject id such as the seeded demo `alex` or `maria` (matches `subject.id` in Postgres). `:date` is `YYYY-MM-DD`.

### Session JSON shape

Same nested shape the frontend already builds internally — the API layer maps this to/from the flat `session` table columns.

```json
{
  "date": "2026-06-30",
  "pesoKg": 80.0,
  "estaturaCm": 175.0,
  "grasaPct": 19.80,
  "musculoPct": 43.80,
  "masaVisceralPct": 24.0,
  "masaOseaPct": 14.10,
  "circ": { "brazo": 33, "brazoContraido": 35.8, "cintura": 86.5, "abdomen": 89, "cadera": 99, "musloSuperior": 58.5, "musloInferior": 54.5, "pantorrilla": 37.8 },
  "pliegues": { "tricep": 10, "bicep": 5, "subescapular": 14, "crestaIliaca": 21, "supraespinal": 12, "abdominal": 20, "muslo": 12, "pantorrilla": 7 },
  "diametros": { "humeral": 7.0, "femoral": 9.6, "bioestiloideo": 5.6 },
  "somatotype": { "endomorfia": 3.5271, "mesomorfia": 4.7938, "ectomorfia": 1.6402 }
}
```

`somatotype` is only present in the response if all three values are set in the database — matching the "optional, all-or-nothing" behavior the Registrar form already had.

**Blank fields are `null`, not `0`.** This was a real gap flagged earlier: leaving a field empty used to silently save it as zero, which then looked like a real (wrong) measurement. The API stores omitted/blank fields as SQL `NULL`, and the frontend now sends `null` for anything left blank instead of coercing it to `0`. The UI already renders `null` as "—".

One nuance worth knowing: a few *derived* dashboard numbers (IMC, Masa magra, etc.) are computed client-side from multiple raw fields. If one of those inputs is `null`, the arithmetic still treats it as `0` in that specific formula (JavaScript quirk: `null / 100` is `0`, not `null`). So the raw field you left blank will correctly show "—" in Detail, but a *computed* number that depends on it may still look like a real value skewed by that missing input. Full null-propagation through every formula would be a further change if you want it — flagging it rather than quietly leaving it half-fixed.

## Environment variables

Read from the existing `.env` file (already used by the `db` service):

```
POSTGRES_DB=bodycomp
POSTGRES_USER=bodycomp
POSTGRES_PASSWORD=<strong random value — see .env.example>
```

`docker-compose.yml` additionally sets `DB_HOST=db`, `DB_PORT=5432`, `PORT=4000` directly as compose environment (not secrets, so not in `.env`).

## Running it

Same as before — `docker compose up -d` (or `build` first if you've changed code) brings up all three services. `frontend` now waits on `api` being healthy (in addition to `db`), so a fresh `docker compose up -d` starts things in the right order automatically.

```
docker compose build
docker compose up -d
```

To inspect the data directly:
```
docker exec -it body-composition-tracker-db-1 psql -U bodycomp -d bodycomp
```

## What's *not* here

> These notes predate the auth layer and the 2026-07-04 security hardening pass — see
> `README.md` for the current state. Authentication, login rate limiting, and numeric input
> validation all exist now.

- **No migrations tool.** Schema changes mean hand-editing `db/init.sql` and recreating the `db` volume (or writing a manual `ALTER TABLE` and running it yourself) — there's no Flyway/Prisma-style migration runner.
- **`goal` table is unused.** It exists in the schema (for a future "target body fat %" feature) but nothing reads or writes it yet.
