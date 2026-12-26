import mongoose from 'mongoose';
import { PlayerSeason, Season, SeasonTeam } from '../models/index.js';
import { expectedPrice, demandFor } from '../services/prediction/predict.js';

export async function getPrediction(req, res, next) {
  try {
    const row = mongoose.isValidObjectId(req.params.id)
      ? await PlayerSeason.findById(req.params.id).populate('playerId').lean()
      : null;
    if (!row) return res.status(404).json({ message: 'Player not found' });
    const season = await Season.findById(row.seasonId).lean();
    const seasonTeams = await SeasonTeam.find({ seasonId: season._id }).lean();
    const expected = expectedPrice(
      { ...row, dateOfBirth: row.playerId.dateOfBirth },
      new Date(season.year - 1, 11, 1)
    );
    const teams = seasonTeams.map((t) => ({ code: t.code, purse: season.rules.purse.value, squadCount: 0, overseasCount: 0 }));
    const { demand, saleChance } = demandFor(row, expected, teams, season.rules);
    res.json({ expected, demand, saleChance });
  } catch (error) {
    next(error);
  }
}
