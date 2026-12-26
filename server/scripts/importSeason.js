// Usage (from the server folder):
//   node scripts/importSeason.js 2025 --check   validate only, no database
//   node scripts/importSeason.js 2025           validate, then save
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import mongoose from 'mongoose';
import { Franchise, Season, SeasonTeam, Player, PlayerSeason } from '../src/models/index.js';

const year = process.argv[2] || '2025';
const checkOnly = process.argv.includes('--check');
const slugify = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const data = JSON.parse(await readFile(new URL(`../data/${year}.json`, import.meta.url), 'utf8'));
const purse = data.season.rules.purse.value;

function validate() {
  const errors = [];
  const fakeId = new mongoose.Types.ObjectId();
  const test = (Model, doc, label) => {
    const error = new Model(doc).validateSync();
    if (error) errors.push(`${label}: ${error.message}`);
  };
  const codes = new Set(data.teams.map((t) => t.code));
  if (codes.size !== data.teams.length) errors.push('Duplicate team code');

  test(Season, data.season, 'season');
  for (const t of data.teams) {
    test(SeasonTeam, { ...t, seasonId: fakeId, franchiseId: fakeId, displayName: t.name, purse }, t.code);
    if (t.purseAfterRetention > purse) errors.push(`${t.code}: purse above the season limit`);
  }
  const seen = new Set();
  for (const p of data.players) {
    const slug = slugify(p.name);
    if (seen.has(slug)) errors.push(`Duplicate player: ${p.name}`);
    seen.add(slug);
    test(Player, { ...p, slug }, p.name);
    test(PlayerSeason, { ...p, seasonId: fakeId, playerId: fakeId, isOverseas: p.nationality !== 'India' }, p.name);
    for (const code of [p.previousTeamCode, p.actualTeamCode]) {
      if (code && !codes.has(code)) errors.push(`${p.name}: unknown team ${code}`);
    }
    if (p.actualPrice != null && p.actualPrice < p.basePrice) errors.push(`${p.name}: price below base`);
  }
  return errors;
}

const upsert = (Model, filter, doc) =>
  Model.findOneAndUpdate(filter, doc, { upsert: true, new: true, runValidators: true });

async function save() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ipl_auction');
  await Promise.all([Franchise, Season, SeasonTeam, Player, PlayerSeason].map((m) => m.init()));
  const season = await upsert(Season, { year: data.season.year }, data.season);
  for (const t of data.teams) {
    const franchise = await upsert(Franchise, { code: t.code }, { code: t.code, name: t.name, colour: t.colour });
    await upsert(SeasonTeam, { seasonId: season._id, franchiseId: franchise._id },
      { code: t.code, displayName: t.name, purse, purseAfterRetention: t.purseAfterRetention });
  }
  for (const p of data.players) {
    const slug = slugify(p.name);
    const player = await upsert(Player, { slug }, { slug, name: p.name, nationality: p.nationality });
    const { name, nationality, ...details } = p;
    await upsert(PlayerSeason, { seasonId: season._id, playerId: player._id },
      { ...details, isOverseas: nationality !== 'India' });
  }
}

const errors = validate();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Checks passed: ${data.teams.length} teams, ${data.players.length} players`);
if (!checkOnly) {
  try {
    await save();
    console.log('Import finished');
  } catch (error) {
    console.error('Import failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
