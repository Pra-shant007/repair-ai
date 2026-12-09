import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { isValidObjectId } from 'mongoose';
import { config } from '../config/env';

export const sessionCookie = 'repair_session';
export const sessionAge = 7 * 24 * 60 * 60;
export const cookieOptions = {
  httpOnly: true,
  secure: config.production && process.env.ALLOW_INSECURE_HTTP !== 'true',
  sameSite: 'strict' as const,
  path: '/',
};

export interface AuthenticatedRequest extends Request {
  user?: { id: string };
}

export function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1]
    || req.headers.cookie?.match(/(?:^|;\s*)repair_session=([^;]+)/)?.[1];
  try {
    if (!token) throw new Error();
    const claims = jwt.verify(token, config.jwtSecret!, { algorithms: ['HS256'] });
    if (typeof claims === 'string' || typeof claims.id !== 'string' || !isValidObjectId(claims.id)) {
      throw new Error();
    }
    req.user = { id: claims.id };
    next();
  } catch {
    res.status(401).json({ message: 'Please sign in to continue.' });
  }
}
