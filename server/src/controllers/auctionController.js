import mongoose from 'mongoose';
import { Season, SeasonTeam } from '../models/index.js';
import Auction from '../models/Auction.js';

export async function listSeasons(req, res, next) {
  try {
    res.json(await Season.find().sort({ year: -1 }).select('year auctionType status'));
  } catch (error) {
    next(error);
  }
}

const findTeams = (seasonId) =>
  SeasonTeam.find({ seasonId }).populate('franchiseId', 'colour logoUrl').sort({ displayName: 1 });

export async function listTeams(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Unknown season' });
    const teams = await findTeams(req.params.id);
    res.json(teams.map((t) => ({ code: t.code, name: t.displayName, colour: t.franchiseId.colour, logoUrl: t.franchiseId.logoUrl })));
  } catch (error) {
    next(error);
  }
}

export async function createAuction(req, res, next) {
  try {
    const { seasonId, mode, teamCode } = req.body || {};
    if (mode !== 'fantasy') {
      return res.status(400).json({ message: 'Only Fantasy mode is available for now' });
    }
    const season = mongoose.isValidObjectId(seasonId) ? await Season.findById(seasonId).lean() : null;
    if (!season) return res.status(400).json({ message: 'Choose a season' });
    const seasonTeams = await findTeams(season._id);
    if (!seasonTeams.some((t) => t.code === teamCode)) {
      return res.status(400).json({ message: 'Choose a team from this season' });
    }
    const auction = await Auction.create({
      userId: req.user._id,
      seasonId: season._id,
      year: season.year,
      mode,
      userTeamCode: teamCode,
      rulesSnapshot: season.rules,
      seed: Math.floor(Math.random() * 1e9),
      teams: seasonTeams.map((t) => ({
        franchiseId: t.franchiseId._id,
        code: t.code,
        name: t.displayName,
        colour: t.franchiseId.colour,
        purse: season.rules.purse.value,
      })),
    });
    res.status(201).json(auction);
  } catch (error) {
    next(error);
  }
}

export async function listAuctions(req, res, next) {
  try {
    res.json(await Auction.find({ userId: req.user._id }).sort({ createdAt: -1 }).select('-lots'));
  } catch (error) {
    next(error);
  }
}
