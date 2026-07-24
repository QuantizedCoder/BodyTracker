import type { MeasurementSession, Prisma } from '@prisma/client';
import type { MeasurementSessionJson } from '../types/index.js';
import type { SessionBody, SessionPatch } from '../schemas/session.schema.js';
import { toIsoDate, isoDateToUtc } from '../utils/dates.js';

/**
 * Maps between the flat `session` table row and the nested camelCase JSON
 * the frontend consumes — the same contract the legacy mappers.js produced.
 */

const num = (d: Prisma.Decimal | null): number | null => (d == null ? null : d.toNumber());

export function measurementToJson(row: MeasurementSession): MeasurementSessionJson {
  const hasSomatotype = row.endomorfia != null && row.mesomorfia != null && row.ectomorfia != null;
  return {
    date: toIsoDate(row.date),
    pesoKg: num(row.pesoKg),
    estaturaCm: num(row.estaturaCm),
    grasaPct: num(row.grasaPct),
    musculoPct: num(row.musculoPct),
    masaVisceralPct: num(row.masaVisceralPct),
    masaOseaPct: num(row.masaOseaPct),
    circ: {
      brazo: num(row.circBrazo),
      brazoContraido: num(row.circBrazoContraido),
      cintura: num(row.circCintura),
      abdomen: num(row.circAbdomen),
      cadera: num(row.circCadera),
      musloSuperior: num(row.circMusloSuperior),
      musloInferior: num(row.circMusloInferior),
      pantorrilla: num(row.circPantorrilla),
    },
    pliegues: {
      tricep: num(row.pliegueTricep),
      bicep: num(row.pliegueBicep),
      subescapular: num(row.pliegueSubescapular),
      crestaIliaca: num(row.pliegueCrestaIliaca),
      supraespinal: num(row.pliegueSupraespinal),
      abdominal: num(row.pliegueAbdominal),
      muslo: num(row.pliegueMuslo),
      pantorrilla: num(row.plieguePantorrilla),
    },
    diametros: {
      humeral: num(row.diametroHumeral),
      femoral: num(row.diametroFemoral),
      bioestiloideo: num(row.diametroBioestiloideo),
    },
    ...(hasSomatotype
      ? {
          somatotype: {
            endomorfia: num(row.endomorfia) as number,
            mesomorfia: num(row.mesomorfia) as number,
            ectomorfia: num(row.ectomorfia) as number,
          },
        }
      : {}),
  };
}

/** Flattens a validated session body into the column shape Prisma expects. */
export function sessionBodyToColumns(date: string, body: SessionBody) {
  return {
    date: isoDateToUtc(date),
    pesoKg: body.pesoKg,
    estaturaCm: body.estaturaCm,
    grasaPct: body.grasaPct,
    musculoPct: body.musculoPct,
    masaVisceralPct: body.masaVisceralPct,
    masaOseaPct: body.masaOseaPct,
    circBrazo: body.circ.brazo ?? null,
    circBrazoContraido: body.circ.brazoContraido ?? null,
    circCintura: body.circ.cintura ?? null,
    circAbdomen: body.circ.abdomen ?? null,
    circCadera: body.circ.cadera ?? null,
    circMusloSuperior: body.circ.musloSuperior ?? null,
    circMusloInferior: body.circ.musloInferior ?? null,
    circPantorrilla: body.circ.pantorrilla ?? null,
    pliegueTricep: body.pliegues.tricep ?? null,
    pliegueBicep: body.pliegues.bicep ?? null,
    pliegueSubescapular: body.pliegues.subescapular ?? null,
    pliegueCrestaIliaca: body.pliegues.crestaIliaca ?? null,
    pliegueSupraespinal: body.pliegues.supraespinal ?? null,
    pliegueAbdominal: body.pliegues.abdominal ?? null,
    pliegueMuslo: body.pliegues.muslo ?? null,
    plieguePantorrilla: body.pliegues.pantorrilla ?? null,
    diametroHumeral: body.diametros.humeral ?? null,
    diametroFemoral: body.diametros.femoral ?? null,
    diametroBioestiloideo: body.diametros.bioestiloideo ?? null,
    endomorfia: body.somatotype.endomorfia ?? null,
    mesomorfia: body.somatotype.mesomorfia ?? null,
    ectomorfia: body.somatotype.ectomorfia ?? null,
  };
}

/**
 * Maps a validated PATCH body to the subset of columns it actually touches.
 * Absent fields never appear in the result, so Prisma leaves them untouched.
 */
export function sessionPatchToColumns(patch: SessionPatch) {
  const columns: Record<string, number | null> = {};
  const scalar = (column: string, value: number | null | undefined) => {
    if (value !== undefined) columns[column] = value;
  };

  scalar('pesoKg', patch.pesoKg);
  scalar('estaturaCm', patch.estaturaCm);
  scalar('grasaPct', patch.grasaPct);
  scalar('musculoPct', patch.musculoPct);
  scalar('masaVisceralPct', patch.masaVisceralPct);
  scalar('masaOseaPct', patch.masaOseaPct);

  scalar('circBrazo', patch.circ?.brazo);
  scalar('circBrazoContraido', patch.circ?.brazoContraido);
  scalar('circCintura', patch.circ?.cintura);
  scalar('circAbdomen', patch.circ?.abdomen);
  scalar('circCadera', patch.circ?.cadera);
  scalar('circMusloSuperior', patch.circ?.musloSuperior);
  scalar('circMusloInferior', patch.circ?.musloInferior);
  scalar('circPantorrilla', patch.circ?.pantorrilla);

  scalar('pliegueTricep', patch.pliegues?.tricep);
  scalar('pliegueBicep', patch.pliegues?.bicep);
  scalar('pliegueSubescapular', patch.pliegues?.subescapular);
  scalar('pliegueCrestaIliaca', patch.pliegues?.crestaIliaca);
  scalar('pliegueSupraespinal', patch.pliegues?.supraespinal);
  scalar('pliegueAbdominal', patch.pliegues?.abdominal);
  scalar('pliegueMuslo', patch.pliegues?.muslo);
  scalar('plieguePantorrilla', patch.pliegues?.pantorrilla);

  scalar('diametroHumeral', patch.diametros?.humeral);
  scalar('diametroFemoral', patch.diametros?.femoral);
  scalar('diametroBioestiloideo', patch.diametros?.bioestiloideo);

  scalar('endomorfia', patch.somatotype?.endomorfia);
  scalar('mesomorfia', patch.somatotype?.mesomorfia);
  scalar('ectomorfia', patch.somatotype?.ectomorfia);

  return columns;
}
