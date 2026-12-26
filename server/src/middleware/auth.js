import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export async function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Please log in again' });
  }
  try {
    req.user = await User.findById(payload.id);
    if (!req.user) return res.status(401).json({ message: 'Please log in again' });
    next();
  } catch (error) {
    next(error);
  }
}
