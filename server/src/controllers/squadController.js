import mongoose from 'mongoose';
import Auction from '../models/Auction.js';
import { PlayerSeason, Franchise } from '../models/index.js';

const own = (req) =>
  mongoose.isValidObjectId(req.params.id)
    ? Auction.findOne({ _id: req.params.id, userId: req.user._id }).lean()
    : null;

export async function getSquads(req, res, next) {
  try {
    const auction = await own(req);
    if (!auction) return res.status(404).json({ message: 'Auction not found' });
    const sold = auction.lots.filter((l) => l.status === 'sold');
    const rows = await PlayerSeason.find({ _id: { $in: sold.map((l) => l.playerSeasonId) } })
      .populate('playerId', 'name nationality').lean();
    const byId = new Map(rows.map((r) => [String(r._id), r]));
    const franchises = await Franchise.find().select('logoUrl').lean();
    const logos = new Map(franchises.map((f) => [String(f._id), f.logoUrl]));
    const teams = auction.teams.map((team) => {
      const players = sold.filter((l) => l.leader === team.code).map((l) => {
        const row = byId.get(String(l.playerSeasonId));
        return { id: String(l.playerSeasonId), name: row.playerId.name, role: row.role, isOverseas: row.isOverseas, price: l.currentBid, stats: row.statsSnapshot };
      });
      return { ...team, logoUrl: logos.get(String(team.franchiseId)), players, spent: players.reduce((sum, p) => sum + p.price, 0) };
    });
    res.json({ year: auction.year, status: auction.status, userTeamCode: auction.userTeamCode, teams, lineup: auction.lineup, tournament: auction.tournament });
  } catch (error) {
    next(error);
  }
}

// Starts a fresh copy; the old auction stays in history
export async function restartAuction(req, res, next) {
  try {
    const old = await own(req);
    if (!old) return res.status(404).json({ message: 'Auction not found' });
    const purse = old.rulesSnapshot.purse.value;
    const auction = await Auction.create({
      userId: old.userId,
      seasonId: old.seasonId,
      year: old.year,
      mode: old.mode,
      userTeamCode: old.userTeamCode,
      rulesSnapshot: old.rulesSnapshot,
      seed: Math.floor(Math.random() * 1e9),
      teams: old.teams.map(({ franchiseId, code, name, colour }) => ({ franchiseId, code, name, colour, purse })),
    });
    res.status(201).json({ _id: auction._id });
  } catch (error) {
    next(error);
  }
}

// Saves the batting order (first 11 play), captain and vice-captain
export async function saveLineup(req, res, next) {
  try {
    const auction = await own(req);
    if (!auction) return res.status(404).json({ message: 'Auction not found' });
    const fail = (message) => res.status(400).json({ message });
    if (auction.status !== 'completed') return fail('Finish the auction first');
    if (auction.tournament?.day > 0) return fail('The tournament has started. Reset it to change the team.');
    const { order, captain, vice } = req.body || {};
    const mine = auction.lots.filter((l) => l.status === 'sold' && l.leader === auction.userTeamCode);
    const squad = new Map(mine.map((l) => [String(l.playerSeasonId), l]));
    if (!Array.isArray(order) || order.length !== squad.size || new Set(order).size !== order.length || !order.every((x) => squad.has(x))) {
      return fail('The order must list every player once');
    }
    const xi = order.slice(0, 11);
    if (xi.filter((x) => squad.get(x).isOverseas).length > 4) return fail('Only 4 overseas players can be in the XI');
    if (!xi.includes(captain) || !xi.includes(vice) || captain === vice) return fail('Pick a captain and a different vice-captain from the XI');
    await Auction.updateOne({ _id: auction._id }, { lineup: { order, captain, vice } });
    res.json({ message: 'Team saved' });
  } catch (error) {
    next(error);
  }
}

export async function saveTournament(req, res, next) {
  try {
    const auction = await own(req);
    const { day, format } = req.body || {};
    if (!auction || auction.status !== 'completed') return res.status(400).json({ message: 'Finish the auction first' });
    if (!Number.isInteger(day) || day < 0 || day > 30 || !['ipl', 'semi'].includes(format)) {
      return res.status(400).json({ message: 'Invalid tournament data' });
    }
    await Auction.updateOne({ _id: auction._id }, { tournament: { day, format } });
    res.json({ day, format });
  } catch (error) {
    next(error);
  }
}
