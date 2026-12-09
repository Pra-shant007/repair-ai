import { RequestHandler } from 'express';
import { AuthenticatedRequest } from './auth';

export function rateLimit(max: number, period: number): RequestHandler {
  const counts = new Map<string, number>();
  const timer = setInterval(() => counts.clear(), period);
  timer.unref();
  return (req: AuthenticatedRequest, res, next) => {
    const key = req.user?.id || req.ip || 'unknown';
    const count = (counts.get(key) ?? 0) + 1;
    if (count > max) {
      res.set('Retry-After', String(period / 1000)).status(429).json({ message: 'Too many requests. Please try again shortly.' });
      return;
    }
    counts.set(key, count);
    next();
  };
}
