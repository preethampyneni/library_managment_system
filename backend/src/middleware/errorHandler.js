import multer from 'multer';
import { ZodError } from 'zod';
import { logError } from '../utils/logger.js';

function resolveError(err) {
  if (err.isOperational && err.statusCode) {
    return { statusCode: err.statusCode, message: err.message };
  }

  if (err instanceof ZodError) {
    const msg = err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    return { statusCode: 400, message: msg || 'Invalid input.' };
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return { statusCode: 400, message: 'Uploaded file exceeds the 2 MB limit.' };
    }
    return { statusCode: 400, message: err.message };
  }

  if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return { statusCode: 409, message: 'A record with that unique value already exists.' };
  }

  if (err?.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    return { statusCode: 400, message: 'Referenced record does not exist.' };
  }

  if (err?.code === 'SQLITE_CONSTRAINT_CHECK') {
    return { statusCode: 400, message: 'Data violates a database constraint.' };
  }

  if (err?.code === 11000) {
    return { statusCode: 409, message: 'A duplicate record already exists.' };
  }

  if (err?.name === 'BSONError' || err?.name === 'CastError') {
    return { statusCode: 400, message: 'Invalid identifier format.' };
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return { statusCode: 400, message: 'Malformed JSON request body.' };
  }

  return { statusCode: 500, message: 'Internal server error.' };
}

export async function errorHandler(err, req, res, _next) {
  const { statusCode, message } = resolveError(err);

  await logError(err, {
    statusCode,
    method: req.method,
    url: req.originalUrl,
    userId: req.user?.id || null,
    userRole: req.user?.role || null,
  });

  if (res.headersSent) {
    return;
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
}
