import {
  approveRequest,
  createBorrowRequest,
  listAllRequests,
  listStudentRequests,
  rejectRequest,
  returnBook,
} from '../services/request.service.js';

export async function create(req, res, next) {
  try {
    const request = await createBorrowRequest(req.body.book_id, req.user);
    res.status(201).json({ success: true, data: { request } });
  } catch (err) {
    next(err);
  }
}

export function myRequests(req, res, next) {
  try {
    const items = listStudentRequests(req.user.id);
    res.status(200).json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
}

export function listAll(req, res, next) {
  try {
    const query = req.validatedQuery || req.query;
    const items = listAllRequests(query);
    res.status(200).json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
}

export async function approve(req, res, next) {
  try {
    const { id } = req.validatedParams || req.params;
    const request = await approveRequest(Number(id), req.user);
    res.status(200).json({ success: true, data: { request } });
  } catch (err) {
    next(err);
  }
}

export async function reject(req, res, next) {
  try {
    const { id } = req.validatedParams || req.params;
    const request = await rejectRequest(Number(id), req.user);
    res.status(200).json({ success: true, data: { request } });
  } catch (err) {
    next(err);
  }
}

export async function returnLoan(req, res, next) {
  try {
    const { id } = req.validatedParams || req.params;
    const request = await returnBook(Number(id), req.user);
    res.status(200).json({ success: true, data: { request } });
  } catch (err) {
    next(err);
  }
}
