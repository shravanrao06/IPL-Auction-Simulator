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
