/**
 * Parses the CSV format produced by the export endpoint back into session
 * write bodies for the bulk-import endpoint. The vocabulary must match
 * backend/src/utils/session-csv.ts: flat camelCase columns with group
 * prefixes (circBrazo, pliegueTricep, diametroHumeral, …).
 *
 * Values are dates or plain dot-decimal numbers, so a simple comma split is
 * sufficient — there is no quoting in this format.
 */

type GroupSpec = { group: 'circ' | 'pliegues' | 'diametros' | 'somatotype'; field: string };

const TOP_LEVEL = new Set([
  'pesoKg', 'estaturaCm', 'grasaPct', 'musculoPct', 'masaVisceralPct', 'masaOseaPct',
]);

const GROUPED: Record<string, GroupSpec> = {
  circBrazo: { group: 'circ', field: 'brazo' },
  circBrazoContraido: { group: 'circ', field: 'brazoContraido' },
  circCintura: { group: 'circ', field: 'cintura' },
  circAbdomen: { group: 'circ', field: 'abdomen' },
  circCadera: { group: 'circ', field: 'cadera' },
  circMusloSuperior: { group: 'circ', field: 'musloSuperior' },
  circMusloInferior: { group: 'circ', field: 'musloInferior' },
  circPantorrilla: { group: 'circ', field: 'pantorrilla' },
  pliegueTricep: { group: 'pliegues', field: 'tricep' },
  pliegueBicep: { group: 'pliegues', field: 'bicep' },
  pliegueSubescapular: { group: 'pliegues', field: 'subescapular' },
  pliegueCrestaIliaca: { group: 'pliegues', field: 'crestaIliaca' },
  pliegueSupraespinal: { group: 'pliegues', field: 'supraespinal' },
  pliegueAbdominal: { group: 'pliegues', field: 'abdominal' },
  pliegueMuslo: { group: 'pliegues', field: 'muslo' },
  plieguePantorrilla: { group: 'pliegues', field: 'pantorrilla' },
  diametroHumeral: { group: 'diametros', field: 'humeral' },
  diametroFemoral: { group: 'diametros', field: 'femoral' },
  diametroBioestiloideo: { group: 'diametros', field: 'bioestiloideo' },
  endomorfia: { group: 'somatotype', field: 'endomorfia' },
  mesomorfia: { group: 'somatotype', field: 'mesomorfia' },
  ectomorfia: { group: 'somatotype', field: 'ectomorfia' },
};

export interface ParsedCsv {
  /** Session write bodies, each carrying its date — the import payload. */
  sessions: Array<Record<string, unknown>>;
  errors: string[];
}

export function parseSessionsCsv(text: string): ParsedCsv {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    return { sessions: [], errors: ['CSV needs a header row and at least one data row'] };
  }

  const header = lines[0]!.split(',').map((h) => h.trim());
  const errors: string[] = [];
  if (!header.includes('date')) {
    return { sessions: [], errors: ['missing required "date" column'] };
  }
  for (const column of header) {
    if (column !== 'date' && !TOP_LEVEL.has(column) && !GROUPED[column]) {
      errors.push(`unknown column "${column}"`);
    }
  }
  if (errors.length > 0) return { sessions: [], errors };

  const sessions: Array<Record<string, unknown>> = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i]!.split(',');
    if (cells.length !== header.length) {
      errors.push(`row ${i}: expected ${header.length} columns, got ${cells.length}`);
      continue;
    }
    const session: Record<string, unknown> = {};
    const groups: Partial<Record<GroupSpec['group'], Record<string, number>>> = {};
    for (const [col, columnName] of header.entries()) {
      const raw = cells[col]!.trim();
      if (columnName === 'date') {
        session.date = raw;
        continue;
      }
      if (raw === '') continue; // blank cell → field omitted → stored as NULL
      const value = Number(raw);
      if (!Number.isFinite(value)) {
        errors.push(`row ${i}: "${raw}" is not a number (${columnName})`);
        continue;
      }
      const spec = GROUPED[columnName];
      if (spec) {
        (groups[spec.group] ??= {})[spec.field] = value;
      } else {
        session[columnName] = value;
      }
    }
    Object.assign(session, groups);
    sessions.push(session);
  }
  return errors.length > 0 ? { sessions: [], errors } : { sessions, errors };
}
