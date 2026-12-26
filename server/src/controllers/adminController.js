import mongoose from 'mongoose';
import { Franchise, Season, SeasonTeam, Player, PlayerSeason } from '../models/index.js';
import Auction from '../models/Auction.js';

// inUse returns true when deleting the record would break other data
const resources = {
  seasons: { Model: Season, inUse: async (d) =>
    (await Auction.exists({ seasonId: d._id })) || (await SeasonTeam.exists({ seasonId: d._id })) ||
    (await PlayerSeason.exists({ seasonId: d._id })) },
  franchises: { Model: Franchise, inUse: (d) => SeasonTeam.exists({ franchiseId: d._id }) },
  seasonteams: { Model: SeasonTeam, inUse: (d) =>
    Auction.exists({ seasonId: d.seasonId, 'teams.franchiseId': d.franchiseId }) },
  players: { Model: Player, inUse: (d) => PlayerSeason.exists({ playerId: d._id }) },
  playerseasons: { Model: PlayerSeason, inUse: (d) => Auction.exists({ 'lots.playerSeasonId': d._id }) },
  auctions: { Model: Auction, inUse: () => false, deleteOnly: true },
};

const send = (res, status, message) => res.status(status).json({ message });
const report = (res, next, error) => {
  if (error.code === 11000) return send(res, 409, 'This record already exists');
  if (['ValidationError', 'CastError', 'StrictModeError'].includes(error.name)) return send(res, 400, error.message);
  next(error);
};

export async function handle(req, res, next) {
  try {
    const { resource, id } = req.params;
    if (!Object.hasOwn(resources, resource)) return send(res, 404, 'Unknown resource');
    const { Model, inUse, deleteOnly } = resources[resource];
    if (req.method === 'GET') {
      return res.json(await Model.find().select('-lots').sort({ _id: -1 }).limit(1000).lean());
    }
    if (deleteOnly && req.method !== 'DELETE') return send(res, 400, 'Auctions can only be deleted');
    const { _id, __v, ...body } = req.body || {};
    if (req.method === 'POST') return res.status(201).json(await Model.create(body));
    const doc = mongoose.isValidObjectId(id) ? await Model.findById(id) : null;
    if (!doc) return send(res, 404, 'Record not found');
    if (req.method === 'PUT') {
      doc.set(body);
      return res.json(await doc.save());
    }
    if (await inUse(doc)) return send(res, 409, 'Other records use this, so it cannot be deleted');
    await doc.deleteOne();
    res.json({ message: 'Deleted' });
  } catch (error) {
    report(res, next, error);
  }
}

// CSV lines: name,nationality,role,capStatus,basePriceInLakh
export async function importPlayers(req, res, next) {
  try {
    const { seasonId, csv } = req.body || {};
    const season = mongoose.isValidObjectId(seasonId) ? await Season.findById(seasonId) : null;
    if (!season) return send(res, 400, 'Choose a season');
    const lines = String(csv || '').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('name,'));
    if (!lines.length) return send(res, 400, 'Paste at least one player');
    const last = await PlayerSeason.findOne({ seasonId }).sort({ lotOrder: -1 });
    let order = last?.lotOrder || 0;

    const rows = [];
    for (const [i, line] of lines.entries()) {
      const [name, nationality, role, capStatus, base] = line.split(',').map((v) => v.trim());
      const details = {
        seasonId, role, capStatus, basePrice: Number(base), isOverseas: nationality !== 'India',
        lotOrder: ++order, source: 'Admin CSV import',
      };
      const check = new PlayerSeason({ ...details, playerId: new mongoose.Types.ObjectId() }).validateSync();
      if (!name || !nationality || !base || check) return send(res, 400, `Check line ${i + 1}: ${line}`);
      rows.push({ name, nationality, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), details });
    }

    let added = 0;
    for (const { name, nationality, slug, details } of rows) {
      const player = await Player.findOneAndUpdate(
        { slug }, { $setOnInsert: { slug, name, nationality } }, { upsert: true, new: true }
      );
      if (await PlayerSeason.exists({ seasonId, playerId: player._id })) continue;
      await PlayerSeason.create({ ...details, playerId: player._id });
      added += 1;
    }
    res.json({ message: `Added ${added} players, skipped ${rows.length - added} already listed` });
  } catch (error) {
    report(res, next, error);
  }
}
