// Pure auction rules. All money is in lakh.
const LOWEST_BASE = 30;
const targets = { Batsman: 6, Bowler: 7, 'All-rounder': 4, Wicketkeeper: 2 };

export function nextBid(lot, rules) {
  if (lot.currentBid == null) return lot.basePrice;
  const { step } = rules.bidIncrements.value.find((i) => i.below == null || lot.currentBid < i.below);
  return lot.currentBid + step;
}

// Most a team may spend and still be able to reach the minimum squad
export function maxBid(team, rules) {
  if (team.squadCount >= rules.maxSquad.value) return 0;
  const slotsAfter = Math.max(0, rules.minSquad.value - team.squadCount - 1);
  return Math.max(0, team.purse - slotsAfter * LOWEST_BASE);
}

export function bidProblem(team, lot, rules, amount) {
  if (lot.status !== 'open') return 'Bidding is closed for this player';
  if (lot.leader === team.code) return 'Your team already has the highest bid';
  if (!Number.isInteger(amount) || amount < nextBid(lot, rules)) return 'The bid is too low';
  if (team.squadCount >= rules.maxSquad.value) return 'The squad is full';
  if (lot.isOverseas && team.overseasCount >= rules.maxOverseas.value) return 'Overseas limit reached';
  if (amount > maxBid(team, rules)) return 'Not enough purse to bid and still fill the squad';
  return null;
}

export function placeBid(lot, code, amount) {
  lot.currentBid = amount;
  lot.leader = code;
  lot.bids.push({ team: code, amount });
}

// Repeatable random number from 0 to 1
function random(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

// A team's private limit: the estimate, varied per player and per team
function limit(auction, lot, team) {
  const has = auction.lots?.filter((l) => l.status === 'sold' && l.leader === team.code && l.role === lot.role).length || 0;
  const need = has < (targets[lot.role] ?? 99) ? 1 : 0.6;
  const demand = 0.7 + random(`${auction.seed}-${lot.order}`) * 0.9;
  const interest = 0.5 + random(`${auction.seed}-${lot.order}-${team.code}`) * 0.8;
  return Math.round((lot.expected || lot.basePrice * 3) * demand * interest * need);
}

export function aiBid(auction, lot, includeUser = false) {
  const amount = nextBid(lot, auction.rulesSnapshot);
  const keen = auction.teams.filter(
    (t) => (includeUser || t.code !== auction.userTeamCode) && t.code !== lot.leader &&
      !bidProblem(t, lot, auction.rulesSnapshot, amount) &&
      amount <= limit(auction, lot, t)
  );
  if (!keen.length) return false;
  const pick = keen[Math.floor(random(`${auction.seed}-${lot.order}-${amount}`) * keen.length)];
  placeBid(lot, pick.code, amount);
  return true;
}

export function closeLot(auction, lot) {
  if (lot.status !== 'open') return;
  if (!lot.leader) {
    lot.status = 'unsold';
    return;
  }
  const team = auction.teams.find((t) => t.code === lot.leader);
  lot.status = 'sold';
  team.purse -= lot.currentBid;
  team.squadCount += 1;
  if (lot.isOverseas) team.overseasCount += 1;
}
