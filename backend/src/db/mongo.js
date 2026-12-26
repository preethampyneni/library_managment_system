import { MongoClient } from 'mongodb';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { logError } from '../utils/logger.js';

let client = null;
let db = null;

function extractDbName(uri) {
  try {
    const parsed = new URL(uri);
    const dbName = parsed.pathname.replace(/^\//, '').trim();
    return dbName || 'library_management';
  } catch {
    return 'library_management';
  }
}

export async function connectMongo(uri = env.mongodbUri, options = {}) {
  if (db) {
    return db;
  }
  if (!uri) {
    console.warn('MONGODB_URI is not set. MongoDB features (reviews, activity logs) are unavailable.');
    return null;
  }

  try {
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: options.serverSelectionTimeoutMS ?? 5000,
    });
    await client.connect();
    const dbName = options.dbName || extractDbName(uri);
    db = client.db(dbName);
    await ensureIndexes(db);
    console.log(`Connected to MongoDB database: ${dbName}`);
    return db;
  } catch (err) {
    client = null;
    db = null;
    await logError(err, { source: 'mongo.connect' });
    if (options.throwOnError) {
      throw err;
    }
    console.warn(`MongoDB connection failed (${err.message}). Continuing without MongoDB.`);
    return null;
  }
}

async function ensureIndexes(database) {
  await Promise.all([
    database.collection('reviews').createIndex({ bookId: 1, userId: 1 }, { unique: true }),
    database.collection('reviews').createIndex({ bookId: 1, createdAt: -1 }),
    database.collection('activity_logs').createIndex({ createdAt: -1 }),
    database.collection('activity_logs').createIndex({ action: 1 }),
    database.collection('activity_logs').createIndex({ actorId: 1 }),
  ]);
}

export function isMongoConnected() {
  return Boolean(db);
}

export function getMongoDb() {
  return db;
}

export function requireMongoDb() {
  if (!db) {
    throw new AppError(
      'MongoDB is currently unavailable. Please ensure MongoDB is running and MONGODB_URI is configured.',
      503
    );
  }
  return db;
}

export function getReviewsCollection() {
  return requireMongoDb().collection('reviews');
}

export function getActivityLogsCollection() {
  if (!db) {
    return null;
  }
  return db.collection('activity_logs');
}

export async function closeMongo() {
  if (client) {
    await client.close();
    client = null;
  }
  db = null;
}

export function setMongoDbForTests(mockDb) {
  if (env.nodeEnv !== 'test') {
    throw new Error('setMongoDbForTests can only be used when NODE_ENV=test.');
  }
  db = mockDb;
}
