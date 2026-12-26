import { listActivityLogs } from '../services/activity.service.js';

export async function list(req, res, next) {
  try {
    const query = req.validatedQuery || req.query;
    const data = await listActivityLogs(query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
