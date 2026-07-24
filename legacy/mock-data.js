// Body Composition Tracker — reference data + domain logic
// Framework-agnostic ES module. Per-session data now comes from the API
// (see API.md); this file keeps only what's genuinely static: who the
// subjects are, display copy, and the calculation/classification functions
// the frontend applies to whatever sessions the API returns.

export const SUBJECTS = [
  { id: 'alex', name: 'Alex Demo', sex: 'M', birthDate: '1993-04-12' },
  { id: 'maria', name: 'Maria Demo', sex: 'F', birthDate: '1996-08-05' },
];

export const LABELS = {
  edad: { es: 'Edad', en: 'Age', unit: 'a\u00f1os' },
  pesoKg: { es: 'Peso', en: 'Weight', unit: 'kg' },
  estaturaCm: { es: 'Estatura', en: 'Height', unit: 'cm' },
  imc: { es: 'IMC', en: 'BMI', unit: '' },
  grasaPct: { es: '% Grasa', en: 'Body fat', unit: '%' },
  grasaKg: { es: 'Grasa', en: 'Fat mass', unit: 'kg' },
  musculoPct: { es: '% M\u00fasculo', en: 'Muscle', unit: '%' },
  musculoKg: { es: 'M\u00fasculo', en: 'Muscle mass', unit: 'kg' },
  masaVisceralPct: { es: 'Masa visceral', en: 'Visceral', unit: '%' },
  masaOseaPct: { es: 'Masa \u00f3sea', en: 'Bone mass', unit: '%' },
  masaMagraKg: { es: 'Masa magra', en: 'Lean mass', unit: 'kg' },
  // circumferences
  brazo: { es: 'Brazo', en: 'Arm', unit: 'cm' },
  brazoContraido: { es: 'Brazo contra\u00eddo', en: 'Arm (flexed)', unit: 'cm' },
  cintura: { es: 'Cintura', en: 'Waist', unit: 'cm' },
  abdomen: { es: 'Abdomen', en: 'Abdomen', unit: 'cm' },
  cadera: { es: 'Cadera', en: 'Hip', unit: 'cm' },
  musloSuperior: { es: 'Muslo superior', en: 'Upper thigh', unit: 'cm' },
  musloInferior: { es: 'Muslo inferior', en: 'Lower thigh', unit: 'cm' },
  pantorrilla: { es: 'Pantorrilla', en: 'Calf', unit: 'cm' },
  // skinfolds (mm) — same keys as circ.pantorrilla clashes avoided via nested objects at usage site
  tricep: { es: 'Tr\u00edceps', en: 'Tricep', unit: 'mm' },
  bicep: { es: 'B\u00edceps', en: 'Bicep', unit: 'mm' },
  subescapular: { es: 'Subescapular', en: 'Subscapular', unit: 'mm' },
  crestaIliaca: { es: 'Cresta il\u00edaca', en: 'Iliac crest', unit: 'mm' },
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

export const CATEGORIES = [
  { key: 'basicas', es: 'B\u00e1sicas', en: 'Basics', metrics: ['pesoKg', 'estaturaCm', 'imc'] },
  { key: 'composicion', es: 'Composici\u00f3n', en: 'Composition', metrics: ['grasaPct', 'musculoPct', 'masaVisceralPct', 'masaOseaPct', 'masaMagraKg'] },
  { key: 'circunferencias', es: 'Circunferencias', en: 'Circumferences', metrics: ['brazo', 'brazoContraido', 'cintura', 'abdomen', 'cadera', 'musloSuperior', 'musloInferior', 'pantorrilla'], group: 'circ' },
  { key: 'pliegues', es: 'Pliegues', en: 'Skinfolds', metrics: ['tricep', 'bicep', 'subescapular', 'crestaIliaca', 'supraespinal', 'abdominal', 'muslo', 'pantorrilla'], group: 'pliegues' },
  { key: 'diametros', es: 'Di\u00e1metros', en: 'Bone breadths', metrics: ['humeral', 'femoral', 'bioestiloideo'], group: 'diametros' },
  { key: 'somatotipo', es: 'Somatotipo', en: 'Somatotype', metrics: ['endomorfia', 'mesomorfia', 'ectomorfia'], group: 'somatotype' },
];

export const DESCRIPTIONS = {
  pesoKg: { es: 'Peso corporal total medido en b\u00e1scula, sin ajustar por composici\u00f3n.', en: 'Total body weight on the scale, unadjusted for composition.' },
  estaturaCm: { es: 'Estatura de pie, usada para calcular el IMC y los \u00edndices cintura/estatura.', en: 'Standing height, used to compute BMI and waist-to-height ratios.' },
  imc: { es: '\u00cdndice de Masa Corporal = peso / estatura\u00b2. Indicador general, no distingue grasa de m\u00fasculo.', en: 'Body Mass Index = weight / height\u00b2. A general screen — it can\u2019t tell fat from muscle.' },
  grasaPct: { es: 'Porcentaje del peso corporal que es tejido graso. El indicador m\u00e1s directo de composici\u00f3n corporal.', en: 'Percent of body weight that is fat tissue — the most direct body-composition indicator.' },
  musculoPct: { es: 'Porcentaje del peso corporal que es masa muscular esquel\u00e9tica.', en: 'Percent of body weight that is skeletal muscle mass.' },
  masaVisceralPct: { es: 'Grasa alrededor de los \u00f3rganos abdominales. Niveles altos se asocian a mayor riesgo cardiometab\u00f3lico.', en: 'Fat surrounding the abdominal organs. High levels are linked to greater cardiometabolic risk.' },
  masaOseaPct: { es: 'Porcentaje estimado de masa \u00f3sea. Cambia lentamente; \u00fatil como referencia a largo plazo.', en: 'Estimated bone mass percentage. Changes slowly — useful as a long-term reference.' },
  masaMagraKg: { es: 'Peso total menos la grasa: m\u00fasculo, hueso, agua y \u00f3rganos.', en: 'Total weight minus fat: muscle, bone, water, and organs.' },
  brazo: { es: 'Circunferencia del brazo relajado, a la mitad entre hombro y codo.', en: 'Relaxed arm circumference, midway between shoulder and elbow.' },
  brazoContraido: { es: 'Circunferencia del brazo con el b\u00edceps contra\u00eddo.', en: 'Arm circumference with the bicep flexed.' },
  cintura: { es: 'Circunferencia en el punto m\u00e1s estrecho del torso, clave para el \u00edndice cintura/cadera.', en: 'Circumference at the narrowest point of the torso — key for waist-to-hip ratio.' },
  abdomen: { es: 'Circunferencia a la altura del ombligo.', en: 'Circumference at navel height.' },
  cadera: { es: 'Circunferencia en el punto m\u00e1s ancho de la cadera.', en: 'Circumference at the widest point of the hips.' },
  musloSuperior: { es: 'Circunferencia del muslo cerca de la ingle.', en: 'Thigh circumference near the groin.' },
  musloInferior: { es: 'Circunferencia del muslo justo arriba de la rodilla.', en: 'Thigh circumference just above the knee.' },
  pantorrilla: { es: 'Circunferencia en la parte m\u00e1s ancha de la pantorrilla.', en: 'Circumference at the widest part of the calf.' },
  tricep: { es: 'Pliegue cut\u00e1neo en la parte posterior del brazo. Estima grasa subcut\u00e1nea.', en: 'Skinfold at the back of the upper arm. Estimates subcutaneous fat.' },
  bicep: { es: 'Pliegue cut\u00e1neo en la parte frontal del brazo.', en: 'Skinfold at the front of the upper arm.' },
  subescapular: { es: 'Pliegue diagonal justo debajo del om\u00f3plato.', en: 'Diagonal skinfold just below the shoulder blade.' },
  crestaIliaca: { es: 'Pliegue justo arriba del hueso de la cadera.', en: 'Skinfold just above the hip bone.' },
  supraespinal: { es: 'Pliegue arriba de la cresta il\u00edaca, sobre la l\u00ednea axilar.', en: 'Skinfold above the iliac crest, along the anterior axillary line.' },
  abdominal: { es: 'Pliegue vertical junto al ombligo.', en: 'Vertical skinfold beside the navel.' },
  muslo: { es: 'Pliegue vertical en la parte frontal del muslo.', en: 'Vertical skinfold on the front of the thigh.' },
  humeral: { es: 'Ancho del h\u00famero (codo), usado para estimar la estructura \u00f3sea.', en: 'Humerus (elbow) breadth, used to estimate bone frame size.' },
  femoral: { es: 'Ancho del f\u00e9mur (rodilla), usado para estimar la estructura \u00f3sea.', en: 'Femur (knee) breadth, used to estimate bone frame size.' },
  bioestiloideo: { es: 'Ancho de la mu\u00f1eca entre las apof\u00edsis estiloides.', en: 'Wrist breadth between the styloid processes.' },
  endomorfia: { es: 'Componente de adiposidad relativa del somatotipo.', en: 'Relative adiposity component of the somatotype.' },
  mesomorfia: { es: 'Componente de desarrollo musculoesquel\u00e9tico relativo.', en: 'Relative musculoskeletal development component.' },
  ectomorfia: { es: 'Componente de linealidad relativa (delgadez).', en: 'Relative linearity (slenderness) component.' },
};

export function computeDerived(s) {
  const heightM = s.estaturaCm / 100;
  const imc = s.pesoKg / (heightM * heightM);
  const grasaKg = s.pesoKg * (s.grasaPct / 100);
  const musculoKg = s.pesoKg * (s.musculoPct / 100);
  const masaVisceralKg = s.pesoKg * (s.masaVisceralPct / 100);
  const masaOseaKg = s.pesoKg * (s.masaOseaPct / 100);
  const masaMagraKg = s.pesoKg - grasaKg;
  const icc = s.circ ? s.circ.cintura / s.circ.cadera : null;
  const ice = s.circ ? s.circ.cintura / s.estaturaCm : null;
  return { ...s, imc, grasaKg, musculoKg, masaVisceralKg, masaOseaKg, masaMagraKg, icc, ice };
}

export function getAge(birthDate, onDate) {
  const b = new Date(birthDate), d = new Date(onDate);
  let age = d.getFullYear() - b.getFullYear();
  const m = d.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && d.getDate() < b.getDate())) age--;
  return age;
}

