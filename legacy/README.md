# Legacy frontend (pre-2026-07)

The original application: a single-file declarative-component SPA
(`Body Composition Tracker.dc.html`) compiled at runtime by a bespoke template engine
(`support.js`) against vendored React 18 UMD builds, plus the static reference data module
(`mock-data.js`) and the old single-stage `Dockerfile`/`nginx.conf`.

Kept for reference only — nothing in this folder is built, served, or included in any
Docker image. The replacement lives in `../frontend` (React 19 + TypeScript + Vite); the
domain math from `mock-data.js` was ported verbatim to `../frontend/src/lib/domain/` with
unit tests pinning its behavior. See `../CHANGELOG.md` for the full migration notes.
