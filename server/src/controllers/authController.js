import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });
const signToken = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const fail = (res, status, message) => res.status(status).json({ message });
const text = (value) => (typeof value === 'string' ? value.trim() : '');

export async function register(req, res, next) {
  try {
    const name = text(req.body?.name);
    const email = text(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!name || name.length > 60) return fail(res, 400, 'Enter a name of up to 60 characters');
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail(res, 400, 'Enter a valid email address');
    if (password.length < 8 || Buffer.byteLength(password) > 72) {
      return fail(res, 400, 'Use a password of 8 to 72 characters');
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash });
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return fail(res, 409, 'This email is already registered');
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const email = text(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const user = await User.findOne({ email }).select('+passwordHash');
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) return fail(res, 401, 'Email or password is incorrect');
    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (error) {
    next(error);
  }
}

export const me = (req, res) => res.json({ user: publicUser(req.user) });
