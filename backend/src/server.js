import { env } from './config/env.js';
import app from './app.js';
import { closeDb, initDb } from './db/sqlite.js';
import { closeMongo, connectMongo } from './db/mongo.js';
import { runSeed } from './db/seed.js';

async function startServer() {
  const db = initDb();
  console.log(`SQLite database ready at: ${env.databasePath}`);

  const userCountRow = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (userCountRow.count === 0 && env.adminUsername && env.adminPassword) {
    const seeded = await runSeed(db);
    console.log('Initial database seed complete:', seeded);
  }

  await connectMongo(env.mongodbUri);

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

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
