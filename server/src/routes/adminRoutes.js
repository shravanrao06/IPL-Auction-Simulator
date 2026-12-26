import { Router } from 'express';
import { handle, importPlayers } from '../controllers/adminController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/admin.js';

const router = Router();
router.use(requireAuth, requireAdmin);
router.post('/import-players', importPlayers);
router.route('/:resource').get(handle).post(handle);
router.route('/:resource/:id').put(handle).delete(handle);
export default router;
