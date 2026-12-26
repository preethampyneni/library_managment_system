import { parse } from 'csv-parse';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { Readable, Transform, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { getDb } from '../db/sqlite.js';
import { toCsvRow } from '../utils/csv.js';
import { isOverdue, nowUtcIso } from '../utils/dates.js';
import { logError } from '../utils/logger.js';
import { createBookSchema } from '../validators/book.validator.js';
import { recordActivity } from './activity.service.js';

/**
 * Streams an uploaded CSV file through csv-parse using Node stream pipeline,
 * inserts valid book rows, collects rejected rows, and always deletes the temp file.
 */
export async function importBooksFromCsv(filePath, actor) {
  const db = getDb();
  const findByIsbnStmt = db.prepare('SELECT id FROM books WHERE isbn = ?');
  const insertStmt = db.prepare(
    `INSERT INTO books (title, author, isbn, category, total_copies, available_copies, is_deleted, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`
  );

  const rejectedRows = [];
  const importedBooks = [];
  const seenIsbns = new Set();
  let rowNumber = 1; // Row 1 is header

  const parser = parse({
    columns: (headers) => headers.map((h) => String(h).trim().toLowerCase()),
    trim: true,
    skip_empty_lines: true,
    relax_column_count: true,
    bom: true,
  });

  const processor = new Writable({
    objectMode: true,
    write(rawRow, _encoding, callback) {
      rowNumber += 1;
      const currentRow = rowNumber;

      try {
        const candidate = {
          title: rawRow.title ?? '',
          author: rawRow.author ?? '',
          isbn: rawRow.isbn ?? '',
          category: rawRow.category ?? '',
          total_copies: rawRow.total_copies ?? rawRow.copies ?? '',
        };

        const parsed = createBookSchema.safeParse(candidate);
        if (!parsed.success) {
          const reason = parsed.error.issues
            .map((i) => `${i.path.join('.')}: ${i.message}`)
            .join('; ');
          rejectedRows.push({ row: currentRow, data: candidate, reason });
          return callback();
        }

        const bookData = parsed.data;
        if (seenIsbns.has(bookData.isbn) || findByIsbnStmt.get(bookData.isbn)) {
          rejectedRows.push({
            row: currentRow,
            data: bookData,
            reason: `Duplicate ISBN '${bookData.isbn}'.`,
          });
          return callback();
        }

        const now = nowUtcIso();
        const result = insertStmt.run(
          bookData.title,
          bookData.author,
          bookData.isbn,
          bookData.category,
          bookData.total_copies,
          bookData.total_copies,
          now,
          now
        );

        seenIsbns.add(bookData.isbn);
        importedBooks.push({
          id: Number(result.lastInsertRowid),
          ...bookData,
          available_copies: bookData.total_copies,
        });
        return callback();
      } catch (err) {
        rejectedRows.push({
          row: currentRow,
          data: rawRow,
          reason: err.message || 'Failed to insert row.',
        });
        return callback();
      }
    },
  });

  try {
    await pipeline(fs.createReadStream(filePath), parser, processor);
  } finally {
    try {
      await fsp.unlink(filePath);
    } catch (unlinkErr) {
      await logError(unlinkErr, { source: 'csv.import.unlink', filePath });
    }
  }

  await recordActivity({
    action: 'BOOKS_IMPORTED',
    actor,
    targetType: 'book',
    targetId: null,
    details: {
      importedCount: importedBooks.length,
      rejectedCount: rejectedRows.length,
    },
  });

  return {
    importedCount: importedBooks.length,
    rejectedCount: rejectedRows.length,
    importedBooks,
    rejectedRows,
  };
}

/**
 * Streams borrowing history as a formula-injection-safe CSV directly to the HTTP response
 * using Node Readable + Transform streams and pipeline.
 */
export async function streamBorrowingHistoryCsv(res) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT br.id, br.status, br.requested_at, br.decided_at, br.borrowed_at, br.due_date, br.returned_at,
              u.name AS student_name, u.email AS student_email, u.student_id AS student_code,
              b.title AS book_title, b.author AS book_author, b.isbn AS book_isbn, b.category AS book_category
       FROM borrow_requests br
       JOIN users u ON u.id = br.user_id
       JOIN books b ON b.id = br.book_id
       ORDER BY br.requested_at DESC, br.id DESC`
    )
    .all();

  const headers = [
    'Request ID',
    'Student Name',
    'Student ID',
    'Student Email',
    'Book Title',
    'Author',
    'ISBN',
    'Category',
    'Status',
    'Overdue',
    'Requested At (UTC)',
    'Decided At (UTC)',
    'Borrowed At (UTC)',
    'Due Date (UTC)',
    'Returned At (UTC)',
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="borrowing-history.csv"');
  res.write(toCsvRow(headers));

  const nowMs = Date.now();
  const source = Readable.from(rows);
  const formatter = new Transform({
    objectMode: true,
    transform(row, _encoding, callback) {
      const overdue = isOverdue(row.status, row.due_date, nowMs) ? 'Yes' : 'No';
      const line = toCsvRow([
        row.id,
        row.student_name,
        row.student_code,
        row.student_email,
        row.book_title,
        row.book_author,
        row.book_isbn,
        row.book_category,
        row.status,
        overdue,
        row.requested_at,
        row.decided_at,
        row.borrowed_at,
        row.due_date,
        row.returned_at,
      ]);
      callback(null, line);
    },
  });

  await pipeline(source, formatter, res);
}
