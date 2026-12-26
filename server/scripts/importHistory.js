// Loads every season 2008-2026. Run from server: node scripts/importHistory.js
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import mongoose from 'mongoose';
import { Franchise, Season, SeasonTeam, Player, PlayerSeason } from '../src/models/index.js';

const data = JSON.parse(await readFile(new URL('../data/history.json', import.meta.url), 'utf8'));
const slugify = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const key = (n) => `${n[0]} ${n.split(' ').pop()}`.toLowerCase();
// Purse in lakh. Simulation values (early auctions were really in US dollars).
const purses = { 2014: 6000, 2015: 6300, 2016: 6600, 2017: 6600, 2018: 8000, 2019: 8200, 2020: 8500, 2021: 8500, 2022: 9000, 2023: 9500, 2024: 10000, 2025: 12000, 2026: 12500 };
const colours = { CSK: '#f9cd05', DC: '#17449b', DCH: '#5a6b8c', GL: '#e8601c', GT: '#1b2133', KTK: '#f06c00', KKR: '#3a225d', LSG: '#0057e2', MI: '#004ba0', PBKS: '#d71920', PWI: '#2f9be3', RR: '#e11d74', RPS: '#6f42c1', RCB: '#c8102e', SRH: '#f26522' };
const sim = (value) => ({ value, type: 'simulation' });
const upsert = (Model, filter, update) => Model.findOneAndUpdate(filter, update, { upsert: true, new: true });

await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ipl_auction');
for (const [year, season] of Object.entries(data)) {
  const rules = {
    purse: sim(purses[year] || 5000), minSquad: sim(18), maxSquad: sim(25), maxOverseas: sim(8),
    bidIncrements: sim([{ below: 100, step: 5 }, { below: 200, step: 10 }, { below: 500, step: 20 }, { below: null, step: 25 }]),
    timerSeconds: sim(12),
  };
  const mega = [2008, 2011, 2014, 2018, 2022, 2025].includes(+year);
  const doc = await upsert(Season, { year: +year }, { $setOnInsert: { year: +year, auctionType: mega ? 'mega' : 'mini', currency: 'INR', rules } });
  for (const [code, name] of Object.entries(season.teams)) {
    const franchise = await upsert(Franchise, { code }, { $setOnInsert: { code, name, colour: colours[code] } });
    await upsert(SeasonTeam, { seasonId: doc._id, franchiseId: franchise._id },
      { $setOnInsert: { code, displayName: name, purse: rules.purse.value, purseAfterRetention: rules.purse.value } });
  }
  const existing = await PlayerSeason.find({ seasonId: doc._id }).populate('playerId', 'name');
  // Match on the full name, or on initial + surname only when that is unambiguous
  const used = new Set();
  const match = (p) => {
    const exact = existing.find((e) => slugify(e.playerId.name) === slugify(p.name));
    if (exact) return exact;
    const close = existing.filter((e) => key(e.playerId.name) === key(p.name));
    const rivals = season.players.filter((x) => key(x.name) === key(p.name));
    return close.length === 1 && rivals.length === 1 ? close[0] : null;
  };
  for (const p of [...season.players, ...(existing.length ? season.records || [] : [])]) {
    const found = match(p);
    const extra = { statsSnapshot: p.stats, previousTeamCode: p.prev || undefined };
    if (found) {
      if (!used.has(found.id)) await PlayerSeason.updateOne({ _id: found._id }, extra);
      used.add(found.id);
      continue;
    }
    if (!p.role) continue;
    const slug = slugify(p.name);
    const player = await upsert(Player, { slug }, { $setOnInsert: { slug, name: p.name, nationality: p.os ? 'Overseas' : 'India' } });
    await upsert(PlayerSeason, { seasonId: doc._id, playerId: player._id }, {
      ...extra, role: p.role, capStatus: p.os || p.base >= 75 ? 'capped' : 'uncapped', isOverseas: p.os,
      basePrice: p.base, lotOrder: 1000 + (p.order % 100000), source: 'Cricsheet-based IPL-DATASET',
    });
  }
  console.log(year, 'ready:', await PlayerSeason.countDocuments({ seasonId: doc._id }), 'players');
}
await mongoose.disconnect();
