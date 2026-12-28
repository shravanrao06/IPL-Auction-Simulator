import mongoose from 'mongoose';
import Auction from '../models/Auction.js';
import { PlayerSeason } from '../models/index.js';
import { valueFor, tierFor, tiers, demandFor } from '../services/prediction/predict.js';
import * as engine from '../services/auction/engine.js';

const fail = (status, message) => Object.assign(new Error(message), { status });

async function load(req) {
  const auction = mongoose.isValidObjectId(req.params.id)
    ? await Auction.findOne({ _id: req.params.id, userId: req.user._id })
    : null;
  if (!auction) throw fail(404, 'Auction not found');
  return auction;
}

async function view(auction) {
  const lot = auction.lots[auction.lotIndex];
  const user = auction.teams.find((t) => t.code === auction.userTeamCode);
  const sold = auction.lots.filter((l) => l.status === 'sold' && l.leader === user.code);
  const ids = [...sold.map((l) => l.playerSeasonId), ...(lot ? [lot.playerSeasonId] : [])];
  const rows = await PlayerSeason.find({ _id: { $in: ids } }).populate('playerId').lean();
  const player = (id) => {
    const row = rows.find((r) => String(r._id) === String(id));
    return { name: row.playerId.name, nationality: row.playerId.nationality, imageUrl: row.playerId.imageUrl, role: row.role, stats: row.statsSnapshot, previousTeam: row.previousTeamCode };
  };
  const rules = auction.rulesSnapshot;
  let prediction = null;
  if (lot?.status === 'open' && lot.expected) {
    const teams = auction.teams.map((t) => {
      const roles = {};
      for (const l of auction.lots) {
        if (l.status === 'sold' && l.leader === t.code) roles[l.role] = (roles[l.role] || 0) + 1;
      }
      return { code: t.code, purse: t.purse, squadCount: t.squadCount, overseasCount: t.overseasCount, roles };
    });
    prediction = { expected: lot.expected, ...demandFor(lot, lot.expected, teams, rules) };
  }
  const phases = tiers.map((name) => {
    const list = auction.lots.filter((l) => l.tier === name && l.round !== 2);
    return { name, total: list.length, done: list.filter((l) => l.status === 'sold' || l.status === 'unsold').length };
  }).filter((p) => p.total);
  return {
    phases,
    prediction,
    status: auction.status,
    lotIndex: auction.lotIndex,
    totalLots: auction.lots.length,
    timer: rules.timerSeconds.value,
    maxSquad: rules.maxSquad.value,
    startPurse: rules.purse.value,
    user,
    teams: auction.teams,
    styles: Object.fromEntries(auction.teams.map((t) => [t.code, engine.styleOf(auction, t.code)])),
    lot: lot || null,
    player: lot ? player(lot.playerSeasonId) : null,
    nextBid: lot ? engine.nextBid(lot, rules) : null,
    bidProblem: lot ? engine.bidProblem(user, lot, rules, engine.nextBid(lot, rules)) : null,
    squad: sold.map((l) => ({ ...player(l.playerSeasonId), price: l.currentBid })),
  };
}

async function start(auction) {
  if (auction.status !== 'ready') return;
  const rows = await PlayerSeason.find({ seasonId: auction.seasonId }).populate('playerId', 'dateOfBirth').lean();
  const date = new Date(auction.year - 1, 11, 1);
  if (!rows.length) throw fail(400, 'This season has no players');
  // Sets run from Marquee to Uncapped, shuffled inside each set
  const key = (r) => tiers.indexOf(tierFor(r)) + engine.random(`${auction.seed}-${r._id}`);
  rows.sort((a, b) => key(a) - key(b));
  auction.lots = rows.map((r, i) => ({
    tier: tierFor(r),
    playerSeasonId: r._id, order: i, basePrice: r.basePrice, isOverseas: r.isOverseas,
    role: r.role, expected: valueFor({ ...r, dateOfBirth: r.playerId.dateOfBirth }, date),
    status: i === 0 ? 'open' : 'pending',
  }));
  auction.status = 'live';
}

// Moves to the next player. Unsold players come back once, in a second round.
function advance(auction) {
  const atEnd = auction.lotIndex === auction.lots.length - 1;
  if (atEnd && !auction.lots.some((l) => l.round === 2)) {
    const unsold = auction.lots.filter((l) => l.status === 'unsold');
    for (const l of unsold) {
      auction.lots.push({
        playerSeasonId: l.playerSeasonId, basePrice: l.basePrice, isOverseas: l.isOverseas, role: l.role,
        expected: l.expected, tier: l.tier, order: auction.lots.length, round: 2, status: 'pending',
      });
    }
  }
  if (auction.lotIndex === auction.lots.length - 1) auction.status = 'completed';
  else {
    auction.lotIndex += 1;
    auction.lots[auction.lotIndex].status = 'open';
  }
}

// Computer bidding finishes every remaining player, including for your team
function finish(auction, more = () => true) {
  while (auction.status !== 'completed' && more(auction.lots[auction.lotIndex])) {
    const lot = auction.lots[auction.lotIndex];
    while (lot.status === 'open' && engine.aiBid(auction, lot, !lot.userPassed));
    engine.closeLot(auction, lot);
    advance(auction);
  }
}

const setOf = (l) => (l.round === 2 ? 'Accelerated' : l.tier);

function act(auction, action, body) {
  if (action === 'resume' && auction.status === 'paused') return void (auction.status = 'live');
  if (auction.status !== 'live') throw fail(409, 'The auction is not live');
  if (action === 'pause') return void (auction.status = 'paused');
  if (action === 'finish') return void finish(auction);
  if (action === 'skipset') {
    const set = setOf(auction.lots[auction.lotIndex]);
    return void finish(auction, (l) => setOf(l) === set);
  }
  if (body.lotIndex !== auction.lotIndex) throw fail(409, 'The auction has moved on');
  const lot = auction.lots[auction.lotIndex];
  const rules = auction.rulesSnapshot;

  if (action === 'next') {
    if (lot.status === 'open') throw fail(409, 'Sell this player first');
    advance(auction);
    return;
  }
  if (lot.status !== 'open') throw fail(409, 'Bidding is closed for this player');

  if (action === 'bid') {
    const user = auction.teams.find((t) => t.code === auction.userTeamCode);
    if (lot.userPassed) throw fail(400, 'You passed on this player');
    const problem = engine.bidProblem(user, lot, rules, body.amount);
    if (problem) throw fail(400, problem);
    engine.placeBid(lot, user.code, body.amount);
  } else if (action === 'pass') {
    if (lot.leader === auction.userTeamCode) throw fail(400, 'You cannot pass while leading');
    lot.userPassed = true;
    while (engine.aiBid(auction, lot));
    engine.closeLot(auction, lot);
  } else if (action === 'ai') {
    engine.aiBid(auction, lot);
  } else if (action === 'close') {
    if (!engine.aiBid(auction, lot)) engine.closeLot(auction, lot);
  } else if (action === 'sell') {
    while (engine.aiBid(auction, lot));
    engine.closeLot(auction, lot);
  } else throw fail(404, 'Unknown action');
}

export async function getAuction(req, res, next) {
  try {
    res.json(await view(await load(req)));
  } catch (error) {
    next(error);
  }
}

export async function runAction(req, res, next) {
  try {
    const auction = await load(req);
    if (req.params.action === 'start') await start(auction);
    else act(auction, req.params.action, req.body || {});
    await auction.save();
    res.json(await view(auction));
  } catch (error) {
    if (error.name === 'VersionError') error = fail(409, 'The auction changed. Try again.');
    next(error);
  }
}
