import { loginUser, registerStudent } from '../services/auth.service.js';

export async function register(req, res, next) {
  try {
    const data = await registerStudent(req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const data = await loginUser(req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res) {
  res.status(200).json({ success: true, data: { user: req.user } });
}
