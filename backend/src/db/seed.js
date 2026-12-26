import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { initDb, closeDb } from './sqlite.js';
import { nowUtcIso } from '../utils/dates.js';

const SEED_STUDENTS = [
  {
    name: 'Aarav Sharma',
    email: 'aarav.sharma@student.edu',
    student_id: 'STU-2026-001',
    password: 'Password@123',
  },
  {
    name: 'Diya Patel',
    email: 'diya.patel@student.edu',
    student_id: 'STU-2026-002',
    password: 'Password@123',
  },
];

const SEED_BOOKS = [
  {
    title: 'Clean Code',
    author: 'Robert C. Martin',
    isbn: '978-0132350884',
    category: 'Software Engineering',
    total_copies: 4,
  },
  {
    title: 'Designing Data-Intensive Applications',
    author: 'Martin Kleppmann',
    isbn: '978-1449373320',
    category: 'Databases',
    total_copies: 3,
  },
  {
    title: 'Introduction to Algorithms',
    author: 'Thomas H. Cormen',
    isbn: '978-0262046305',
    category: 'Computer Science',
    total_copies: 5,
  },
  {
    title: 'You Don\'t Know JS Yet: Get Started',
    author: 'Kyle Simpson',
    isbn: '978-1091210099',
    category: 'JavaScript',
    total_copies: 3,
  },
  {
    title: 'Node.js Design Patterns',
    author: 'Mario Casciaro',
    isbn: '978-1839214110',
    category: 'Backend Development',
    total_copies: 2,
  },
  {
    title: 'Database System Concepts',
    author: 'Abraham Silberschatz',
    isbn: '978-0078022159',
    category: 'Databases',
    total_copies: 4,
  },
  {
    title: 'The Pragmatic Programmer',
    author: 'David Thomas & Andrew Hunt',
    isbn: '978-0135957059',
    category: 'Software Engineering',
    total_copies: 3,
  },
  {
    title: 'Operating System Concepts',
    author: 'Abraham Silberschatz',
    isbn: '978-1119800361',
    category: 'Systems',
    total_copies: 3,
  },
  {
    title: 'Computer Networking: A Top-Down Approach',
    author: 'James F. Kurose',
    isbn: '978-0136681557',
    category: 'Networking',
    total_copies: 4,
  },
  {
    title: 'Learning React',
    author: 'Alex Banks & Eve Porcello',
    isbn: '978-1492051725',
    category: 'Frontend Development',
    total_copies: 2,
  },
];

export async function runSeed(db = initDb()) {
  const now = nowUtcIso();
  const summary = {
    adminCreated: false,
    studentsCreated: 0,
    booksCreated: 0,
  };

  if (!env.adminUsername || !env.adminPassword) {
    throw new Error('ADMIN_USERNAME and ADMIN_PASSWORD must be set in backend/.env before seeding.');
  }

  // 1. Seed admin (idempotent)
  const existingAdmin = db
    .prepare('SELECT id FROM users WHERE username = ?')
    .get(env.adminUsername);

  if (!existingAdmin) {
    const adminHash = await bcrypt.hash(env.adminPassword, 10);
    db.prepare(
      `INSERT INTO users (name, email, username, password_hash, role, student_id, created_at)
       VALUES (?, NULL, ?, ?, 'admin', NULL, ?)`
    ).run('Library Administrator', env.adminUsername, adminHash, now);
    summary.adminCreated = true;
  }

  // 2. Seed students (idempotent)
  const findStudentStmt = db.prepare(
    'SELECT id FROM users WHERE email = ? OR student_id = ?'
  );
  const insertStudentStmt = db.prepare(
    `INSERT INTO users (name, email, username, password_hash, role, student_id, created_at)
     VALUES (?, ?, NULL, ?, 'student', ?, ?)`
  );

  for (const student of SEED_STUDENTS) {
    const email = student.email.toLowerCase();
    if (!findStudentStmt.get(email, student.student_id)) {
      const passwordHash = await bcrypt.hash(student.password, 10);
      insertStudentStmt.run(student.name, email, passwordHash, student.student_id, now);
      summary.studentsCreated += 1;
    }
  }

  // 3. Seed books (idempotent by ISBN)
  const findBookStmt = db.prepare('SELECT id FROM books WHERE isbn = ?');
  const insertBookStmt = db.prepare(
    `INSERT INTO books (title, author, isbn, category, total_copies, available_copies, is_deleted, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`
  );

  for (const book of SEED_BOOKS) {
    if (!findBookStmt.get(book.isbn)) {
      insertBookStmt.run(
        book.title,
        book.author,
        book.isbn,
        book.category,
        book.total_copies,
        book.total_copies,
        now,
        now
      );
      summary.booksCreated += 1;
    }
  }

  return summary;
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isDirectRun) {
  runSeed()
    .then((summary) => {
      console.log('Seed complete:', summary);
    })
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => {
      closeDb();
    });
}
