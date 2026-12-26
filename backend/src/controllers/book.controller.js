import {
  createBook,
  getBookById,
  listBooks,
  softDeleteBook,
  updateBook,
} from '../services/book.service.js';

export function list(req, res, next) {
  try {
    const query = req.validatedQuery || req.query;
    const data = listBooks(query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export function getOne(req, res, next) {
  try {
    const { id } = req.validatedParams || req.params;
    const book = getBookById(Number(id));
    res.status(200).json({ success: true, data: { book } });
  } catch (err) {
    next(err);
  }
}

export async function create(req, res, next) {
  try {
    const book = await createBook(req.body, req.user);
    res.status(201).json({ success: true, data: { book } });
  } catch (err) {
    next(err);
  }
}

export async function update(req, res, next) {
  try {
    const { id } = req.validatedParams || req.params;
    const book = await updateBook(Number(id), req.body, req.user);
    res.status(200).json({ success: true, data: { book } });
  } catch (err) {
    next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const { id } = req.validatedParams || req.params;
    const data = await softDeleteBook(Number(id), req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
