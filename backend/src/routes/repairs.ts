import { json, Router } from 'express';
import { getDashboardStats, getRepair, startRepair, updateRepairStep } from '../controllers/repairController';
import { authMiddleware } from '../middleware/auth';
import { rateLimit } from '../middleware/http';

const router = Router();
router.use(authMiddleware, rateLimit(120, 60_000), json({ limit: '4kb' }));
router.get('/stats', getDashboardStats);
router.post('/start', startRepair);
router.get('/:repairId', getRepair);
router.patch('/:repairId/step', updateRepairStep);
export default router;
