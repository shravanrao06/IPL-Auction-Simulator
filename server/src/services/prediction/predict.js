// Rule-based estimates. Change the factors here. Money is in lakh.
import { maxBid } from '../auction/engine.js';

export const factors = {
  capped: 3,
  uncapped: 1.5,
  role: { Batsman: 1.1, Bowler: 1.1, 'All-rounder': 1.3, Wicketkeeper: 1.2 },
};
export const roleTarget = { Batsman: 6, Bowler: 7, 'All-rounder': 4, Wicketkeeper: 2 };

export function expectedPrice({ basePrice, capStatus, role, dateOfBirth }, auctionDate) {
  let price = basePrice * factors[capStatus] * factors.role[role];
  if (dateOfBirth) {
    const age = (auctionDate - new Date(dateOfBirth)) / 31557600000;
    if (age <= 25) price *= 1.15;
    if (age >= 35) price *= 0.8;
  }
  return Math.max(basePrice, Math.round(price / 5) * 5);
}

export const tiers = ['Marquee', 'A tier', 'B tier', 'C tier', 'Uncapped'];

// Runs and wickets per match, weighted to the latest season
function rating(s) {
  const per = (x) => (x?.matches ? (x.runs + x.wickets * 22) / x.matches : 0);
  return (0.4 * per(s) + 0.6 * per(s.last || s)) * Math.min(1, s.matches / 25);
}

export function tierFor({ basePrice, statsSnapshot: s }) {
  if (!s) return tiers[basePrice >= 200 ? 0 : basePrice >= 150 ? 1 : basePrice >= 75 ? 2 : basePrice >= 50 ? 3 : 4];
  const r = rating(s);
  if (r >= 30 && basePrice >= 150) return 'Marquee';
  if (r >= 20 && basePrice >= 75) return 'A tier';
  return r >= 12 ? 'B tier' : basePrice >= 50 ? 'C tier' : 'Uncapped';
}

// Market value: stars with strong records cost more
export function valueFor(row, auctionDate) {
  const s = row.statsSnapshot;
  if (!s) return expectedPrice(row, auctionDate);
  const r = rating(s);
  const value = { Marquee: 800 + (r - 30) * 50, 'A tier': 400 + (r - 20) * 30, 'B tier': 150 + (r - 12) * 25 }[tierFor(row)] ?? row.basePrice * 1.4;
  return Math.max(row.basePrice, Math.round(value / 5) * 5);
}

// teams: [{ code, purse, squadCount, overseasCount, roles: { Bowler: 2 } }]
export function demandFor(player, expected, teams, rules) {
  const gap = (t) => roleTarget[player.role] - (t.roles?.[player.role] || 0);
  const interested = teams.filter(
    (t) => gap(t) > 0 && maxBid(t, rules) >= expected &&
      !(player.isOverseas && t.overseasCount >= rules.maxOverseas.value)
  );
  interested.sort((a, b) => gap(b) - gap(a) || b.purse - a.purse);
  const demand = interested.length;
  return {
    demand,
    saleChance: demand ? Math.min(95, 40 + demand * 6) : 10,
    suitable: interested.slice(0, 3).map((t) => t.code),
  };
}
