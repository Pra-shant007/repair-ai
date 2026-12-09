import { json, Router } from 'express';
import { signUp, signIn, getProfile, signOut } from '../controllers/authController';
import { authMiddleware } from '../middleware/auth';
import { rateLimit } from '../middleware/http';

const router = Router();
const credentials = [rateLimit(120, 60_000), json({ limit: '4kb' })];
router.post('/signup', credentials, signUp);
router.post('/signin', credentials, signIn);
router.post('/signout', signOut);
router.get('/profile', authMiddleware, getProfile);

export default router;
