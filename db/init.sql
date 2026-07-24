-- Body Composition Tracker — database schema
-- Runs automatically on first container start via docker-entrypoint-initdb.d

CREATE TABLE subject (
    id          TEXT    PRIMARY KEY,
    name        TEXT    NOT NULL,
    sex         CHAR(1) NOT NULL CHECK (sex IN ('M', 'F')),
    birth_date  DATE    NOT NULL
);

CREATE TABLE session (
    id                   UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    subject_id           TEXT    NOT NULL REFERENCES subject(id),
    date                 DATE    NOT NULL,
    evaluated_by         TEXT,

    -- basics (stored; imc, edad derived at read time)
    peso_kg              NUMERIC(5,1),
    estatura_cm          NUMERIC(5,1),

    -- body composition percentages (kg values derived at read time)
    grasa_pct            NUMERIC(5,2),
    musculo_pct          NUMERIC(5,2),
    masa_visceral_pct    NUMERIC(5,1),
    masa_osea_pct        NUMERIC(5,2),

    -- circumferences (cm)
    circ_brazo           NUMERIC(5,1),
    circ_brazo_contraido NUMERIC(5,1),
    circ_cintura         NUMERIC(5,1),
    circ_abdomen         NUMERIC(5,1),
    circ_cadera          NUMERIC(5,1),
    circ_muslo_superior  NUMERIC(5,1),
    circ_muslo_inferior  NUMERIC(5,1),
    circ_pantorrilla     NUMERIC(5,1),

    -- skinfolds (mm)
    pliegue_tricep        NUMERIC(5,1),
    pliegue_bicep         NUMERIC(5,1),
    pliegue_subescapular  NUMERIC(5,1),
    pliegue_cresta_iliaca NUMERIC(5,1),
    pliegue_supraespinal  NUMERIC(5,1),
    pliegue_abdominal     NUMERIC(5,1),
    pliegue_muslo         NUMERIC(5,1),
    pliegue_pantorrilla   NUMERIC(5,1),

    -- bone breadths (cm)
    diametro_humeral       NUMERIC(4,2),
    diametro_femoral       NUMERIC(4,2),
    diametro_bioestiloideo NUMERIC(4,2),

    -- somatotype (optional)
    endomorfia  NUMERIC(7,4),
    mesomorfia  NUMERIC(7,4),
    ectomorfia  NUMERIC(7,4),

    notes TEXT,

    UNIQUE (subject_id, date)
);

CREATE TABLE goal (
    id           UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    subject_id   TEXT    NOT NULL REFERENCES subject(id),
    metric_key   TEXT    NOT NULL,
    target_value NUMERIC,
    due_date     DATE
);

-- Login accounts. 'admin' accounts aren't tied to a subject (they can see
-- and edit everyone); 'user' accounts are tied to exactly one subject and
-- can only view that subject's data.
CREATE TABLE app_user (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    username      TEXT        NOT NULL UNIQUE,
    password_hash TEXT        NOT NULL,
    role          TEXT        NOT NULL CHECK (role IN ('admin', 'user')),
    subject_id    TEXT        REFERENCES subject(id),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK ((role = 'admin' AND subject_id IS NULL) OR (role = 'user' AND subject_id IS NOT NULL))
);

CREATE TABLE user_session (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID        NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    token_hash TEXT        NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL
);

-- Append-only audit trail of administrative actions. actor_id is a plain
-- UUID (no FK) on purpose: the log entry must survive the actor's deletion.
CREATE TABLE audit_log (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    actor_id    UUID,
    actor       TEXT        NOT NULL,
    action      TEXT        NOT NULL,
    target_type TEXT,
    target_id   TEXT,
    detail      JSONB
);

-- Seed subjects — fictional demo data, inserted on first boot so a fresh
-- install has something to look at. Delete or edit these via the admin UI.
INSERT INTO subject (id, name, sex, birth_date) VALUES
    ('maria', 'Maria Demo', 'F', '1996-08-05'),
    ('alex',  'Alex Demo',  'M', '1993-04-12');

-- Seed sessions (3 dates each)
INSERT INTO session (
    subject_id, date,
    peso_kg, estatura_cm,
    grasa_pct, musculo_pct, masa_visceral_pct, masa_osea_pct,
    circ_brazo, circ_brazo_contraido, circ_cintura, circ_abdomen,
    circ_cadera, circ_muslo_superior, circ_muslo_inferior, circ_pantorrilla,
    pliegue_tricep, pliegue_bicep, pliegue_subescapular, pliegue_cresta_iliaca,
    pliegue_supraespinal, pliegue_abdominal, pliegue_muslo, pliegue_pantorrilla,
    diametro_humeral, diametro_femoral, diametro_bioestiloideo
) VALUES
    -- Maria 18/05/26
    ('maria', '2026-05-18',
     68.3, 159.8, 33.40, 33.39, 20.9, 12.34,
     30.5, 29.5, 81.5, 90.5, 105.5, 61.5, 57.0, 33.3,
     20, 10, 28, 35, 28, 42, 29, 15,
     5.7, 8.8, 4.7),
    -- Maria 02/06/26
    ('maria', '2026-06-02',
     68.8, 159.8, 32.14, 33.32, 20.9, 12.25,
     29.7, 29.0, 80.0, 88.5, 103.0, 62.0, 54.6, 33.0,
     19, 8, 27, 33, 25, 38, 27, 13,
     5.7, 8.8, 4.7),
    -- Maria 30/06/26 (with somatotype)
    ('maria', '2026-06-30',
     66.8, 159.8, 31.63, 33.37, 20.9, 12.62,
     29.0, 29.3, 79.0, 91.0, 100.5, 61.5, 55.5, 33.2,
     18, 6.5, 25, 33, 25, 35, 26, 15,
     5.7, 8.8, 4.7),
    -- Alex 18/05/26
    ('alex', '2026-05-18',
     73.9, 171.8, 16.55, 48.40, 24.1, 14.82,
     33.5, 36.7, 86.0, 84.5, 96.0, 57.5, 55.5, 34.0,
     6.7, 3, 11, 22, 13, 19, 11, 7,
     6.9, 9.4, 5.5),
    -- Alex 02/06/26
    ('alex', '2026-06-02',
     74.9, 171.8, 14.29, 49.13, 24.1, 14.62,
     33.5, 37.6, 82.5, 83.0, 98.0, 58.2, 55.0, 34.0,
     7, 5, 12, 21, 12, 18, 12, 5.5,
     6.9, 9.4, 5.5),
    -- Alex 30/06/26 (with somatotype)
    ('alex', '2026-06-30',
     76.4, 171.8, 13.46, 50.26, 24.1, 14.33,
     34.0, 38.2, 83.0, 83.0, 99.5, 56.0, 55.0, 34.5,
     6.5, 3, 11, 23, 11, 17.5, 10, 6,
     6.9, 9.4, 5.5);

-- Attach somatotype to the 30/06 sessions
UPDATE session SET endomorfia = 6.7553, mesomorfia = 3.9629, ectomorfia = 0.6047
WHERE subject_id = 'maria' AND date = '2026-06-30';

UPDATE session SET endomorfia = 2.8676, mesomorfia = 5.2915, ectomorfia = 1.1159
WHERE subject_id = 'alex' AND date = '2026-06-30';
