-- Baseline migration: identical to the legacy db/init.sql DDL (schema only,
-- no seed data — seeding is done by the api on a completely empty database).
-- Databases created before Prisma are baselined against this migration at
-- api startup (`prisma migrate resolve --applied 0_init`), so it must never
-- be edited.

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
