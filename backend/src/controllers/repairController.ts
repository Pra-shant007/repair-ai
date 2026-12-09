import { createHash } from 'node:crypto';
import { Response } from 'express';
import { isValidObjectId, Types } from 'mongoose';
import { getGuide } from '../guides';
import { AuthenticatedRequest } from '../middleware/auth';
import { matchingGuides } from '../catalog';
import Repair from '../models/Repair';
import Diagnostic from '../models/Diagnostic';

export async function getDashboardStats(req: AuthenticatedRequest, res: Response) {
  const userId = req.user!.id;
  const scans = { userId, source: 'camera' };
  const [repairsCompleted, activeRepairs, diagnosticsCount, history, diagnostics] = await Promise.all([
    Repair.countDocuments({ userId, status: 'completed' }),
    Repair.countDocuments({ userId, status: 'in_progress' }),
    Diagnostic.countDocuments(scans),
    Repair.find({ userId }).select('deviceName scenarioId currentStep totalSteps status updatedAt').sort({ updatedAt: -1 }).limit(50).lean(),
    Diagnostic.find(scans).select('deviceName deviceType createdAt').sort({ createdAt: -1 }).limit(50).lean(),
  ]);
  return res.json({ repairsCompleted, activeRepairs, diagnosticsCount, history, diagnostics });
}

export async function startRepair(req: AuthenticatedRequest, res: Response) {
  const { scenarioId, requestId, diagnosticId } = req.body ?? {};
  const guide = getGuide(scenarioId);
  if (!guide || typeof requestId !== 'string' || !/^[0-9a-f-]{36}$/i.test(requestId)) {
    return res.status(400).json({ message: 'Provide a valid guide and repair request ID.' });
  }
  const userId = req.user!.id;
  let scan = null;
  if (diagnosticId !== undefined) {
    if (typeof diagnosticId !== 'string' || !isValidObjectId(diagnosticId)) return res.status(400).json({ message: 'Invalid scan.' });
    scan = await Diagnostic.findOne({ _id: diagnosticId, userId, source: 'camera' }).lean();
    if (!scan) return res.status(404).json({ message: 'Scan not found.' });
    if (!matchingGuides(scan.deviceName, scan.deviceType).includes(scenarioId)) {
      return res.status(400).json({ message: 'Choose a guide for this device.' });
    }
  }
  const id = new Types.ObjectId(createHash('sha256').update(`${userId}:${scenarioId}:${requestId}${scan ? ":" + scan._id : ""}`).digest('hex').slice(0, 24));
  const session = await Repair.findOneAndUpdate(
    { _id: id, userId },
    { $setOnInsert: {
      scenarioId,
      diagnosisId: scan?._id,
      deviceName: scan?.deviceName ?? guide.deviceName,
      deviceType: scan?.deviceType ?? guide.deviceType,
      currentStep: 0,
      totalSteps: guide.steps.length,
      status: 'in_progress',
      steps: guide.steps.map(step => ({ ...step, isCompleted: false })),
      createdAt: new Date(),
      updatedAt: new Date(),
    } },
    { upsert: true, new: true, runValidators: true, timestamps: false }
  );
  return res.status(201).json(session);
}

export async function getRepair(req: AuthenticatedRequest, res: Response) {
  const repair = isValidObjectId(req.params.repairId)
    ? await Repair.findOne({ _id: req.params.repairId, userId: req.user!.id }).lean()
    : null;
  if (!repair) return res.status(404).json({ message: 'Repair session not found.' });
  return res.json(repair);
}

export async function updateRepairStep(req: AuthenticatedRequest, res: Response) {
  const { repairId } = req.params;
  const { stepIndex, safetyAcknowledged } = req.body ?? {};
  if (!isValidObjectId(repairId) || !Number.isInteger(stepIndex) || stepIndex < 1) {
    return res.status(400).json({ message: 'Invalid repair or step.' });
  }
  const owner = { _id: repairId, userId: req.user!.id };
  const repair = await Repair.findOne(owner).lean();
  if (!repair) return res.status(404).json({ message: 'Repair session not found.' });
  const step = repair.steps.find(step => step.stepIndex === stepIndex);
  if (!step) return res.status(404).json({ message: 'Step not found.' });
  if (step.isCompleted) return res.json(repair);
  if (step.safetyRisk !== 'safe' && safetyAcknowledged !== true) {
    return res.status(400).json({ message: 'Acknowledge the safety precautions first.' });
  }
  if (repair.steps.some(previous => previous.stepIndex < stepIndex && !previous.isCompleted)) {
    return res.status(409).json({ message: 'Complete the earlier steps first.' });
  }
  const currentStep = repair.steps.filter(step => step.isCompleted).length + 1;
  const updated = await Repair.findOneAndUpdate(
    { ...owner, currentStep: repair.currentStep, steps: { $elemMatch: { stepIndex, isCompleted: false } } },
    { $set: {
      'steps.$.isCompleted': true,
      'steps.$.completedAt': new Date(),
      currentStep,
      status: currentStep === repair.steps.length ? 'completed' : 'in_progress',
    } },
    { new: true }
  ).lean();
  if (updated) return res.json(updated);
  const latest = await Repair.findOne(owner).lean();
  if (latest?.steps.some(step => step.stepIndex === stepIndex && step.isCompleted)) return res.json(latest);
  return res.status(409).json({ message: 'Repair progress changed. Reload the session and try again.' });
}
