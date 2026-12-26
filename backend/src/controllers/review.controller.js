import {
  createReview,
  deleteReview,
  listReviewsForBook,
  updateReview,
} from '../services/review.service.js';

export async function listByBook(req, res, next) {
  try {
    const { id } = req.validatedParams || req.params;
    const query = req.validatedQuery || req.query;
    const data = await listReviewsForBook(Number(id), query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createForBook(req, res, next) {
  try {
    const { id } = req.validatedParams || req.params;
    const review = await createReview(Number(id), req.body, req.user);
    res.status(201).json({ success: true, data: { review } });
  } catch (err) {
    next(err);
  }
}

export async function update(req, res, next) {
  try {
    const { id } = req.validatedParams || req.params;
    const review = await updateReview(id, req.body, req.user);
    res.status(200).json({ success: true, data: { review } });
  } catch (err) {
    next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const { id } = req.validatedParams || req.params;
    const data = await deleteReview(id, req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
