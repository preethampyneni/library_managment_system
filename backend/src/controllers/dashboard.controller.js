import { getDashboardStats, listStudentsWithLoans } from '../services/dashboard.service.js';

export function stats(_req, res, next) {
  try {
    const data = getDashboardStats();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export function listStudents(_req, res, next) {
  try {
    const items = listStudentsWithLoans();
    res.status(200).json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
}
