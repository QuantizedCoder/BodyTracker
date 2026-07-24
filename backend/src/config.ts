import { z } from 'zod';

// All configuration is read once, validated with Zod, and frozen. A
// misconfigured container fails fast at boot instead of at first request.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
  PORT: z.coerce.number().int().positive().default(4000),

  DB_HOST: z.string().default('db'),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  POSTGRES_DB: z.string().min(1),
  POSTGRES_USER: z.string().min(1),
  POSTGRES_PASSWORD: z.string().min(1),

  // Bootstrap admin — only consulted while no admin row exists yet.
  ADMIN_USERNAME: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),

  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  SESSION_TTL_DAYS: z.coerce.number().positive().default(7),

  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
  throw new Error(`Invalid environment configuration — ${issues}`);
}

const env = parsed.data;

export function buildDatabaseUrl(): string {
  // Built from the same discrete variables the legacy stack used, so the
  // operator's .env keeps working unchanged. Credentials are URL-encoded to
  // survive special characters.
  const user = encodeURIComponent(env.POSTGRES_USER);
  const pass = encodeURIComponent(env.POSTGRES_PASSWORD);
  return `postgresql://${user}:${pass}@${env.DB_HOST}:${env.DB_PORT}/${env.POSTGRES_DB}`;
}

// Prisma reads DATABASE_URL from the environment; publish the derived URL so
// both the client and the CLI (migrate deploy) agree on it.
process.env.DATABASE_URL ??= buildDatabaseUrl();

export const config = Object.freeze({
  nodeEnv: env.NODE_ENV,
  port: env.PORT,
  logLevel: env.LOG_LEVEL,
  cookieSecure: env.COOKIE_SECURE,
  sessionTtlMs: env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  bootstrapAdmin: {
    username: env.ADMIN_USERNAME,
    password: env.ADMIN_PASSWORD,
  },
});

export type AppConfig = typeof config;
