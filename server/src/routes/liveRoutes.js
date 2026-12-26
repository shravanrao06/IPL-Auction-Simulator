import { Router } from 'express';
import { getAuction, runAction } from '../controllers/liveController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.get('/:id', requireAuth, getAuction);
router.post('/:id/:action', requireAuth, runAction);
export default router;
