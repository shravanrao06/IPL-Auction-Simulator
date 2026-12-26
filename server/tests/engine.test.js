import test from 'node:test';
import assert from 'node:assert/strict';
import { nextBid, maxBid, bidProblem, placeBid, closeLot, aiBid } from '../src/services/auction/engine.js';

const rules = {
  minSquad: { value: 18 }, maxSquad: { value: 25 }, maxOverseas: { value: 8 },
  bidIncrements: { value: [{ below: 100, step: 5 }, { below: null, step: 25 }] },
};
const team = (code) => ({ code, purse: 12000, squadCount: 0, overseasCount: 0 });
const lot = () => ({ order: 1, basePrice: 200, status: 'open', isOverseas: true, bids: [] });

test('bids start at base price and rise by the step', () => {
  const l = lot();
  assert.equal(nextBid(l, rules), 200);
  placeBid(l, 'CSK', 200);
  assert.equal(nextBid(l, rules), 225);
});

test('limits protect the purse and overseas slots', () => {
  assert.equal(maxBid(team('CSK'), rules), 12000 - 17 * 30);
  assert.ok(bidProblem(team('CSK'), lot(), rules, 11800));
  assert.ok(bidProblem({ ...team('CSK'), overseasCount: 8 }, lot(), rules, 200));
});

test('a sale updates the winner, and computer bidding ends', () => {
  const auction = { userTeamCode: 'CSK', seed: 7, rulesSnapshot: rules, teams: ['CSK', 'MI', 'RR'].map(team) };
  const l = lot();
  let turns = 0;
  while (aiBid(auction, l)) assert.ok(++turns < 1000);
  closeLot(auction, l);
  if (l.status === 'sold') {
    const winner = auction.teams.find((t) => t.code === l.leader);
    assert.equal(winner.purse, 12000 - l.currentBid);
    assert.notEqual(winner.code, 'CSK');
  }
});
