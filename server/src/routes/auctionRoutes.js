import { Router } from 'express';
import { listSeasons, listTeams, createAuction, listAuctions } from '../controllers/auctionController.js';
import { getSquads, restartAuction, saveLineup, saveTournament } from '../controllers/squadController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.get('/seasons', listSeasons);
router.get('/seasons/:id/teams', listTeams);
router.get('/auctions', requireAuth, listAuctions);
router.post('/auctions', requireAuth, createAuction);
router.get('/auctions/:id/squads', requireAuth, getSquads);
router.post('/auctions/:id/restart', requireAuth, restartAuction);
router.put('/auctions/:id/team', requireAuth, saveLineup);
router.put('/auctions/:id/tournament', requireAuth, saveTournament);
export default router;
