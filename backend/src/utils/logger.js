import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';

const errorLogPath = path.join(env.logsDir, 'error.log');

export async function logError(error, context = {}) {
  try {
    await fs.mkdir(env.logsDir, { recursive: true });
    const entry = {
      timestamp: new Date().toISOString(),
      message: error?.message || String(error),
      statusCode: error?.statusCode || 500,
      stack: error?.stack || null,
      ...context,
    };
    await fs.appendFile(errorLogPath, `${JSON.stringify(entry)}\n`, 'utf8');
  } catch (fsErr) {
    console.error('Failed to write to error.log:', fsErr.message);
  }
}

export function getErrorLogPath() {
  return errorLogPath;
}
