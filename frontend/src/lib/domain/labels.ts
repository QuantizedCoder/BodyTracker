import type { Language } from '@/types';

/**
 * Reference data: metric labels, category grouping, and per-metric
 * descriptions. Ported verbatim from the legacy mock-data.js — this is
 * measurement methodology, not code style.
 */

export interface MetricLabel {
  es: string;
  en: string;
  unit: string;
}

export const LABELS: Record<string, MetricLabel> = {
  edad: { es: 'Edad', en: 'Age', unit: 'años' },
  pesoKg: { es: 'Peso', en: 'Weight', unit: 'kg' },
  estaturaCm: { es: 'Estatura', en: 'Height', unit: 'cm' },
  imc: { es: 'IMC', en: 'BMI', unit: '' },
  grasaPct: { es: '% Grasa', en: 'Body fat', unit: '%' },
  grasaKg: { es: 'Grasa', en: 'Fat mass', unit: 'kg' },
  musculoPct: { es: '% Músculo', en: 'Muscle', unit: '%' },
  musculoKg: { es: 'Músculo', en: 'Muscle mass', unit: 'kg' },
  masaVisceralPct: { es: 'Masa visceral', en: 'Visceral', unit: '%' },
  masaOseaPct: { es: 'Masa ósea', en: 'Bone mass', unit: '%' },
  masaMagraKg: { es: 'Masa magra', en: 'Lean mass', unit: 'kg' },
  // circumferences
  brazo: { es: 'Brazo', en: 'Arm', unit: 'cm' },
  brazoContraido: { es: 'Brazo contraído', en: 'Arm (flexed)', unit: 'cm' },
  cintura: { es: 'Cintura', en: 'Waist', unit: 'cm' },
  abdomen: { es: 'Abdomen', en: 'Abdomen', unit: 'cm' },
  cadera: { es: 'Cadera', en: 'Hip', unit: 'cm' },
  musloSuperior: { es: 'Muslo superior', en: 'Upper thigh', unit: 'cm' },
  musloInferior: { es: 'Muslo inferior', en: 'Lower thigh', unit: 'cm' },
  pantorrilla: { es: 'Pantorrilla', en: 'Calf', unit: 'cm' },
  // skinfolds (mm)
  tricep: { es: 'Tríceps', en: 'Tricep', unit: 'mm' },
  bicep: { es: 'Bíceps', en: 'Bicep', unit: 'mm' },
  subescapular: { es: 'Subescapular', en: 'Subscapular', unit: 'mm' },
  crestaIliaca: { es: 'Cresta ilíaca', en: 'Iliac crest', unit: 'mm' },
  supraespinal: { es: 'Supraespinal', en: 'Supraspinal', unit: 'mm' },
  abdominal: { es: 'Abdominal', en: 'Abdominal', unit: 'mm' },
  muslo: { es: 'Muslo', en: 'Thigh', unit: 'mm' },
  // bone breadths
  humeral: { es: 'Humeral', en: 'Humeral', unit: 'cm' },
  femoral: { es: 'Femoral', en: 'Femoral', unit: 'cm' },
  bioestiloideo: { es: 'Bioestiloideo', en: 'Bi-styloid', unit: 'cm' },
  // somatotype
  endomorfia: { es: 'Endomorfia', en: 'Endomorphy', unit: '' },
  mesomorfia: { es: 'Mesomorfia', en: 'Mesomorphy', unit: '' },
  ectomorfia: { es: 'Ectomorfia', en: 'Ectomorphy', unit: '' },
};

export type CategoryGroup = 'circ' | 'pliegues' | 'diametros' | 'somatotype';

export interface Category {
  key: string;
  es: string;
  en: string;
  metrics: string[];
  group?: CategoryGroup;
}

export const CATEGORIES: Category[] = [
  { key: 'basicas', es: 'Básicas', en: 'Basics', metrics: ['pesoKg', 'estaturaCm', 'imc'] },
  {
    key: 'composicion', es: 'Composición', en: 'Composition',
    metrics: ['grasaPct', 'musculoPct', 'masaVisceralPct', 'masaOseaPct', 'masaMagraKg'],
  },
  {
    key: 'circunferencias', es: 'Circunferencias', en: 'Circumferences',
    metrics: ['brazo', 'brazoContraido', 'cintura', 'abdomen', 'cadera', 'musloSuperior', 'musloInferior', 'pantorrilla'],
    group: 'circ',
  },
  {
    key: 'pliegues', es: 'Pliegues', en: 'Skinfolds',
    metrics: ['tricep', 'bicep', 'subescapular', 'crestaIliaca', 'supraespinal', 'abdominal', 'muslo', 'pantorrilla'],
    group: 'pliegues',
  },
  {
    key: 'diametros', es: 'Diámetros', en: 'Bone breadths',
    metrics: ['humeral', 'femoral', 'bioestiloideo'],
    group: 'diametros',
  },
  {
    key: 'somatotipo', es: 'Somatotipo', en: 'Somatotype',
    metrics: ['endomorfia', 'mesomorfia', 'ectomorfia'],
    group: 'somatotype',
  },
];

