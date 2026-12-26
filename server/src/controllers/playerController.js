import mongoose from 'mongoose';
import { PlayerSeason } from '../models/index.js';

const shape = (ps) => {
  const { playerId: person, _id, ...details } = ps;
  const { _id: personId, ...profile } = person;
  return { ...details, ...profile, id: _id };
};

export async function listPlayers(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Unknown season' });
    const rows = await PlayerSeason.find({ seasonId: req.params.id }).sort({ lotOrder: 1 }).populate('playerId').lean();
    res.json(rows.map(shape));
  } catch (error) {
    next(error);
  }
}

export async function getPlayer(req, res, next) {
  try {
    const row = mongoose.isValidObjectId(req.params.id)
      ? await PlayerSeason.findById(req.params.id).populate('playerId').lean()
      : null;
    if (!row) return res.status(404).json({ message: 'Player not found' });
    res.json(shape(row));
  } catch (error) {
    next(error);
  }
}
