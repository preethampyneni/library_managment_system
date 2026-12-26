import {
  deleteStudentById,
  getDashboardStats,
  listStudentsWithLoans,
} from '../services/dashboard.service.js';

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

export async function removeStudent(req, res, next) {
  try {
    const { id } = req.validatedParams || req.params;
    const data = await deleteStudentById(Number(id), req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
