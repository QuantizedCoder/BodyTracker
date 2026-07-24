/**
 * DATE column handling. Postgres DATE has no time component; Prisma maps it
 * to a JS Date at UTC midnight. These helpers keep the API contract on plain
 * `YYYY-MM-DD` strings with no timezone drift in either direction.
 */

export function toIsoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function isoDateToUtc(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a syntactically valid, real calendar date (rejects 2026-02-31). */
export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const parsed = isoDateToUtc(value);
  return !Number.isNaN(parsed.getTime()) && toIsoDate(parsed) === value;
}
