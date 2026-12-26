import { getDb } from '../db/sqlite.js';
import { AppError } from '../utils/AppError.js';
import { addDaysUtcIso, isOverdue, nowUtcIso } from '../utils/dates.js';
import { recordActivity } from './activity.service.js';

const MAX_ACTIVE_REQUESTS = 3;
const LOAN_DAYS = 14;

function decorateRequest(row, nowMs = Date.now()) {
  if (!row) return null;
  return {
    ...row,
    is_overdue: isOverdue(row.status, row.due_date, nowMs),
  };
}

export async function createBorrowRequest(bookId, student) {
  const db = getDb();

  const tx = db.transaction(() => {
    const book = db
      .prepare('SELECT id, title, author, isbn, available_copies, is_deleted FROM books WHERE id = ?')
      .get(bookId);

    if (!book || book.is_deleted === 1) {
      throw new AppError('Book not found.', 404);
    }

    if (book.available_copies <= 0) {
      throw new AppError('No copies of this book are currently available.', 409);
    }

    const duplicate = db
      .prepare(
        `SELECT id, status FROM borrow_requests
         WHERE user_id = ? AND book_id = ? AND status IN ('pending', 'approved')`
      )
      .get(student.id, bookId);

    if (duplicate) {
      throw new AppError(
        `You already have an active (${duplicate.status}) request for this book.`,
        409
      );
    }

    const activeCountRow = db
      .prepare(
        `SELECT COUNT(*) AS count FROM borrow_requests
         WHERE user_id = ? AND status IN ('pending', 'approved')`
      )
      .get(student.id);

    if (activeCountRow.count >= MAX_ACTIVE_REQUESTS) {
      throw new AppError(
        `You can hold at most ${MAX_ACTIVE_REQUESTS} active (pending or approved) requests at a time.`,
        409
      );
    }

    const requestedAt = nowUtcIso();
    const result = db
      .prepare(
        `INSERT INTO borrow_requests (user_id, book_id, status, requested_at)
         VALUES (?, ?, 'pending', ?)`
      )
      .run(student.id, bookId, requestedAt);

    const request = db
      .prepare(
        `SELECT br.id, br.user_id, br.book_id, br.status, br.requested_at, br.decided_at,
                br.borrowed_at, br.due_date, br.returned_at,
                b.title AS book_title, b.author AS book_author, b.isbn AS book_isbn, b.category AS book_category
         FROM borrow_requests br
         JOIN books b ON b.id = br.book_id
         WHERE br.id = ?`
      )
      .get(Number(result.lastInsertRowid));

    return { request: decorateRequest(request), bookTitle: book.title };
  });

  const { request, bookTitle } = tx();

  await recordActivity({
    action: 'REQUEST_CREATED',
    actor: student,
    targetType: 'request',
    targetId: request.id,
    details: { bookId, bookTitle },
  });

  return request;
}

export function listStudentRequests(studentId) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT br.id, br.user_id, br.book_id, br.status, br.requested_at, br.decided_at,
              br.borrowed_at, br.due_date, br.returned_at,
              b.title AS book_title, b.author AS book_author, b.isbn AS book_isbn,
              b.category AS book_category, b.available_copies, b.total_copies
       FROM borrow_requests br
       JOIN books b ON b.id = br.book_id
       WHERE br.user_id = ?
       ORDER BY br.requested_at DESC, br.id DESC`
    )
    .all(studentId);

  const nowMs = Date.now();
  return rows.map((row) => decorateRequest(row, nowMs));
}

export function listAllRequests({ status = '', overdue = '', search = '' }) {
  const db = getDb();
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('br.status = ?');
    params.push(status);
  }

  if (search) {
    const pattern = `%${search}%`;
    conditions.push(
      '(u.name LIKE ? OR u.email LIKE ? OR u.student_id LIKE ? OR b.title LIKE ? OR b.author LIKE ?)'
    );
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT br.id, br.user_id, br.book_id, br.status, br.requested_at, br.decided_at,
              br.borrowed_at, br.due_date, br.returned_at,
              u.name AS student_name, u.email AS student_email, u.student_id AS student_code,
              b.title AS book_title, b.author AS book_author, b.isbn AS book_isbn,
              b.category AS book_category, b.available_copies, b.total_copies
       FROM borrow_requests br
       JOIN users u ON u.id = br.user_id
       JOIN books b ON b.id = br.book_id
       ${whereClause}
       ORDER BY br.requested_at DESC, br.id DESC`
    )
    .all(...params);

  const nowMs = Date.now();
  let items = rows.map((row) => decorateRequest(row, nowMs));

  if (overdue === 'true') {
    items = items.filter((item) => item.is_overdue);
  } else if (overdue === 'false') {
    items = items.filter((item) => !item.is_overdue);
  }

  return items;
}

