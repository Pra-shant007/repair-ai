import mongoose from 'mongoose';
import { config } from './env';

export async function connectDB() {
  if (!config.mongoUri) throw new Error('MONGODB_URI is required');
  mongoose.set('bufferCommands', false);
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
}
