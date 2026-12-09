import express from 'express';
import mongoose from 'mongoose';
import { config } from './config/env';
import { connectDB } from './config/db';
import authRoutes from './routes/auth';
import aiRoutes from './routes/ai';
import repairRoutes from './routes/repairs';
import User from './models/User';
import type { ErrorRequestHandler } from 'express';

const app = express();
app.disable('x-powered-by');
app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.get('/health', (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ status: ready ? 'healthy' : 'unavailable' });
});
app.use('/api/auth', authRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/repairs', repairRoutes);
app.use((_req, res) => { res.status(404).json({ message: 'Endpoint not found.' }); });

const errors: ErrorRequestHandler = (error, _req, res, _next) => {
  const status = error.status === 413 ? 413 : error.status === 400 ? 400 : 500;
  if (status === 500) console.error('API error:', error.name);
  res.status(status).json({ message: {
    413: 'Request is too large.',
    400: 'Invalid JSON request.',
    500: 'The request could not be completed. Please try again.',
  }[status] });
};
app.use(errors);

async function start() {
  if (!config.jwtSecret || Buffer.byteLength(config.jwtSecret) < 32) {
    throw new Error('JWT_SECRET must contain at least 32 bytes');
  }
  await connectDB();
  await User.init();
  const server = app.listen(config.port, '0.0.0.0', error => {
    if (error) {
      console.error('Could not bind API port:', error.message);
      process.exit(1);
    }
    console.log('RepairAI API listening on port', config.port);
  });
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      server.close(() => { void mongoose.disconnect(); });
      setTimeout(() => process.exit(1), 10_000).unref();
    });
  }
}

start().catch(error => {
  console.error('Startup failed:', error.message);
  process.exit(1);
});
