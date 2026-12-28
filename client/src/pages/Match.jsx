import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client.js';
import Ground, { sound } from '../components/common/Ground.jsx';
import { PlayerPhoto } from '../components/common/Player.jsx';
import { lineupFor } from '../utils/matchSim.js';
import { awards, buildSeason, standings } from '../utils/tournament.js';

const button = 'rounded-md border border-white/30 px-3 py-2 font-bold disabled:opacity-40';
const gold = 'rounded-md bg-paddle px-4 py-2 font-bold text-pitch';

function Scorecard({ match, inn, names }) {
  const tag = (p) => `${p.name}${p.id === names.captain ? ' (c)' : p.id === names.vice ? ' (vc)' : ''}`;
  return (
    <div className="rounded-lg bg-panel p-3 text-sm">
      <p className="font-extrabold">{inn.code} {inn.score}/{inn.wickets} ({Math.floor(inn.legal / 6)}.{inn.legal % 6})</p>
      {inn.batters.map((x) => (
        <p key={x.p.id} className="flex justify-between gap-2"><span>{tag(x.p)} <span className="text-white/50">{x.out || 'not out'}</span></span><b>{x.r} ({x.b})</b></p>
      ))}
      <p className="mt-2 font-bold text-paddle">{inn.code === match.a.code ? match.b.code : match.a.code} bowling</p>
      {inn.bowlers.map((x) => (
        <p key={x.p.id} className="flex justify-between"><span>{tag(x.p)}</span><b>{x.w}/{x.r} ({Math.floor(x.b / 6)}.{x.b % 6})</b></p>
      ))}
    </div>
  );
}

