import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getDb } from '../db/sqlite.js';
import { AppError } from '../utils/AppError.js';
import { nowUtcIso } from '../utils/dates.js';
import { recordActivity } from './activity.service.js';

function sanitizeUser(user) {
  if (!user) return null;
  const { password_hash: _passwordHash, ...safeUser } = user;
  return safeUser;
}

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export async function registerStudent({ name, email, student_id, password }) {
  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedStudentId = student_id.trim();

  const existing = db
    .prepare('SELECT id, email, student_id FROM users WHERE email = ? OR student_id = ?')
    .get(normalizedEmail, normalizedStudentId);

  if (existing) {
    if (existing.email && existing.email.toLowerCase() === normalizedEmail) {
      throw new AppError('An account with this email already exists.', 409);
    }
    throw new AppError('An account with this student ID already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const createdAt = nowUtcIso();

  // Always enforce student role regardless of any client input
  const result = db
    .prepare(
      `INSERT INTO users (name, email, username, password_hash, role, student_id, created_at)
       VALUES (?, ?, NULL, ?, 'student', ?, ?)`
    )
    .run(name.trim(), normalizedEmail, passwordHash, normalizedStudentId, createdAt);

  const user = db
    .prepare(
      `SELECT id, name, email, username, role, student_id, created_at
       FROM users
       WHERE id = ?`
    )
    .get(result.lastInsertRowid);

  const token = signToken(user);

  await recordActivity({
    action: 'STUDENT_REGISTERED',
    actor: user,
    targetType: 'auth',
    targetId: user.id,
    details: { email: user.email, student_id: user.student_id },
  });

  return { token, user };
}

export async function loginUser({ email, username, password }) {
  const db = getDb();
  let user = null;

  if (email) {
    user = db
      .prepare('SELECT * FROM users WHERE email = ? AND role = ?')
      .get(email.trim().toLowerCase(), 'student');
  } else if (username) {
    user = db
      .prepare('SELECT * FROM users WHERE username = ? AND role = ?')
      .get(username.trim(), 'admin');
  }

  if (!user) {
    throw new AppError('Invalid credentials.', 401);
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw new AppError('Invalid credentials.', 401);
  }

  const safeUser = sanitizeUser(user);
  const token = signToken(safeUser);

  await recordActivity({
    action: 'LOGIN',
    actor: safeUser,
    targetType: 'auth',
    targetId: safeUser.id,
    details: {
      role: safeUser.role,
      email: safeUser.email || undefined,
      username: safeUser.username || undefined,
    },
  });

  return { token, user: safeUser };
}
