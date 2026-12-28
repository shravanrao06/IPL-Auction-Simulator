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
export function random(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

const cache = new WeakMap();
// Chance that only one team wants a player, so they sell at base price
const quiet = { 'A tier': 0.12, 'B tier': 0.3, 'C tier': 0.45, Uncapped: 0.5 };

export const styles = ['Star chaser', 'Bargain hunter', 'Balanced'];
export const styleOf = (auction, code) => styles[Math.floor(random(`${auction.seed}-style-${code}`) * styles.length)];

// A team's private limit: the estimate, varied per player and per team
function limit(auction, lot, team) {
  // Count squads once per player, so finishing a long auction stays quick
  let counts = cache.get(lot);
  if (!counts) {
    counts = {};
    for (const l of auction.lots || []) if (l.status === 'sold') counts[l.leader + l.role] = (counts[l.leader + l.role] || 0) + 1;
    cache.set(lot, counts);
  }
  const has = counts[team.code + lot.role] || 0;
  const need = has < (targets[lot.role] ?? 99) ? 1 : 0.6;
  const demand = 0.7 + random(`${auction.seed}-${lot.order}`) * 0.9;
  const interest = 0.5 + random(`${auction.seed}-${lot.order}-${team.code}`) * 0.8;
  const value = Math.round((lot.expected || lot.basePrice * 3) * demand * interest * need);
  const style = styleOf(auction, team.code);
  const star = lot.tier === 'Marquee' || lot.tier === 'A tier';
  const taste = style === 'Star chaser' ? (star ? 1.2 : 0.85) : style === 'Bargain hunter' ? (star ? 0.85 : 1.15) : 1;
  // Teams pace their purse instead of spending it all early
  const slots = Math.max(4, (auction.rulesSnapshot.minSquad?.value || 18) - team.squadCount);
  return Math.min(Math.round(value * taste), Math.round((team.purse / slots) * 3.5));
}

export function aiBid(auction, lot, includeUser = false) {
  const amount = nextBid(lot, auction.rulesSnapshot);
  const chance = lot.round === 2 ? 0.7 : quiet[lot.tier] || 0;
  const oneBuyer = random(`${auction.seed}-${lot.order}-quiet`) < chance;
  if (oneBuyer && lot.leader) return false;
  // Some lower-tier players go unsold the first time
  if (!lot.leader && lot.round !== 2 && (lot.tier === 'C tier' || lot.tier === 'Uncapped') && random(`${auction.seed}-${lot.order}-none`) < 0.12) return false;
  const keen = auction.teams.filter(
    (t) => (includeUser || t.code !== auction.userTeamCode) && t.code !== lot.leader &&
      !bidProblem(t, lot, auction.rulesSnapshot, amount) &&
      (oneBuyer || amount <= limit(auction, lot, t))
  );
  if (!keen.length) return false;
  // Two teams usually duel until one drops out
  const rival = lot.bids.at(-2)?.team;
  const pick = keen.find((t) => t.code === rival) || keen[Math.floor(random(`${auction.seed}-${lot.order}-${amount}`) * keen.length)];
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
