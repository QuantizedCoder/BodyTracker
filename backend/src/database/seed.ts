import { prisma } from './client.js';
import { isoDateToUtc } from '../utils/dates.js';

/**
 * Seed data — fictional demo subjects (Maria Demo and Alex Demo) so a fresh
 * install has some example measurements to explore. Inserted only when the
 * database is completely empty (no subjects, no users), i.e. on the very
 * first boot of a fresh volume. Delete or edit them from the admin UI.
 */

type SeedSession = {
  date: string;
  values: [
    number, number, // peso, estatura
    number, number, number, number, // grasa, musculo, visceral, osea
    number, number, number, number, number, number, number, number, // circ
    number, number, number, number, number, number, number, number, // pliegues
    number, number, number, // diametros
  ];
  somatotype?: [number, number, number];
};

const SEED: Array<{
  id: string;
  name: string;
  sex: 'M' | 'F';
  birthDate: string;
  sessions: SeedSession[];
}> = [
  {
    id: 'maria', name: 'Maria Demo', sex: 'F', birthDate: '1996-08-05',
    sessions: [
      { date: '2026-05-18', values: [68.3, 159.8, 33.40, 33.39, 20.9, 12.34, 30.5, 29.5, 81.5, 90.5, 105.5, 61.5, 57.0, 33.3, 20, 10, 28, 35, 28, 42, 29, 15, 5.7, 8.8, 4.7] },
      { date: '2026-06-02', values: [68.8, 159.8, 32.14, 33.32, 20.9, 12.25, 29.7, 29.0, 80.0, 88.5, 103.0, 62.0, 54.6, 33.0, 19, 8, 27, 33, 25, 38, 27, 13, 5.7, 8.8, 4.7] },
      { date: '2026-06-30', values: [66.8, 159.8, 31.63, 33.37, 20.9, 12.62, 29.0, 29.3, 79.0, 91.0, 100.5, 61.5, 55.5, 33.2, 18, 6.5, 25, 33, 25, 35, 26, 15, 5.7, 8.8, 4.7], somatotype: [6.7553, 3.9629, 0.6047] },
    ],
  },
  {
    id: 'alex', name: 'Alex Demo', sex: 'M', birthDate: '1993-04-12',
    sessions: [
      { date: '2026-05-18', values: [73.9, 171.8, 16.55, 48.40, 24.1, 14.82, 33.5, 36.7, 86.0, 84.5, 96.0, 57.5, 55.5, 34.0, 6.7, 3, 11, 22, 13, 19, 11, 7, 6.9, 9.4, 5.5] },
      { date: '2026-06-02', values: [74.9, 171.8, 14.29, 49.13, 24.1, 14.62, 33.5, 37.6, 82.5, 83.0, 98.0, 58.2, 55.0, 34.0, 7, 5, 12, 21, 12, 18, 12, 5.5, 6.9, 9.4, 5.5] },
      { date: '2026-06-30', values: [76.4, 171.8, 13.46, 50.26, 24.1, 14.33, 34.0, 38.2, 83.0, 83.0, 99.5, 56.0, 55.0, 34.5, 6.5, 3, 11, 23, 11, 17.5, 10, 6, 6.9, 9.4, 5.5], somatotype: [2.8676, 5.2915, 1.1159] },
    ],
  },
];

function sessionData(s: SeedSession) {
  const v = s.values;
  return {
    date: isoDateToUtc(s.date),
    pesoKg: v[0], estaturaCm: v[1],
    grasaPct: v[2], musculoPct: v[3], masaVisceralPct: v[4], masaOseaPct: v[5],
    circBrazo: v[6], circBrazoContraido: v[7], circCintura: v[8], circAbdomen: v[9],
    circCadera: v[10], circMusloSuperior: v[11], circMusloInferior: v[12], circPantorrilla: v[13],
    pliegueTricep: v[14], pliegueBicep: v[15], pliegueSubescapular: v[16], pliegueCrestaIliaca: v[17],
    pliegueSupraespinal: v[18], pliegueAbdominal: v[19], pliegueMuslo: v[20], plieguePantorrilla: v[21],
    diametroHumeral: v[22], diametroFemoral: v[23], diametroBioestiloideo: v[24],
    ...(s.somatotype
      ? { endomorfia: s.somatotype[0], mesomorfia: s.somatotype[1], ectomorfia: s.somatotype[2] }
      : {}),
  };
}

export async function seedDemoDataIfEmpty(): Promise<void> {
  const [subjectCount, userCount] = await Promise.all([
    prisma.subject.count(),
    prisma.appUser.count(),
  ]);
  if (subjectCount > 0 || userCount > 0) return;

  console.log('[db] empty database — seeding demo subjects');
  for (const subject of SEED) {
    await prisma.subject.create({
      data: {
        id: subject.id,
        name: subject.name,
        sex: subject.sex,
        birthDate: isoDateToUtc(subject.birthDate),
        measurements: { create: subject.sessions.map(sessionData) },
      },
    });
  }
}
