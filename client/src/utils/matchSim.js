// Ball-by-ball T20 simulation. The same seed and teams always give the same match.
function rng(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
const pick = (list, random) => list[Math.floor(random() * list.length)];
const batting = (p) => (p.stats?.runs || 0) / ((p.stats?.matches || 0) + 5);
const bowling = (p) => ((p.stats?.wickets || 0) + 1) / ((p.stats?.matches || 0) + 8) + (p.role === 'Bowler' ? 1 : p.role === 'All-rounder' ? 0.5 : -2);

export function autoLineup(players) {
  const xi = [];
  const add = (list, limit) => list.forEach((p) => {
    if (xi.length < limit && !xi.includes(p) && !(p.isOverseas && xi.filter((x) => x.isOverseas).length >= 4)) xi.push(p);
  });
  const byBat = [...players].sort((a, b) => batting(b) - batting(a));
  add(byBat.filter((p) => p.role === 'Wicketkeeper'), 1);
  add([...players].sort((a, b) => bowling(b) - bowling(a)), 6);
  add(byBat, 11);
  xi.sort((a, b) => batting(b) - batting(a));
  const leaders = [...xi].sort((a, b) => (b.stats?.matches || 0) - (a.stats?.matches || 0));
  return { order: [...xi, ...players.filter((p) => !xi.includes(p))].map((p) => p.id), captain: leaders[0]?.id, vice: leaders[1]?.id };
}

export function lineupFor(team, saved) {
  const line = saved || autoLineup(team.players);
  const byId = new Map(team.players.map((p) => [p.id, p]));
  const xi = line.order.slice(0, 11).map((id) => byId.get(id)).filter(Boolean);
  for (let n = 1; xi.length < 11; n++) xi.push({ id: `${team.code}-${n}`, name: `${team.code} Reserve ${n}`, role: 'Batsman' });
  const bench = line.order.slice(11).map((id) => byId.get(id)).filter(Boolean);
  return { bench, code: team.code, name: team.name, colour: team.colour, xi, captain: line.captain, vice: line.vice };
}

const lines = {
  0: ['Solid defence.', 'Beaten! No run.', 'Straight to the fielder.', 'Good length, dot ball.'],
  1: ['Nudged away for a single.', 'Quick single taken.', 'Pushed to long on.'],
  2: ['They come back for two!', 'Placed into the gap, two runs.'],
  4: ['FOUR! Cracked through the covers!', 'FOUR! Pulled away with power!', 'FOUR! Threaded past point!'],
  6: ['SIX! That is huge, into the stands!', 'SIX! Over long off, what a strike!', 'SIX! Out of the ground!'],
};

const pitches = [['Balanced pitch', 1, 1], ['Flat batting pitch', 1.18, 0.88], ['Tricky bowling pitch', 0.84, 1.18]];

function innings(bat, bowl, random, target, [, hit, risk] = pitches[0]) {
  const batters = bat.xi.map((p) => ({ p, team: bat.code, r: 0, b: 0, four: 0, six: 0, out: '', form: 0.75 + random() * 0.5 }));
  let attack = bowl.xi.filter((p) => p.role === 'Bowler' || p.role === 'All-rounder').sort((a, b) => bowling(b) - bowling(a)).slice(0, 6);
  for (let i = 10; attack.length < 5; i--) if (!attack.includes(bowl.xi[i])) attack.push(bowl.xi[i]);
  const bowlers = attack.map((p) => ({ p, team: bowl.code, b: 0, r: 0, w: 0 }));
  const keeper = bowl.xi.find((p) => p.role === 'Wicketkeeper') || bowl.xi[0];
  const events = [], catches = [], recent = [];
  let score = 0, wickets = 0, legal = 0, s = 0, n = 1, next = 2, bowler, last;
  while (legal < 120 && wickets < 10 && !(target && score >= target)) {
    const over = Math.floor(legal / 6);
    if (legal % 6 === 0 && (!bowler || bowler.over !== over)) {
      const free = bowlers.filter((x) => x !== last && x.b < 24);
      free.sort((a, b) => (over >= 16 ? 0 : a.b - b.b) || bowling(b.p) - bowling(a.p));
      bowler = last = free[0] || bowlers[0];
      bowler.over = over;
    }
    const x = batters[s], wide = random() < 0.035;
    let runs = 0, how = '', text;
    if (wide) {
      score += 1; bowler.r += 1; runs = 1; text = 'Wide ball, one extra.';
    } else {
      const stats = x.p.stats, trust = Math.min(1, (stats?.balls || 0) / 200);
      const sr = 118 + trust * ((stats?.sr || 118) - 118), avg = 16 + trust * ((stats?.avg || 16) - 16);
      const econ = bowler.p.stats?.econ || 8.6;
      const out = Math.min(0.1, Math.max(0.028, sr / 100 / Math.max(avg, 9))) * (8.3 / econ) * (over >= 16 ? 1.3 : 1) / x.form * 0.74 * risk;
      const power = Math.min(1.9, (sr / 124) * (econ / 8.3) * x.form * hit * (over < 6 ? 1.1 : over >= 16 ? 1.35 : 0.9));
      legal += 1; x.b += 1; bowler.b += 1;
      if (random() < out) {
        const roll = random(), fielder = pick(bowl.xi.filter((p) => p !== bowler.p), random);
        wickets += 1;
        if (roll < 0.55) { how = `c ${fielder.name} b ${bowler.p.name}`; catches.push({ p: fielder, team: bowl.code }); }
        else if (roll < 0.8) how = `b ${bowler.p.name}`;
        else if (roll < 0.9) how = `lbw b ${bowler.p.name}`;
        else if (roll < 0.94 && keeper !== bowler.p) { how = `st ${keeper.name} b ${bowler.p.name}`; catches.push({ p: keeper, team: bowl.code }); }
        else how = 'run out';
        if (how !== 'run out') bowler.w += 1;
        x.out = how;
        text = `OUT! ${x.p.name} ${how}`;
      } else {
        const y = random();
        runs = y < 0.062 * power ? 6 : y < 0.19 * power ? 4 : y < 0.19 * power + 0.07 ? 2 : y < 0.19 * power + 0.46 ? 1 : 0;
        score += runs; x.r += runs; bowler.r += runs;
        if (runs === 4) x.four += 1;
        if (runs === 6) x.six += 1;
        text = pick(lines[runs], random);
      }
    }
    recent.push(how ? 'W' : wide ? 'wd' : String(runs));
    events.push({
      team: bat.code, over: `${Math.floor(legal / 6)}.${legal % 6}`, legal, score, wickets, target, runs, wide, how, text,
      striker: { name: x.p.name, r: x.r, b: x.b }, non: { name: batters[n].p.name, r: batters[n].r, b: batters[n].b },
      bowler: { name: bowler.p.name, fig: `${bowler.w}/${bowler.r} (${Math.floor(bowler.b / 6)}.${bowler.b % 6})` },
      recent: recent.slice(-7), angle: random() * 6.283, key: `${bat.code}-${events.length}`,
    });
    if (how) { s = Math.min(next, 10); next += 1; }
    else if (!wide && runs % 2) [s, n] = [n, s];
    if (!wide && legal % 6 === 0) [s, n] = [n, s];
  }
  return { code: bat.code, score, wickets, legal, events, batters: batters.filter((b, i) => i < next), bowlers: bowlers.filter((b) => b.b), catches };
}

export const points = ({ r = 0, six = 0, four = 0 }, w = 0, c = 0) => r + 2 * six + four + 25 * w + 8 * c;

// A player can miss a match if a fit replacement is on the bench
function fit(team, random, out) {
  const spare = [...(team.bench || [])];
  if (random() > 0.12 || !spare.length) return team;
  const i = Math.floor(random() * team.xi.length), hurt = team.xi[i];
  const cover = spare.find((p) => p.role === hurt.role && !p.isOverseas);
  if (!cover) return team;
  out.push(`${hurt.name} (${team.code})`);
  return { ...team, xi: team.xi.map((p) => (p === hurt ? cover : p)) };
}

export function playMatch(a, b, seed, mine, choice) {
  const random = rng(seed);
  const injured = [];
  const home = fit(a, random, injured), away = fit(b, random, injured);
  const pitch = pitches[Math.floor(random() * pitches.length)];
  const [won, lost] = random() < 0.5 ? [home, away] : [away, home];
  const call = won.code === mine ? choice : random() < 0.5 ? 'bat' : 'bowl';
  const [first, second] = call === 'bat' ? [won, lost] : [lost, won];
  const one = innings(first, second, random, undefined, pitch);
  const two = innings(second, first, random, one.score + 1, pitch);
  const tied = one.score === two.score;
  const winner = two.score > one.score ? second : !tied ? first : random() < 0.5 ? home : away;
  const result = tied ? `Scores level. ${winner.name} win the Super Over` :
    winner === second ? `${winner.name} win by ${10 - two.wickets} wickets` : `${winner.name} win by ${one.score - two.score} runs`;
  const tally = new Map();
  const give = (row, value) => {
    const t = tally.get(row.p.id) || { name: row.p.name, team: row.team, pts: 0 };
    t.pts += value;
    tally.set(row.p.id, t);
  };
  [one, two].forEach((i) => {
    i.batters.forEach((x) => give(x, points(x)));
    i.bowlers.forEach((x) => give(x, points({}, x.w) + Math.max(0, (x.b * 8) / 6 - x.r) / 2));
    i.catches.forEach((x) => give(x, 8));
  });
  const best = [...tally.values()].sort((x, y) => (y.pts + (y.team === winner.code ? 15 : 0)) - (x.pts + (x.team === winner.code ? 15 : 0)))[0];
  return { a, b, first: first.code, innings: [one, two], winner: winner.code, result, motm: best, toss: `${won.name} won the toss and chose to ${call}. ${pitch[0]}.${injured.length ? ` Injured: ${injured.join(', ')}.` : ''}` };
}
