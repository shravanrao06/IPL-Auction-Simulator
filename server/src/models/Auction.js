import mongoose from 'mongoose';

const { Schema } = mongoose;

const team = new Schema(
  {
    franchiseId: { type: Schema.Types.ObjectId, ref: 'Franchise', required: true },
    code: String,
    name: String,
    colour: String,
    purse: { type: Number, min: 0, required: true },
    squadCount: { type: Number, default: 0 },
    overseasCount: { type: Number, default: 0 },
  },
  { _id: false }
);

const lot = new Schema(
  {
    playerSeasonId: { type: Schema.Types.ObjectId, ref: 'PlayerSeason', required: true },
    order: Number,
    basePrice: Number,
    isOverseas: Boolean,
    role: String,
    expected: Number,
    tier: String,
    round: { type: Number, default: 1 },
    status: { type: String, enum: ['pending', 'open', 'sold', 'unsold'], default: 'pending' },
    currentBid: Number,
    leader: String,
    userPassed: { type: Boolean, default: false },
    bids: [{ _id: false, team: String, amount: Number }],
  },
  { _id: false }
);

const auctionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    seasonId: { type: Schema.Types.ObjectId, ref: 'Season', required: true },
    year: Number,
    mode: { type: String, enum: ['fantasy', 'historical'], required: true },
    userTeamCode: { type: String, required: true },
    status: { type: String, enum: ['ready', 'live', 'paused', 'completed'], default: 'ready' },
    teams: [team],
    rulesSnapshot: { type: Schema.Types.Mixed, required: true },
    lots: [lot],
    lotIndex: { type: Number, default: 0 },
    seed: Number,
    lineup: Schema.Types.Mixed,
    tournament: Schema.Types.Mixed,
  },
  { timestamps: true, optimisticConcurrency: true }
);

export default mongoose.model('Auction', auctionSchema);