export const DESCRIPTIONS: Record<string, { es: string; en: string }> = {
  pesoKg: { es: 'Peso corporal total medido en báscula, sin ajustar por composición.', en: 'Total body weight on the scale, unadjusted for composition.' },
  estaturaCm: { es: 'Estatura de pie, usada para calcular el IMC y los índices cintura/estatura.', en: 'Standing height, used to compute BMI and waist-to-height ratios.' },
  imc: { es: 'Índice de Masa Corporal = peso / estatura². Indicador general, no distingue grasa de músculo.', en: 'Body Mass Index = weight / height². A general screen — it can’t tell fat from muscle.' },
  grasaPct: { es: 'Porcentaje del peso corporal que es tejido graso. El indicador más directo de composición corporal.', en: 'Percent of body weight that is fat tissue — the most direct body-composition indicator.' },
  musculoPct: { es: 'Porcentaje del peso corporal que es masa muscular esquelética.', en: 'Percent of body weight that is skeletal muscle mass.' },
  masaVisceralPct: { es: 'Grasa alrededor de los órganos abdominales. Niveles altos se asocian a mayor riesgo cardiometabólico.', en: 'Fat surrounding the abdominal organs. High levels are linked to greater cardiometabolic risk.' },
  masaOseaPct: { es: 'Porcentaje estimado de masa ósea. Cambia lentamente; útil como referencia a largo plazo.', en: 'Estimated bone mass percentage. Changes slowly — useful as a long-term reference.' },
  masaMagraKg: { es: 'Peso total menos la grasa: músculo, hueso, agua y órganos.', en: 'Total weight minus fat: muscle, bone, water, and organs.' },
  brazo: { es: 'Circunferencia del brazo relajado, a la mitad entre hombro y codo.', en: 'Relaxed arm circumference, midway between shoulder and elbow.' },
  brazoContraido: { es: 'Circunferencia del brazo con el bíceps contraído.', en: 'Arm circumference with the bicep flexed.' },
  cintura: { es: 'Circunferencia en el punto más estrecho del torso, clave para el índice cintura/cadera.', en: 'Circumference at the narrowest point of the torso — key for waist-to-hip ratio.' },
  abdomen: { es: 'Circunferencia a la altura del ombligo.', en: 'Circumference at navel height.' },
  cadera: { es: 'Circunferencia en el punto más ancho de la cadera.', en: 'Circumference at the widest point of the hips.' },
  musloSuperior: { es: 'Circunferencia del muslo cerca de la ingle.', en: 'Thigh circumference near the groin.' },
  musloInferior: { es: 'Circunferencia del muslo justo arriba de la rodilla.', en: 'Thigh circumference just above the knee.' },
  pantorrilla: { es: 'Circunferencia en la parte más ancha de la pantorrilla.', en: 'Circumference at the widest part of the calf.' },
  tricep: { es: 'Pliegue cutáneo en la parte posterior del brazo. Estima grasa subcutánea.', en: 'Skinfold at the back of the upper arm. Estimates subcutaneous fat.' },
  bicep: { es: 'Pliegue cutáneo en la parte frontal del brazo.', en: 'Skinfold at the front of the upper arm.' },
  subescapular: { es: 'Pliegue diagonal justo debajo del omóplato.', en: 'Diagonal skinfold just below the shoulder blade.' },
  crestaIliaca: { es: 'Pliegue justo arriba del hueso de la cadera.', en: 'Skinfold just above the hip bone.' },
  supraespinal: { es: 'Pliegue arriba de la cresta ilíaca, sobre la línea axilar.', en: 'Skinfold above the iliac crest, along the anterior axillary line.' },
  abdominal: { es: 'Pliegue vertical junto al ombligo.', en: 'Vertical skinfold beside the navel.' },
  muslo: { es: 'Pliegue vertical en la parte frontal del muslo.', en: 'Vertical skinfold on the front of the thigh.' },
  humeral: { es: 'Ancho del húmero (codo), usado para estimar la estructura ósea.', en: 'Humerus (elbow) breadth, used to estimate bone frame size.' },
  femoral: { es: 'Ancho del fémur (rodilla), usado para estimar la estructura ósea.', en: 'Femur (knee) breadth, used to estimate bone frame size.' },
  bioestiloideo: { es: 'Ancho de la muñeca entre las apofísis estiloides.', en: 'Wrist breadth between the styloid processes.' },
  endomorfia: { es: 'Componente de adiposidad relativa del somatotipo.', en: 'Relative adiposity component of the somatotype.' },
  mesomorfia: { es: 'Componente de desarrollo musculoesquelético relativo.', en: 'Relative musculoskeletal development component.' },
  ectomorfia: { es: 'Componente de linealidad relativa (delgadez).', en: 'Relative linearity (slenderness) component.' },
};

export function metricLabel(key: string, lang: Language): string {
  return LABELS[key]?.[lang] ?? key;
}

export function metricUnit(key: string): string {
  return LABELS[key]?.unit ?? '';
}

/** Display decimals per metric — pinned to legacy behavior. */
export function decimalsFor(key: string): number {
  const map: Record<string, number> = {
    pesoKg: 1, estaturaCm: 1, imc: 2, grasaPct: 2, musculoPct: 2,
    masaVisceralPct: 1, masaOseaPct: 2, masaMagraKg: 2,
    endomorfia: 4, mesomorfia: 4, ectomorfia: 4,
  };
  return map[key] ?? 1;
}
