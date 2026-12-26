import { env } from '../config/env.js';
import { isMongoConnected, connectMongo } from './mongo.js';
import { runSeed } from './seed.js';
import { initDb } from './sqlite.js';

let initPromise = null;

/**
 * Idempotently initializes SQLite, runs initial seed on an empty database,
 * and connects MongoDB. Safe for both long-running servers and Vercel Serverless
 * cold starts.
 */
export function ensureInitialized() {
  if (env.nodeEnv === 'test') {
    return Promise.resolve();
  }

  if (!initPromise) {
    initPromise = (async () => {
      const db = initDb();

      const userCountRow = db.prepare('SELECT COUNT(*) AS count FROM users').get();
      if (userCountRow.count === 0 && env.adminUsername && env.adminPassword) {
        const seeded = await runSeed(db);
        console.log('Initial database seed complete:', seeded);
      }

      if (!isMongoConnected() && env.mongodbUri) {
        await connectMongo(env.mongodbUri);
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }

  return initPromise;
}
