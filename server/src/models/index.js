import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const id = (ref) => ({ type: Schema.Types.ObjectId, ref, required: true });
const lakh = { type: Number, min: 0, validate: Number.isInteger };

export const Franchise = model('Franchise', new Schema({
  code: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  colour: String,
  logoUrl: String,
}));

const rule = new Schema({
  value: { type: Schema.Types.Mixed, required: true },
  type: { type: String, enum: ['historical', 'simulation'], required: true },
  source: String,
}, { _id: false });

export const Season = model('Season', new Schema({
  year: { type: Number, required: true, unique: true },
  auctionType: { type: String, enum: ['mega', 'mini'], required: true },
  currency: { type: String, enum: ['INR', 'USD'], required: true },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  rules: {
    purse: rule, minSquad: rule, maxSquad: rule, maxOverseas: rule,
    bidIncrements: rule, timerSeconds: rule,
  },
}));

const seasonTeam = new Schema({
  seasonId: id('Season'),
  franchiseId: id('Franchise'),
  displayName: { type: String, required: true },
  code: { type: String, required: true },
  purse: { ...lakh, required: true },
  purseAfterRetention: { ...lakh, required: true },
  retained: [{ playerId: { type: Schema.Types.ObjectId, ref: 'Player' }, price: lakh }],
});
seasonTeam.index({ seasonId: 1, franchiseId: 1 }, { unique: true });
export const SeasonTeam = model('SeasonTeam', seasonTeam);

export const Player = model('Player', new Schema({
  slug: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  nationality: { type: String, required: true },
  dateOfBirth: Date,
  battingStyle: String,
  bowlingStyle: String,
  imageUrl: String,
  imageCredit: String,
  imageLicense: String,
}));

const playerSeason = new Schema({
  seasonId: id('Season'),
  playerId: id('Player'),
  role: { type: String, enum: ['Batsman', 'Bowler', 'All-rounder', 'Wicketkeeper'], required: true },
  capStatus: { type: String, enum: ['capped', 'uncapped'], required: true },
  isOverseas: { type: Boolean, required: true },
  basePrice: { ...lakh, required: true },
  previousTeamCode: String,
  statsSnapshot: Schema.Types.Mixed,
  setNo: Number,
  lotOrder: { type: Number, required: true },
  actualPrice: lakh,
  actualTeamCode: String,
  source: { type: String, required: true },
  verified: { type: Boolean, default: false },
});
playerSeason.index({ seasonId: 1, playerId: 1 }, { unique: true });
export const PlayerSeason = model('PlayerSeason', playerSeason);
