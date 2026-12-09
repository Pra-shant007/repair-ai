import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { AuthenticatedRequest, cookieOptions, sessionAge, sessionCookie } from '../middleware/auth';
import User, { IUser } from '../models/User';

const publicUser = (user: IUser) => ({ id: user.id, email: user.email, fullName: user.fullName });

function createSession(res: Response, user: IUser) {
  const token = jwt.sign({ id: user.id }, config.jwtSecret!, { expiresIn: sessionAge });
  res.cookie(sessionCookie, token, { ...cookieOptions, maxAge: sessionAge * 1000 });
  return { user: publicUser(user) };
}

function credentials(req: Request) {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  return { email, password };
}

export async function signUp(req: Request, res: Response) {
  const { email, password } = credentials(req);
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      !fullName || fullName.length > 100 || password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: 'Enter a valid email, a name up to 100 characters, and a password of at least 8 characters and at most 72 UTF-8 bytes.' });
  }
  try {
    const user = await User.create({ email, fullName, passwordHash: await bcrypt.hash(password, 12) });
    return res.status(201).json(createSession(res, user));
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      return res.status(409).json({ message: 'An account with that email already exists.' });
    }
    throw error;
  }
}

export async function signIn(req: Request, res: Response) {
  const { email, password } = credentials(req);
  if (!email || email.length > 254 || !password || Buffer.byteLength(password) > 72) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }
  const user = await User.findOne({ email });
  if (!user || !await bcrypt.compare(password, user.passwordHash)) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }
  return res.json(createSession(res, user));
}

export async function getProfile(req: AuthenticatedRequest, res: Response) {
  const user = await User.findById(req.user?.id);
  if (!user) return res.status(401).json({ message: 'Please sign in again.' });
  return res.json({ user: publicUser(user) });
}

export function signOut(_req: Request, res: Response) {
  res.clearCookie(sessionCookie, cookieOptions).sendStatus(204);
}
