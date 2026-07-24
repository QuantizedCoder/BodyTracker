import { config } from './config.js';
import { buildApp } from './app.js';
import { authService } from './services/auth.service.js';
import { disconnect } from './database/client.js';

const SESSION_PURGE_INTERVAL_MS = 6 * 60 * 60 * 1000;

async function main(): Promise<void> {
  const app = await buildApp();

  await authService
    .ensureBootstrapAdmin()
    .catch((e) => app.log.error(e, 'bootstrap admin check failed'));

  await authService
    .purgeExpiredSessions()
    .catch((e) => app.log.error(e, 'session purge failed'));
  setInterval(() => {
    authService.purgeExpiredSessions().catch((e) => app.log.error(e, 'session purge failed'));
  }, SESSION_PURGE_INTERVAL_MS).unref();

  await app.listen({ port: config.port, host: '0.0.0.0' });

  const shutdown = async (signal: string) => {
    app.log.info(`${signal} received — shutting down`);
    await app.close();
    await disconnect();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

main().catch((e) => {
  console.error('fatal startup error:', e);
  process.exit(1);
});
