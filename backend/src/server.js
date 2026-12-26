import { env } from './config/env.js';
import app from './app.js';
import { ensureInitialized } from './db/bootstrap.js';
import { closeDb } from './db/sqlite.js';
import { closeMongo } from './db/mongo.js';

async function startServer() {
  await ensureInitialized();
  console.log(`SQLite database ready at: ${env.databasePath}`);

  const server = app.listen(env.port, () => {
    console.log(`Library API server running on http://localhost:${env.port}`);
    console.log(`CORS allowed origin: ${env.frontendUrl}`);
  });

  const shutdown = async (signal) => {
    console.log(`\nReceived ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await closeMongo();
      closeDb();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

if (!env.isVercel) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default app;