// Ordered ascending by `max` — value falls in the lowest band whose max it doesn't exceed.
export const BANDS = {
  imc: [
    { max: 16.5, es: 'Bajo peso', en: 'Underweight', tone: 'warn' },
    { max: 24.9, es: 'Normopeso', en: 'Normal', tone: 'good' },
    { max: 29.9, es: 'Sobrepeso', en: 'Overweight', tone: 'warn' },
    { max: Infinity, es: 'Obesidad', en: 'Obese', tone: 'bad' },
  ],
  grasaPct: [
    { max: 13, es: 'Esencial', en: 'Essential', tone: 'ok' },
    { max: 20, es: 'Atletas', en: 'Athletic', tone: 'good' },
    { max: 27, es: 'Promedio', en: 'Average', tone: 'ok' },
    { max: 32, es: 'Arriba del promedio', en: 'Above average', tone: 'warn' },
    { max: Infinity, es: 'Exceso', en: 'Excess', tone: 'bad' },
  ],
  musculoPct: [
    { max: 36, es: 'Bajo', en: 'Low', tone: 'bad' },
    { max: 44, es: 'Aceptable', en: 'Acceptable', tone: 'warn' },
    { max: 47, es: 'Bueno', en: 'Good', tone: 'ok' },
    { max: Infinity, es: 'Excelente', en: 'Excellent', tone: 'good' },
  ],
  masaVisceralPct: [
    { max: 17, es: 'Demasiado bajo', en: 'Too low', tone: 'warn' },
    { max: 30, es: 'Saludable', en: 'Healthy', tone: 'good' },
    { max: 36, es: 'Sobrepeso', en: 'Overweight', tone: 'warn' },
    { max: Infinity, es: 'Obesidad', en: 'Obese', tone: 'bad' },
  ],
};

