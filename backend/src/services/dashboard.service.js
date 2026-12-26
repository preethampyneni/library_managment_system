import { getMongoDb } from '../db/mongo.js';
import { getDb } from '../db/sqlite.js';
import { AppError } from '../utils/AppError.js';
import { isOverdue } from '../utils/dates.js';
import { logError } from '../utils/logger.js';
import { recordActivity } from './activity.service.js';

export function getDashboardStats() {
  const db = getDb();

  const bookTotals = db
    .prepare(
      `SELECT
         COUNT(*) AS total_titles,
         COALESCE(SUM(total_copies), 0) AS total_copies,
         COALESCE(SUM(available_copies), 0) AS available_copies,
         COALESCE(SUM(total_copies - available_copies), 0) AS borrowed_copies
       FROM books
       WHERE is_deleted = 0`
    )
    .get();

  const studentRow = db
    .prepare(`SELECT COUNT(*) AS count FROM users WHERE role = 'student'`)
    .get();

  const pendingRow = db
    .prepare(`SELECT COUNT(*) AS count FROM borrow_requests WHERE status = 'pending'`)
    .get();

  const approvedRows = db
    .prepare(
      `SELECT br.id, br.user_id, br.book_id, br.status, br.borrowed_at, br.due_date,
              u.name AS student_name, u.email AS student_email, u.student_id AS student_code,
              b.title AS book_title, b.author AS book_author
       FROM borrow_requests br
       JOIN users u ON u.id = br.user_id
       JOIN books b ON b.id = br.book_id
       WHERE br.status = 'approved'
       ORDER BY br.due_date ASC`
    )
    .all();

  const nowMs = Date.now();
  const overdueItems = approvedRows
    .filter((row) => isOverdue(row.status, row.due_date, nowMs))
    .map((row) => ({ ...row, is_overdue: true }));

  return {
    total_titles: bookTotals.total_titles,
    total_copies: bookTotals.total_copies,
    available_copies: bookTotals.available_copies,
    borrowed_copies: bookTotals.borrowed_copies,
    registered_students: studentRow.count,
    pending_requests: pendingRow.count,
    overdue_books: overdueItems.length,
    overdue_items: overdueItems,
  };
}

export function listStudentsWithLoans() {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
         u.id,
         u.name,
         u.email,
         u.student_id,
         u.created_at,
         SUM(CASE WHEN br.status = 'approved' THEN 1 ELSE 0 END) AS active_loan_count,
         SUM(CASE WHEN br.status = 'pending' THEN 1 ELSE 0 END) AS pending_request_count,
         SUM(CASE WHEN br.status = 'returned' THEN 1 ELSE 0 END) AS returned_count
       FROM users u
       LEFT JOIN borrow_requests br ON br.user_id = u.id
       WHERE u.role = 'student'
       GROUP BY u.id
       ORDER BY u.name ASC, u.id ASC`
    )
    .all();

  return rows.map((row) => ({
    ...row,
    active_loan_count: row.active_loan_count || 0,
    pending_request_count: row.pending_request_count || 0,
    returned_count: row.returned_count || 0,
  }));
}

export async function deleteStudentById(studentUserId, actor) {
  const db = getDb();

  const tx = db.transaction(() => {
    const student = db
      .prepare(
        `SELECT id, name, email, student_id, role
         FROM users
         WHERE id = ? AND role = 'student'`
      )
      .get(studentUserId);

    if (!student) {
      throw new AppError('Student not found.', 404);
    }

    const activeLoanRow = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM borrow_requests
         WHERE user_id = ? AND status = 'approved'`
      )
      .get(studentUserId);

    if (activeLoanRow.count > 0) {
      throw new AppError(
        `Cannot delete student while they have ${activeLoanRow.count} active borrowed book${
          activeLoanRow.count === 1 ? '' : 's'
        }.`,
        409
      );
    }

    const reqDelete = db
      .prepare('DELETE FROM borrow_requests WHERE user_id = ?')
      .run(studentUserId);

    db.prepare(`DELETE FROM users WHERE id = ? AND role = 'student'`).run(studentUserId);

    return {
      id: student.id,
      name: student.name,
      email: student.email,
      student_id: student.student_id,
      deletedRequestsCount: reqDelete.changes,
    };
  });

  const deleted = tx();

  try {
    const mongoDb = getMongoDb();
    if (mongoDb) {
      await mongoDb.collection('reviews').deleteMany({ userId: studentUserId });
    }
  } catch (err) {
    await logError(err, { source: 'dashboard.deleteStudentById.mongoCleanup', studentUserId });
  }

  await recordActivity({
    action: 'STUDENT_DELETED',
    actor,
    targetType: 'student',
    targetId: deleted.id,
    details: {
      name: deleted.name,
      email: deleted.email,
      student_id: deleted.student_id,
      deletedRequestsCount: deleted.deletedRequestsCount,
    },
  });

  return deleted;
}
