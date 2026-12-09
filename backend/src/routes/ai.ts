import { json, Router } from 'express';
import { detectDeviceFromFrame, verifyStep, queryAssistant } from '../controllers/aiController';
import { authMiddleware } from '../middleware/auth';
import { rateLimit } from '../middleware/http';

const router = Router();
router.use(authMiddleware, rateLimit(15, 60_000));
router.post('/detect-device', json({ limit: '1400kb' }), detectDeviceFromFrame);
router.post('/verify', json({ limit: '1400kb' }), verifyStep);
router.post('/chat', json({ limit: '80kb' }), queryAssistant);
export default router;
