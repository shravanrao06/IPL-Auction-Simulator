import test from 'node:test';
import assert from 'node:assert/strict';
import { expectedPrice, demandFor } from '../src/services/prediction/predict.js';

const player = { basePrice: 200, capStatus: 'capped', role: 'Bowler' };
const rules = { minSquad: { value: 18 }, maxSquad: { value: 25 }, maxOverseas: { value: 8 } };

test('the estimate uses capped status and role', () => {
  assert.equal(expectedPrice(player, new Date()), 660);
});

test('teams without enough money are not counted', () => {
  const teams = [{ code: 'MI', purse: 12000, squadCount: 0 }, { code: 'RR', purse: 600, squadCount: 0 }];
  assert.deepEqual(demandFor(player, 660, teams, rules).suitable, ['MI']);
});
