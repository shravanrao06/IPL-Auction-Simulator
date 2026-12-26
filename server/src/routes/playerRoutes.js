import { Router } from 'express';
import { listPlayers, getPlayer } from '../controllers/playerController.js';

import { getPrediction } from '../controllers/predictionController.js';

const router = Router();
router.get('/seasons/:id/players', listPlayers);
router.get('/players/:id', getPlayer);
router.get('/predictions/:id', getPrediction);
export default router;