export function classify(metricKey, value) {
  const bands = BANDS[metricKey];
  if (!bands || value == null) return null;
  const band = bands.find(b => value <= b.max) || bands[bands.length - 1];
  return { ...band, bandIndex: bands.indexOf(band), bandCount: bands.length };
}

const DIRECTION = {
  pesoKg: 'neutral', imc: 'neutral', grasaPct: 'down', musculoPct: 'up',
  masaVisceralPct: 'down', masaOseaPct: 'neutral', masaMagraKg: 'up',
  tricep: 'down', bicep: 'down', subescapular: 'down', crestaIliaca: 'down',
  supraespinal: 'down', abdominal: 'down', muslo: 'down', pantorrilla: 'down',
};

export function getDelta(metricKey, current, previous) {
  if (current == null || previous == null) return null;
  const diff = current - previous;
  const direction = DIRECTION[metricKey] || 'neutral';
  let good = 'neutral';
  if (Math.abs(diff) > 0.001) {
    if (direction === 'down') good = diff < 0 ? 'good' : 'bad';
    else if (direction === 'up') good = diff > 0 ? 'good' : 'bad';
  }
  return { diff, arrow: diff > 0.001 ? 'up' : diff < -0.001 ? 'down' : 'flat', tone: good };
}

export function somatoPoint(s) {
  if (!s.somatotype) return null;
  const { endomorfia: e, mesomorfia: m, ectomorfia: c } = s.somatotype;
  return { x: c - e, y: 2 * m - (e + c) };
}
