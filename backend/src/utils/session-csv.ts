import type { MeasurementSessionJson } from '../types/index.js';

/**
 * Flat column vocabulary for CSV export/import. Column names are the camelCase
 * measurement keys with their group prefix (circBrazo, pliegueTricep, …) so a
 * CSV exported here round-trips through the import endpoint unchanged.
 */
export const FLAT_SESSION_COLUMNS = [
  'date',
  'pesoKg',
  'estaturaCm',
  'grasaPct',
  'musculoPct',
  'masaVisceralPct',
  'masaOseaPct',
  'circBrazo',
  'circBrazoContraido',
  'circCintura',
  'circAbdomen',
  'circCadera',
  'circMusloSuperior',
  'circMusloInferior',
  'circPantorrilla',
  'pliegueTricep',
  'pliegueBicep',
  'pliegueSubescapular',
  'pliegueCrestaIliaca',
  'pliegueSupraespinal',
  'pliegueAbdominal',
  'pliegueMuslo',
  'plieguePantorrilla',
  'diametroHumeral',
  'diametroFemoral',
  'diametroBioestiloideo',
  'endomorfia',
  'mesomorfia',
  'ectomorfia',
] as const;

export type FlatSessionColumn = (typeof FLAT_SESSION_COLUMNS)[number];

export function sessionToFlatRecord(
  s: MeasurementSessionJson,
): Record<FlatSessionColumn, string | number | null> {
  return {
    date: s.date,
    pesoKg: s.pesoKg,
    estaturaCm: s.estaturaCm,
    grasaPct: s.grasaPct,
    musculoPct: s.musculoPct,
    masaVisceralPct: s.masaVisceralPct,
    masaOseaPct: s.masaOseaPct,
    circBrazo: s.circ.brazo,
    circBrazoContraido: s.circ.brazoContraido,
    circCintura: s.circ.cintura,
    circAbdomen: s.circ.abdomen,
    circCadera: s.circ.cadera,
    circMusloSuperior: s.circ.musloSuperior,
    circMusloInferior: s.circ.musloInferior,
    circPantorrilla: s.circ.pantorrilla,
    pliegueTricep: s.pliegues.tricep,
    pliegueBicep: s.pliegues.bicep,
    pliegueSubescapular: s.pliegues.subescapular,
    pliegueCrestaIliaca: s.pliegues.crestaIliaca,
    pliegueSupraespinal: s.pliegues.supraespinal,
    pliegueAbdominal: s.pliegues.abdominal,
    pliegueMuslo: s.pliegues.muslo,
    plieguePantorrilla: s.pliegues.pantorrilla,
    diametroHumeral: s.diametros.humeral,
    diametroFemoral: s.diametros.femoral,
    diametroBioestiloideo: s.diametros.bioestiloideo,
    endomorfia: s.somatotype?.endomorfia ?? null,
    mesomorfia: s.somatotype?.mesomorfia ?? null,
    ectomorfia: s.somatotype?.ectomorfia ?? null,
  };
}

/** Every value is a date or a plain number, so no quoting/escaping is needed. */
export function sessionsToCsv(sessions: MeasurementSessionJson[]): string {
  const header = FLAT_SESSION_COLUMNS.join(',');
  const lines = sessions.map((s) => {
    const record = sessionToFlatRecord(s);
    return FLAT_SESSION_COLUMNS.map((col) => record[col] ?? '').join(',');
  });
  return [header, ...lines].join('\n') + '\n';
}
