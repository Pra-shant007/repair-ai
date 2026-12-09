import { Schema, model, Types } from 'mongoose';

const schema = new Schema({
  userId: { type: Types.ObjectId, ref: 'User' },
  source: { type: String, enum: ['camera'] },
  deviceName: { type: String, required: true },
  deviceType: { type: String, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

schema.index({ userId: 1, createdAt: -1 });
export default model('Diagnostic', schema);
