import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getDb } from '../db/sqlite.js';
import { AppError } from '../utils/AppError.js';

export function authenticate(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authentication required.', 401));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new AppError('Authentication token is missing.', 401));
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const db = getDb();
    const user = db
      .prepare(
        `SELECT id, name, email, username, role, student_id, created_at
         FROM users
         WHERE id = ?`
      )
      .get(payload.sub);

    if (!user) {
      return next(new AppError('User account no longer exists.', 401));
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Session expired. Please log in again.', 401));
    }
    return next(new AppError('Invalid authentication token.', 401));
  }
}

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    return next();
  };
}
