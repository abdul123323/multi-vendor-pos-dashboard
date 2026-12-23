import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';

async function main() {
  await connectDB();
  const app = createApp();
  const server = app.listen(env.PORT, () => console.log(`[server] RetailPro API listening on http://localhost:${env.PORT}/api (${env.NODE_ENV})`));
  const shutdown = async (sig) => {
    console.log(`[server] ${sig} received, shutting down`);
    server.close(async () => { await disconnectDB(); process.exit(0); });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  ['SIGINT', 'SIGTERM'].forEach((s) => process.on(s, () => shutdown(s)));
}
main().catch((e) => { console.error('[server] failed to start:', e.message); process.exit(1); });
process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e));
