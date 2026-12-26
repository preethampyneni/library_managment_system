import dotenv from 'dotenv';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..', '..');

dotenv.config({ path: path.join(backendRoot, '.env') });

if (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim()) {
  throw new Error('Fatal: JWT_SECRET environment variable is required. Refusing to start.');
}

const isVercel = Boolean(process.env.VERCEL);
const writableRoot = isVercel ? path.join(os.tmpdir(), 'library-management') : backendRoot;

const defaultDatabasePath = isVercel
  ? path.join(writableRoot, 'data', 'library.db')
  : path.resolve(backendRoot, './data/library.db');

const configuredDbPath = process.env.DATABASE_PATH
  ? path.resolve(backendRoot, process.env.DATABASE_PATH)
  : defaultDatabasePath;

export const env = {
  backendRoot,
  isVercel,
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:5173').trim(),
  jwtSecret: process.env.JWT_SECRET.trim(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  databasePath:
    isVercel && !configuredDbPath.startsWith(os.tmpdir()) ? defaultDatabasePath : configuredDbPath,
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  adminUsername: (process.env.ADMIN_USERNAME || '').trim(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  logsDir: path.join(writableRoot, 'logs'),
  uploadsDir: path.join(writableRoot, 'uploads'),
};
