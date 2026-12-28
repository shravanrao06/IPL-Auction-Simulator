import { playMatch, points } from './matchSim.js';

export function standings(teams, matches) {
  const rows = new Map(teams.map((t) => [t.code, { code: t.code, p: 0, w: 0, rf: 0, of: 0, ra: 0, oa: 0 }]));
  matches.forEach((m) => m.innings.forEach((inn) => {
    const bat = rows.get(inn.code), bowl = rows.get(inn.code === m.a.code ? m.b.code : m.a.code);
    const overs = inn.wickets === 10 ? 20 : inn.legal / 6;
    bat.rf += inn.score; bat.of += overs; bowl.ra += inn.score; bowl.oa += overs;
    bat.p += 0.5; bowl.p += 0.5;
    if (m.winner === inn.code) bat.w += 1;
  }));
  return [...rows.values()].map((r) => ({ ...r, nrr: (r.rf / (r.of || 1) - r.ra / (r.oa || 1)) || 0 }))
    .sort((x, y) => y.w - x.w || y.nrr - x.nrr);
}

// days: league rounds (each pair once), then the knockouts
export function buildSeason(teams, seed, format, mine, choice = 'bowl') {
  const ring = teams.length % 2 ? [...teams, null] : [...teams];
  const days = [];
  const play = (a, b, label) => ({ ...playMatch(a, b, `${seed}-${label}-${a.code}-${b.code}`, mine, choice), label });
  for (let d = 0; d < ring.length - 1; d++) {
    const day = [];
    for (let i = 0; i < ring.length / 2; i++) {
      const a = ring[i], b = ring[ring.length - 1 - i];
      if (a && b) day.push(play(a, b, `Round ${d + 1}`));
    }
    days.push(day);
    ring.splice(1, 0, ring.pop());
  }
  const league = days.length;
  const top = standings(teams, days.flat()).slice(0, 4).map((r) => teams.find((t) => t.code === r.code));
  const won = (m) => (m.winner === m.a.code ? m.a : m.b);
  const lost = (m) => (m.winner === m.a.code ? m.b : m.a);
  if (format === 'semi') {
    const semis = [play(top[0], top[3], 'Semi-final 1'), play(top[1], top[2], 'Semi-final 2')];
    days.push(semis, [play(won(semis[0]), won(semis[1]), 'Final')]);
  } else {
    const q1 = play(top[0], top[1], 'Qualifier 1'), el = play(top[2], top[3], 'Eliminator');
    const q2 = play(lost(q1), won(el), 'Qualifier 2');
    days.push([q1, el], [q2], [play(won(q1), won(q2), 'Final')]);
  }
  return { days, league };
}

export function awards(matches) {
  const all = new Map();
  const get = (x) => {
    if (!all.has(x.p.id)) all.set(x.p.id, { name: x.p.name, team: x.team, young: (x.p.stats?.matches || 0) < 15, r: 0, b: 0, six: 0, four: 0, w: 0, balls: 0, conceded: 0, c: 0, hs: 0, bw: 0, br: 999 });
    return all.get(x.p.id);
  };
  matches.forEach((m) => m.innings.forEach((i) => {
    i.batters.forEach((x) => { const t = get(x); t.r += x.r; t.b += x.b; t.six += x.six; t.four += x.four; t.hs = Math.max(t.hs, x.r); });
    i.bowlers.forEach((x) => {
      const t = get(x); t.w += x.w; t.balls += x.b; t.conceded += x.r;
      if (x.w > t.bw || (x.w === t.bw && x.r < t.br)) { t.bw = x.w; t.br = x.r; }
    });
    i.catches.forEach((x) => { get(x).c += 1; });
  }));
  const list = [...all.values()];
  const top = (title, score, show, filter = () => true) => {
    const rows = list.filter(filter).sort((a, b) => score(b) - score(a)).slice(0, 3);
    return { title, rows: rows.filter((p) => score(p) > -999).map((p) => ({ name: p.name, team: p.team, value: show(p) })) };
  };
  return [
    top('🧢 Orange Cap', (p) => p.r, (p) => `${p.r} runs`),
    top('🟣 Purple Cap', (p) => p.w * 1000 - p.conceded, (p) => `${p.w} wickets`, (p) => p.w > 0),
    top('🏅 Player of the Series', (p) => points(p, p.w, p.c), (p) => `${points(p, p.w, p.c)} pts`),
    top('🌟 Emerging Player', (p) => points(p, p.w, p.c), (p) => `${points(p, p.w, p.c)} pts`, (p) => p.young),
    top('💥 Most Sixes', (p) => p.six, (p) => `${p.six} sixes`),
    top('🎯 Most Fours', (p) => p.four, (p) => `${p.four} fours`),
    top('🔥 Highest Score', (p) => p.hs, (p) => `${p.hs}`),
    top('⚡ Best Bowling', (p) => p.bw * 1000 - p.br, (p) => `${p.bw}/${p.br}`, (p) => p.bw > 0),
    top('🚀 Best Strike Rate (100+ runs)', (p) => p.r / p.b, (p) => `${Math.round((100 * p.r) / p.b)}`, (p) => p.r >= 100),
    top('🧊 Best Economy (10+ overs)', (p) => -p.conceded / p.balls, (p) => ((6 * p.conceded) / p.balls).toFixed(2), (p) => p.balls >= 60),
    top('🧤 Most Catches', (p) => p.c, (p) => `${p.c}`),
  ];
}