export default function Match() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [day, setDay] = useState(0);
  const [format, setFormat] = useState('ipl');
  const [open, setOpen] = useState(null);
  const [ball, setBall] = useState(-1);
  const [ms, setMs] = useState(1800);
  const [playing, setPlaying] = useState(false);
  const [audio, setAudio] = useState(true);
  const [voice, setVoice] = useState(false);
  const [tab, setTab] = useState('matches');
  const [error, setError] = useState('');
  const [highlights, setHighlights] = useState(false);
  const [choice, setChoice] = useState(() => { try { return localStorage.getItem(`toss-${id}`) || 'bowl'; } catch { return 'bowl'; } });

  useEffect(() => {
    api.get(`/auctions/${id}/squads`).then((r) => {
      setData(r.data);
      setDay(r.data.tournament?.day || 0);
      setFormat(r.data.tournament?.format || 'ipl');
    }).catch(() => setError('Could not load the squads.'));
  }, [id]);

  const teams = useMemo(() => data?.teams.map((t) => lineupFor(t, t.code === data.userTeamCode ? data.lineup : null)) || [], [data]);
  const season = useMemo(() => (teams.length ? buildSeason(teams, id, format, data.userTeamCode, choice) : null), [teams, id, format, choice]);
  const events = useMemo(() => open?.innings.flatMap((i) => i.events).filter((e) => !highlights || e.how || e.runs === 6 || e.legal > 114 || (e.target && e.score >= e.target)) || [], [open, highlights]);
  const event = events[ball];
  const over = open && ball >= events.length - 1;

  useEffect(() => {
    if (!playing || !open || over) return;
    const timer = setTimeout(() => setBall((b) => b + 1), ms);
    return () => clearTimeout(timer);
  }, [playing, ball, ms, open, over]);

  useEffect(() => {
    if (!event) return;
    if (audio && ms > 300) sound(event);
    if (voice && ms > 1000) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(over ? `${event.text}. ${open.result}` : event.text));
    }
  }, [ball]);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  if (!data) return <p className="p-8">{error || 'Loading'}</p>;
  if (data.status !== 'completed') {
    return <p className="p-8">Finish the auction first. <Link className="text-paddle underline" to={`/auctions/${id}`}>Back to the auction room</Link></p>;
  }

  const mine = data.userTeamCode;
  const shown = season.days.slice(0, day).flat();
  const table = standings(teams, season.days.slice(0, Math.min(day, season.league)).flat());
  const champion = day === season.days.length && season.days[day - 1][0].winner;
  const team = (code) => teams.find((t) => t.code === code);
  const save = (next, f = format) => {
    setDay(next);
    setFormat(f);
    api.put(`/auctions/${id}/tournament`, { day: next, format: f }).catch(() => setError('Progress was not saved.'));
  };
  const watch = (match) => { setOpen(match); setBall(-1); setHighlights(false); setPlaying(true); window.scrollTo(0, 0); };
  const roles = (code) => team(code);

  if (open) {
    const batting = event?.team || open.first;
    const bowling = batting === open.a.code ? open.b.code : open.a.code;
    const need = event?.target && event.target - event.score;
    return (
      <main className="mx-auto max-w-5xl px-3 py-3">
        <button className={button} onClick={() => { setOpen(null); setPlaying(false); window.speechSynthesis?.cancel(); }}>Back to season</button>
        <p className="mt-2 text-center text-sm uppercase tracking-widest text-paddle">{open.label} · {open.a.name} v {open.b.name}</p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-paddle/40 bg-black/60 px-4 py-3" style={{ borderLeft: `10px solid ${team(batting).colour}` }}>
          <p className="text-4xl font-black">{batting} <span className="text-paddle">{event ? `${event.score}/${event.wickets}` : '0/0'}</span> <span className="text-lg">({event?.over || '0.0'})</span></p>
          <p className="text-sm">
            {!event ? open.toss : event.target
              ? need > 0 ? `Need ${need} from ${120 - event.legal} balls · RRR ${((6 * need) / Math.max(1, 120 - event.legal)).toFixed(2)}` : 'Target reached'
              : `Run rate ${((6 * event.score) / Math.max(1, event.legal)).toFixed(2)}`}
          </p>
          <div className="flex gap-1">
            {event?.recent.map((r, i) => (
              <span key={i} className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${r === 'W' ? 'bg-unsold' : r === '6' || r === '4' ? 'bg-paddle text-pitch' : 'bg-white/15'}`}>{r}</span>
            ))}
          </div>
        </div>
        <p className="mt-2 text-center text-sm">{open.toss}</p>
        <div className="mt-3 grid gap-3 md:grid-cols-[3fr_2fr]">
          <div className="relative">
            <Ground event={event} colours={[team(batting).colour, team(bowling).colour]} ms={ms} />
            {event && (event.how || event.runs >= 4) && (
              <p key={event.key} className="pointer-events-none absolute inset-0 flex items-center justify-center text-7xl font-black text-paddle drop-shadow-[0_4px_4px_black] motion-safe:animate-[boom_.5s]">
                {event.how ? 'OUT!' : event.runs === 6 ? 'SIX!' : 'FOUR!'}
              </p>
            )}
            <style>{'@keyframes boom{from{transform:scale(3);opacity:0}}'}</style>
          </div>
          <div className="space-y-2">
            {event && [['🏏', event.striker, `${event.striker.r} (${event.striker.b}) *`], ['🏏', event.non, `${event.non.r} (${event.non.b})`], ['🔴', event.bowler, event.bowler.fig]].map(([icon, p, figure]) => (
              <div key={p.name} className="flex items-center gap-3 rounded-lg bg-panel p-2">
                <PlayerPhoto name={p.name} size="h-14 w-14 text-sm" />
                <span className="flex-1 font-bold">{icon} {p.name}</span><b className="text-paddle">{figure}</b>
              </div>
            ))}
            <p aria-live="polite" className="rounded-lg bg-black/40 p-3 font-bold">{event ? event.text : 'The players are walking out…'}</p>
            <ul className="text-sm text-white/60">
              {events.slice(Math.max(0, ball - 5), Math.max(0, ball)).reverse().map((e) => <li key={e.key}>{e.over} {e.text}</li>)}
            </ul>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button className={gold} onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
          <button className={button} onClick={() => setMs(ms === 1800 ? 700 : ms === 700 ? 120 : 1800)}>Speed {ms === 1800 ? '1x' : ms === 700 ? '2.5x' : '15x'}</button>
          <button className={button} onClick={() => setAudio(!audio)}>Sound {audio ? 'on' : 'off'}</button>
          <button className={button} onClick={() => setVoice(!voice)}>Commentary voice {voice ? 'on' : 'off'}</button>
          <button className={button} onClick={() => setBall(events.length - 1)}>Skip to result</button>
          <button className={button} onClick={() => { setHighlights(!highlights); setBall(-1); setPlaying(true); }}>{highlights ? 'Full match' : 'Highlights'}</button>
        </div>
        {over && (
          <section className="mt-4 text-center">
            <p className="text-2xl font-extrabold text-sold">{open.result}</p>
            <div className="mx-auto mt-2 flex max-w-sm items-center gap-3 rounded-xl border-2 border-paddle p-3 text-left">
              <PlayerPhoto name={open.motm.name} size="h-20 w-20" />
              <p><span className="block text-sm text-paddle">⭐ Player of the Match</span><b className="text-xl">{open.motm.name}</b> ({open.motm.team})</p>
            </div>
            <div className="mt-3 grid gap-3 text-left md:grid-cols-2">
              {open.innings.map((inn) => <Scorecard key={inn.code} match={open} inn={inn} names={roles(inn.code)} />)}
            </div>
          </section>
        )}
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-4">
      <header className="rounded-2xl border-b-8 bg-[radial-gradient(ellipse_at_50%_0,#3b62c4,#14234d_55%,#070c1f)] p-6 text-center" style={{ borderColor: team(mine).colour }}>
        <h1 className="font-display text-5xl font-extrabold">IPL {data.year} Tournament</h1>
        <p className="mt-1">{team(mine).name}</p>
        <ol className="mt-4 flex justify-center gap-2 text-sm font-bold">
          {['League', 'Knockouts', 'Final'].map((stage, i) => (
            <li key={stage} className={`rounded-full px-4 py-1 ${i === (day < season.league ? 0 : day < season.days.length - 1 ? 1 : 2) ? 'bg-paddle text-pitch' : 'bg-white/10'}`}>{stage}</li>
          ))}
        </ol>
      </header>
      <p><Link to={`/auctions/${id}/team`} className="text-paddle underline">Manage team</Link> · Captain: {team(mine).xi.find((p) => p.id === team(mine).captain)?.name || 'not set'}</p>
      {error && <p role="alert" className="text-unsold">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label>Knockouts <select className="rounded bg-panel p-2" value={format} disabled={day > season.league} onChange={(e) => save(day, e.target.value)}>
          <option value="ipl">IPL playoffs</option><option value="semi">Semi-finals and final</option>
        </select></label>
        <label>If we win the toss <select className="rounded bg-panel p-2" value={choice} disabled={day > 0} onChange={(e) => { setChoice(e.target.value); try { localStorage.setItem(`toss-${id}`, e.target.value); } catch { /* not saved */ } }}>
          <option value="bat">Bat first</option><option value="bowl">Bowl first</option>
        </select></label>
        <button className={gold} disabled={day >= season.days.length} onClick={() => save(day + 1)}>Finish this match day</button>
        {day < season.league && <button className={button} onClick={() => save(season.league)}>Simulate league</button>}
        {day > 0 && <button className={button} onClick={() => save(0)}>Reset</button>}
      </div>

      {champion && (
        <div className="mt-4 rounded-2xl border-2 border-paddle bg-black/40 p-5 text-center">
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 motion-reduce:hidden">
            <style>{'@keyframes fall{to{transform:translateY(110vh) rotate(720deg)}}'}</style>
            {Array.from({ length: 40 }, (_, i) => <span key={i} className="absolute -top-4 h-3 w-2" style={{ left: `${(i * 37) % 100}%`, background: [team(champion).colour, '#ffc629', '#fff'][i % 3], animation: `fall ${2 + (i % 5) / 2}s ${(i % 7) / 5}s ease-in forwards` }} />)}
          </div>
          <p className="text-6xl motion-safe:animate-bounce">🏆</p>
          <p className="text-2xl font-black text-paddle">{team(champion).name} are IPL {data.year} champions!</p>
        </div>
      )}
      <div className="mt-4 flex gap-2">
        {['matches', 'table', 'awards'].map((t) => <button key={t} className={`${button} capitalize ${tab === t ? 'bg-panel' : ''}`} onClick={() => setTab(t)}>{t}</button>)}
      </div>

      {tab === 'matches' && season.days.slice(0, day + 1).map((list, d) => ({ list, d })).reverse().map(({ list, d }) => (
        <section key={d} className="mt-4">
          <h2 className="font-bold">Day {d + 1} {d === day ? '· today' : ''} {d >= season.league && '· knockouts'}</h2>
          {[...list].sort((m) => ([m.a.code, m.b.code].includes(mine) ? -1 : 1)).map((m) => (
            <button key={m.a.code + m.b.code} onClick={() => watch(m)} className={`mt-2 flex w-full justify-between gap-3 rounded-lg bg-panel p-3 text-left ${[m.a.code, m.b.code].includes(mine) ? 'ring-1 ring-paddle' : ''}`}>
              <span><b className="flex items-center gap-2 font-display text-2xl">{[m.a, m.b].map((t, i) => <span key={t.code} className="flex items-center gap-2">{i === 1 && <span className="text-sm text-white/50">v</span>}<span style={{ background: t.colour }} className="rounded px-2 [text-shadow:0_1px_3px_black]">{t.code}</span></span>)}</b>{d < day && <span className="block text-sm">{m.innings.map((n) => `${n.code} ${n.score}/${n.wickets}`).join(', ')}</span>}<span className="block text-sm text-white/60">{m.label}</span></span>
              <span className="text-right text-sm">{d < day ? <>{m.result}<span className="block text-paddle">⭐ {m.motm.name}</span></> : '▶ Watch live'}</span>
            </button>
          ))}
        </section>
      ))}

      {tab === 'table' && (
        <table className="mt-3 w-full rounded-lg bg-panel text-center">
          <thead><tr>{['#', 'Team', 'P', 'W', 'L', 'NRR', 'Pts'].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
          <tbody>
            {table.map((r, i) => (
              <tr key={r.code} className={`${r.code === mine ? 'font-extrabold text-paddle' : ''} ${i === 3 ? 'border-b-2 border-sold' : ''}`}>
                <td className="p-1">{i + 1}</td><td><span aria-hidden="true" className="mr-2 inline-block h-3 w-3 rounded-full" style={{ background: team(r.code).colour }} />{r.code}</td><td>{r.p}</td><td>{r.w}</td><td>{r.p - r.w}</td><td>{r.nrr.toFixed(2)}</td><td>{2 * r.w}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {tab === 'awards' && (shown.length ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {awards(shown).map((a) => (
            <section key={a.title} className="rounded-xl bg-panel p-3">
              <h2 className="font-extrabold">{a.title}</h2>
              {a.rows.map((r, i) => <p key={r.name} className={`flex justify-between ${i ? 'text-sm text-white/60' : 'text-lg text-paddle'}`}><span>{r.name} ({r.team})</span><b>{r.value}</b></p>)}
              {!a.rows.length && <p className="text-sm text-white/60">No one qualifies yet</p>}
            </section>
          ))}
        </div>
      ) : <p className="mt-3">Finish a match day to see the awards.</p>)}
    </main>
  );
}
