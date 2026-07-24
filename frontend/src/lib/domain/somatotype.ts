import type { Language, MeasurementSession } from '@/types';

/**
 * Somatotype geometry and plain-language interpretation — ported verbatim
 * from the legacy app.
 */

/** Projects an endo/meso/ecto triplet onto the 2D somatochart plane. */
export function somatoPoint(s: MeasurementSession): { x: number; y: number } | null {
  if (!s.somatotype) return null;
  const { endomorfia: e, mesomorfia: m, ectomorfia: c } = s.somatotype;
  return { x: c - e, y: 2 * m - (e + c) };
}

const SOMATO_TRAIT: Record<Language, Record<'meso' | 'endo' | 'ecto', string>> = {
  es: {
    meso: 'una tendencia natural hacia el músculo, con una constitución fuerte y atlética',
    endo: 'una tendencia natural a acumular más grasa corporal, con una constitución más suave y redondeada',
    ecto: 'una tendencia natural a mantenerte delgado, con huesos ligeros y dificultad para subir de peso',
  },
  en: {
    meso: 'a natural tendency toward muscle, with a strong, athletic build',
    endo: 'a natural tendency to store more body fat, with a softer, rounder build',
    ecto: 'a natural tendency to stay lean, with a light bone structure and a hard time gaining weight',
  },
};

const SOMATO_PAIR: Record<Language, Record<string, string>> = {
  es: {
    'meso-endo': 'una constitución fuerte, con tendencia tanto al músculo como a acumular grasa con facilidad',
    'meso-ecto': 'una constitución delgada pero musculosa — atlética y esbelta a la vez',
    'endo-ecto': 'una constitución de huesos ligeros y delgada, con cierta tendencia a acumular grasa',
  },
  en: {
    'meso-endo': 'a strong build, with a tendency toward both muscle and storing fat easily',
    'meso-ecto': 'a lean but muscular build — athletic and slender at once',
    'endo-ecto': 'a light-boned, slender build with some tendency to store fat',
  },
};

const SOMATO_BALANCED: Record<Language, string> = {
  es: 'una constitución equilibrada, sin una tendencia clara hacia la grasa, el músculo o la delgadez',
  en: 'a balanced build, without a strong lean toward fat, muscle, or slenderness',
};

const SOMATO_CLOSER: Record<Language, string> = {
  es: 'Esto refleja tu forma corporal natural, no tu nivel de salud ni de condición física.',
  en: 'This reflects your natural body shape, not your fitness or health level.',
};

const SOMATO_PAIR_ORDER = ['meso', 'endo', 'ecto'] as const;

/**
 * Plain-language read of a somatotype triplet — driven entirely by which
 * component(s) lead, so it holds for any endo/meso/ecto values.
 */
export function somatoInterpretation(
  endo: number | null,
  meso: number | null,
  ecto: number | null,
  lang: Language,
): string | null {
  if ([endo, meso, ecto].some((v) => v == null || Number.isNaN(v))) return null;
  const sorted = [
    { k: 'endo' as const, v: endo! },
    { k: 'meso' as const, v: meso! },
    { k: 'ecto' as const, v: ecto! },
  ].sort((a, b) => b.v - a.v);
  const gapTop = sorted[0]!.v - sorted[1]!.v;
  const gapMid = sorted[1]!.v - sorted[2]!.v;
  let phrase: string;
  if (gapTop <= 1 && gapMid <= 1) {
    phrase = SOMATO_BALANCED[lang];
  } else if (gapTop <= 1) {
    const pairKey = [sorted[0]!.k, sorted[1]!.k]
      .sort((a, b) => SOMATO_PAIR_ORDER.indexOf(a) - SOMATO_PAIR_ORDER.indexOf(b))
      .join('-');
    phrase = SOMATO_PAIR[lang][pairKey] ?? SOMATO_BALANCED[lang];
  } else {
    phrase = SOMATO_TRAIT[lang][sorted[0]!.k];
  }
  const prefix = lang === 'es' ? 'Con estos valores, tienes ' : 'With these numbers, you have ';
  return `${prefix}${phrase}. ${SOMATO_CLOSER[lang]}`;
}