export async function approveRequest(requestId, admin) {
  const db = getDb();

  const tx = db.transaction(() => {
    const existing = db
      .prepare('SELECT * FROM borrow_requests WHERE id = ?')
      .get(requestId);

    if (!existing) {
      throw new AppError('Borrow request not found.', 404);
    }

    if (existing.status !== 'pending') {
      throw new AppError(`Cannot approve a request with status '${existing.status}'.`, 409);
    }

    const book = db
      .prepare('SELECT id, title, available_copies, is_deleted FROM books WHERE id = ?')
      .get(existing.book_id);

    if (!book || book.is_deleted === 1) {
      throw new AppError('This book has been removed and cannot be approved.', 409);
    }

    if (book.available_copies <= 0) {
      throw new AppError('No copies are currently available to approve this request.', 409);
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const dueDateIso = addDaysUtcIso(LOAN_DAYS, now);

    const bookUpdate = db
      .prepare(
        `UPDATE books
         SET available_copies = available_copies - 1, updated_at = ?
         WHERE id = ? AND available_copies > 0 AND is_deleted = 0`
      )
      .run(nowIso, existing.book_id);

    if (bookUpdate.changes !== 1) {
      throw new AppError('No copies are currently available to approve this request.', 409);
    }

    const reqUpdate = db
      .prepare(
        `UPDATE borrow_requests
         SET status = 'approved', decided_at = ?, borrowed_at = ?, due_date = ?
         WHERE id = ? AND status = 'pending'`
      )
      .run(nowIso, nowIso, dueDateIso, requestId);

    if (reqUpdate.changes !== 1) {
      throw new AppError('Request could not be approved because its status changed.', 409);
    }

    const updated = db
      .prepare(
        `SELECT br.id, br.user_id, br.book_id, br.status, br.requested_at, br.decided_at,
                br.borrowed_at, br.due_date, br.returned_at,
                u.name AS student_name, u.email AS student_email, u.student_id AS student_code,
                b.title AS book_title, b.author AS book_author, b.available_copies, b.total_copies
         FROM borrow_requests br
         JOIN users u ON u.id = br.user_id
         JOIN books b ON b.id = br.book_id
         WHERE br.id = ?`
      )
      .get(requestId);

    return decorateRequest(updated);
  });

  const request = tx();

  await recordActivity({
    action: 'REQUEST_APPROVED',
    actor: admin,
    targetType: 'request',
    targetId: request.id,
    details: {
      bookId: request.book_id,
      bookTitle: request.book_title,
      studentName: request.student_name,
      dueDate: request.due_date,
    },
  });

  return request;
}

export async function rejectRequest(requestId, admin) {
  const db = getDb();

  const tx = db.transaction(() => {
    const existing = db
      .prepare('SELECT * FROM borrow_requests WHERE id = ?')
      .get(requestId);

    if (!existing) {
      throw new AppError('Borrow request not found.', 404);
    }

    if (existing.status !== 'pending') {
      throw new AppError(`Cannot reject a request with status '${existing.status}'.`, 409);
    }

    const nowIso = nowUtcIso();
    const result = db
      .prepare(
        `UPDATE borrow_requests
         SET status = 'rejected', decided_at = ?
         WHERE id = ? AND status = 'pending'`
      )
      .run(nowIso, requestId);

    if (result.changes !== 1) {
      throw new AppError('Request could not be rejected because its status changed.', 409);
    }

    const updated = db
      .prepare(
        `SELECT br.id, br.user_id, br.book_id, br.status, br.requested_at, br.decided_at,
                br.borrowed_at, br.due_date, br.returned_at,
                u.name AS student_name, u.email AS student_email, u.student_id AS student_code,
                b.title AS book_title, b.author AS book_author
         FROM borrow_requests br
         JOIN users u ON u.id = br.user_id
         JOIN books b ON b.id = br.book_id
         WHERE br.id = ?`
      )
      .get(requestId);

    return decorateRequest(updated);
  });

  const request = tx();

  await recordActivity({
    action: 'REQUEST_REJECTED',
    actor: admin,
    targetType: 'request',
    targetId: request.id,
    details: {
      bookId: request.book_id,
      bookTitle: request.book_title,
      studentName: request.student_name,
    },
  });

  return request;
}

export async function returnBook(requestId, student) {
  const db = getDb();

  const tx = db.transaction(() => {
    const existing = db
      .prepare('SELECT * FROM borrow_requests WHERE id = ?')
      .get(requestId);

    if (!existing) {
      throw new AppError('Borrow request not found.', 404);
    }

    if (existing.user_id !== student.id) {
      throw new AppError('You can only return your own borrowed books.', 403);
    }

    if (existing.status !== 'approved') {
      throw new AppError('Only an approved borrowed book can be returned.', 409);
    }

    const nowIso = nowUtcIso();
    const reqUpdate = db
      .prepare(
        `UPDATE borrow_requests
         SET status = 'returned', returned_at = ?
         WHERE id = ? AND status = 'approved'`
      )
      .run(nowIso, requestId);

    if (reqUpdate.changes !== 1) {
      throw new AppError('Book has already been returned or cannot be returned.', 409);
    }

    db.prepare(
      `UPDATE books
       SET available_copies = MIN(total_copies, available_copies + 1), updated_at = ?
       WHERE id = ?`
    ).run(nowIso, existing.book_id);

    const updated = db
      .prepare(
        `SELECT br.id, br.user_id, br.book_id, br.status, br.requested_at, br.decided_at,
                br.borrowed_at, br.due_date, br.returned_at,
                b.title AS book_title, b.author AS book_author, b.available_copies, b.total_copies
         FROM borrow_requests br
         JOIN books b ON b.id = br.book_id
         WHERE br.id = ?`
      )
      .get(requestId);

    return decorateRequest(updated);
  });

  const request = tx();

  await recordActivity({
    action: 'BOOK_RETURNED',
    actor: student,
    targetType: 'request',
    targetId: request.id,
    details: {
      bookId: request.book_id,
      bookTitle: request.book_title,
    },
  });

  return request;
}
