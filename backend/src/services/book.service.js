import { getDb } from '../db/sqlite.js';
import { AppError } from '../utils/AppError.js';
import { nowUtcIso } from '../utils/dates.js';
import { recordActivity } from './activity.service.js';

export function listBooks({ search = '', available = '', page = 1, limit = 12 }) {
  const db = getDb();
  const conditions = ['is_deleted = 0'];
  const params = [];

  if (search) {
    const pattern = `%${search}%`;
    conditions.push('(title LIKE ? OR author LIKE ?)');
    params.push(pattern, pattern);
  }

  if (available === 'true') {
    conditions.push('available_copies > 0');
  } else if (available === 'false') {
    conditions.push('available_copies = 0');
  }

  const whereClause = conditions.join(' AND ');
  const offset = (page - 1) * limit;

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS count FROM books WHERE ${whereClause}`)
    .get(...params);

  const items = db
    .prepare(
      `SELECT id, title, author, isbn, category, total_copies, available_copies, created_at, updated_at
       FROM books
       WHERE ${whereClause}
       ORDER BY title ASC, id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  const total = totalRow.count;
  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export function getBookById(id) {
  const db = getDb();
  const book = db
    .prepare(
      `SELECT id, title, author, isbn, category, total_copies, available_copies, created_at, updated_at
       FROM books
       WHERE id = ? AND is_deleted = 0`
    )
    .get(id);

  if (!book) {
    throw new AppError('Book not found.', 404);
  }
  return book;
}

export async function createBook(payload, actor) {
  const db = getDb();
  const existing = db.prepare('SELECT id, is_deleted FROM books WHERE isbn = ?').get(payload.isbn);
  if (existing) {
    throw new AppError('A book with this ISBN already exists.', 409);
  }

  const now = nowUtcIso();
  const result = db
    .prepare(
      `INSERT INTO books (title, author, isbn, category, total_copies, available_copies, is_deleted, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`
    )
    .run(
      payload.title,
      payload.author,
      payload.isbn,
      payload.category,
      payload.total_copies,
      payload.total_copies,
      now,
      now
    );

  const book = getBookById(Number(result.lastInsertRowid));

  await recordActivity({
    action: 'BOOK_CREATED',
    actor,
    targetType: 'book',
    targetId: book.id,
    details: { title: book.title, author: book.author, isbn: book.isbn, total_copies: book.total_copies },
  });

  return book;
}

export async function updateBook(id, payload, actor) {
  const db = getDb();
  const tx = db.transaction(() => {
    const existing = db
      .prepare('SELECT * FROM books WHERE id = ? AND is_deleted = 0')
      .get(id);

    if (!existing) {
      throw new AppError('Book not found.', 404);
    }

    if (payload.isbn && payload.isbn !== existing.isbn) {
      const duplicate = db
        .prepare('SELECT id FROM books WHERE isbn = ? AND id != ?')
        .get(payload.isbn, id);
      if (duplicate) {
        throw new AppError('Another book with this ISBN already exists.', 409);
      }
    }

    let nextTotal = existing.total_copies;
    let nextAvailable = existing.available_copies;

    if (payload.total_copies !== undefined) {
      const currentlyBorrowed = existing.total_copies - existing.available_copies;
      if (payload.total_copies < currentlyBorrowed) {
        throw new AppError(
          `Cannot set total copies to ${payload.total_copies} because ${currentlyBorrowed} ${
            currentlyBorrowed === 1 ? 'copy is' : 'copies are'
          } currently borrowed.`,
          409
        );
      }
      const delta = payload.total_copies - existing.total_copies;
      nextTotal = payload.total_copies;
      nextAvailable = existing.available_copies + delta;
    }

    const updatedAt = nowUtcIso();
    db.prepare(
      `UPDATE books
       SET title = ?, author = ?, isbn = ?, category = ?, total_copies = ?, available_copies = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      payload.title ?? existing.title,
      payload.author ?? existing.author,
      payload.isbn ?? existing.isbn,
      payload.category ?? existing.category,
      nextTotal,
      nextAvailable,
      updatedAt,
      id
    );

    return db
      .prepare(
        `SELECT id, title, author, isbn, category, total_copies, available_copies, created_at, updated_at
         FROM books
         WHERE id = ?`
      )
      .get(id);
  });

  const book = tx();

  await recordActivity({
    action: 'BOOK_UPDATED',
    actor,
    targetType: 'book',
    targetId: book.id,
    details: { title: book.title, changes: payload },
  });

  return book;
}

export async function softDeleteBook(id, actor) {
  const db = getDb();
  const tx = db.transaction(() => {
    const existing = db
      .prepare('SELECT * FROM books WHERE id = ? AND is_deleted = 0')
      .get(id);

    if (!existing) {
      throw new AppError('Book not found.', 404);
    }

    const activeBorrowRow = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM borrow_requests
         WHERE book_id = ? AND status = 'approved'`
      )
      .get(id);

    if (activeBorrowRow.count > 0 || existing.available_copies < existing.total_copies) {
      throw new AppError('Cannot delete a book while copies are currently borrowed.', 409);
    }

    const now = nowUtcIso();
    db.prepare('UPDATE books SET is_deleted = 1, updated_at = ? WHERE id = ?').run(now, id);

    const rejectResult = db
      .prepare(
        `UPDATE borrow_requests
         SET status = 'rejected', decided_at = ?
         WHERE book_id = ? AND status = 'pending'`
      )
      .run(now, id);

    return {
      id: existing.id,
      title: existing.title,
      isbn: existing.isbn,
      rejectedPendingRequests: rejectResult.changes,
    };
  });

  const deleted = tx();

  await recordActivity({
    action: 'BOOK_DELETED',
    actor,
    targetType: 'book',
    targetId: deleted.id,
    details: {
      title: deleted.title,
      isbn: deleted.isbn,
      rejectedPendingRequests: deleted.rejectedPendingRequests,
    },
  });

  return deleted;
}
