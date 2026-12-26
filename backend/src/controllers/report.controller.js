import { streamBorrowingHistoryCsv } from '../services/csv.service.js';

export async function exportHistoryCsv(_req, res, next) {
  try {
    await streamBorrowingHistoryCsv(res);
  } catch (err) {
    next(err);
  }
}
