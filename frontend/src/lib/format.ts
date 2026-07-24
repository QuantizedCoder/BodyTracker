/** Number/date display helpers — behavior pinned to the legacy app. */

import type { Language } from '@/types';

/**
 * Display numbers follow the UI language: es → decimal comma, en → decimal
 * point. Grouping is disabled so tabular values and chart labels stay
 * compact (no value in this domain exceeds a few hundred anyway).
 *
 * The locale is module state set by LanguageProvider before its children
 * render; inputs/API payloads are unaffected (always dot-decimal).
 */
let currentLocale = 'es-ES';
const formatterCache = new Map<string, Intl.NumberFormat>();

export function setFormatLocale(lang: Language): void {
  currentLocale = lang === 'es' ? 'es-ES' : 'en-US';
}

function formatter(decimals: number): Intl.NumberFormat {
  const key = `${currentLocale}:${decimals}`;
  let cached = formatterCache.get(key);
  if (!cached) {
    cached = new Intl.NumberFormat(currentLocale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      useGrouping: false,
    });
    formatterCache.set(key, cached);
  }
  return cached;
}

/** Fixed-decimal, locale-aware format; em dash for missing values. */
export function fmt(value: number | null | undefined, decimals: number): string {
  return value == null || !Number.isFinite(value) ? '—' : formatter(decimals).format(value);
}

/** 'YYYY-MM-DD' → 'DD/MM/YYYY' (the app's display convention). */
export function formatDateDisplay(isoDate: string): string {
  return isoDate.split('-').reverse().join('/');
}

/** 'YYYY-MM-DD' → 'DD/MM' for compact chart ticks. */
export function formatDateShort(isoDate: string): string {
  return isoDate.slice(5).split('-').reverse().join('/');
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

/** Position of `value` within [min, max], clamped to 0..1. */
export function normalize(value: number, min: number, max: number): number {
  return clamp01((value - min) / (max - min));
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
