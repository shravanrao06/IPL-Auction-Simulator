import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client.js';
import { PlayerPhoto, Record } from '../components/common/Player.jsx';
import { Report, SoldCard, Strength, useAuctioneer } from '../components/common/Extras.jsx';
import { price } from '../utils/format.js';

const button = 'rounded-md px-4 py-2 font-bold disabled:opacity-40';
const main_ = `${button} bg-paddle text-pitch`;
const other = `${button} border border-white/30`;

export default function AuctionRoom() {
  const { id } = useParams();
  const [a, setA] = useState(null);
  const [error, setError] = useState('');
  const [left, setLeft] = useState(null);
  const [extra, setExtra] = useState(0);
  const [speed, setSpeed] = useState('Fast');
  const [autoNext, setAutoNext] = useState(true);
  const [wait, seconds] = { Normal: [1400, 10], Fast: [700, 7], Turbo: [250, 4] }[speed];
  const [voice, setVoice] = useState(false);
  const queue = useRef(Promise.resolve());
  const pending = useRef(0);

  useEffect(() => {
    api.get(`/auctions/${id}`).then(({ data }) => setA(data)).catch(() => setError('Could not load the auction.'));
  }, [id]);

  // Requests run one at a time. Automatic turns are skipped while one is waiting.
  const act = useCallback((action, body) => {
    if (pending.current && (action === 'ai' || action === 'close' || action === 'next')) return;
    pending.current += 1;
    queue.current = queue.current.then(async () => {
      try {
        const { data } = await api.post(`/auctions/${id}/${action}`, body);
        setA(data);
        setError('');
      } catch (err) {
        setError(err.response?.data?.message || 'Could not reach the server.');
      } finally {
        pending.current -= 1;
      }
    });
  }, [id]);

  const open = a?.status === 'live' && a.lot?.status === 'open';
  const lotIndex = a?.lotIndex;
  const bids = a?.lot?.bids.length;

  // Each new bid restarts the countdown and gives computer teams a turn
  useEffect(() => {
    setExtra(0);
    if (!open) return setLeft(null);
    setLeft(seconds);
    const turn = setTimeout(() => act('ai', { lotIndex }), wait);
    return () => clearTimeout(turn);
  }, [open, lotIndex, bids, act, wait, seconds]);

  const closed = a?.status === 'live' && a.lot && a.lot.status !== 'open';
  useEffect(() => {
    if (!closed || !autoNext) return;
    const timer = setTimeout(() => act('next', { lotIndex }), wait + 800);
    return () => clearTimeout(timer);
  }, [closed, autoNext, lotIndex, act, wait]);

  useEffect(() => {
    if (!open || left === null) return;
    if (left === 0) {
      act('close', { lotIndex });
      const retry = setInterval(() => act('close', { lotIndex }), 1000);
      return () => clearInterval(retry);
    }
    const tick = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(tick);
  }, [left, open, lotIndex, act]);

  const call = !open || left === null || !a?.lot ? '' : left <= 2 && a.lot.currentBid ? 'Going twice…' : left <= 4 && a.lot.currentBid ? 'Going once…' : a.lot.leader ? `With ${a.lot.leader}` : 'Who will open the bidding?';
  useAuctioneer(voice, call, a?.lot?.status, a?.lot?.leader, a?.lot?.currentBid);

  if (!a) return <p className="p-8">{error || 'Loading'}</p>;
  const { lot, player, user } = a;
  const amount = a.nextBid + extra;
  const leader = a.teams.find((t) => t.code === lot?.leader);

  return (
    <main className="mx-auto max-w-5xl px-4 py-4">
      <style>{`@keyframes pop{from{transform:scale(1.4)}}@keyframes stamp{from{transform:scale(3) rotate(-25deg);opacity:0}}
        @keyframes swing{50%{transform:rotate(-45deg)}}.stage{background:radial-gradient(ellipse at 50% 0,#31509c 0,#14234d 45%,#090f24 100%)}`}</style>
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold">{user.name}</h1>
          <p>Purse {price(user.purse)}, squad {user.squadCount}/{a.maxSquad}, overseas {user.overseasCount}</p>
        </div>
        <Link to={`/auctions/${id}/squad`} className="text-paddle underline">Squads and compare</Link>
      </header>
      <div className="mt-2 h-2 rounded bg-white/10">
        <div className="h-2 rounded bg-paddle transition-all" style={{ width: `${(user.purse / a.startPurse) * 100}%` }} />
      </div>
      {error && <p role="alert" className="mt-3 text-unsold">{error}</p>}

      {a.status === 'ready' && <button className={`${main_} mt-6`} onClick={() => act('start')}>Start auction</button>}
      {a.status === 'completed' && (
        <p className="mt-6 text-xl font-bold">Auction complete. <Link to={`/auctions/${id}/match`} className="text-paddle underline">Play the tournament</Link> or <Link to={`/auctions/${id}/team`} className="text-paddle underline">pick your XI and captain</Link></p>
      )}

      <details className="mt-3 rounded-lg bg-white/5 p-3 text-sm">
        <summary className="cursor-pointer font-bold">How to play</summary>
        <p>Raise your paddle to bid, or pass to skip a player. Buy at least 18 players, with no more than 8 from overseas, then play the tournament.</p>
      </details>
      {a.status === 'completed' && <Report id={id} />}
      {lot?.status === 'sold' && a.status === 'live' && (lot.leader === user.code || lot.currentBid >= 1000) && <SoldCard player={player} team={leader} amount={lot.currentBid} />}

      {lot && a.status !== 'completed' && (
        <section className="stage mt-4 rounded-2xl border border-paddle/40 p-4 shadow-2xl">
          <p className="text-center text-sm uppercase tracking-widest text-paddle">
            {lot.round === 2 ? 'Accelerated round: unsold players' : lot.tier ? `${lot.tier} set` : 'Player auction'} · Lot {a.lotIndex + 1} of {a.totalLots}
          </p>
          <ol aria-label="Auction phases" className="mt-3 flex flex-wrap justify-center gap-2 text-sm">
            {a.phases.map((p) => (
              <li key={p.name} className={`rounded-full px-3 py-1 font-bold ${lot.round !== 2 && lot.tier === p.name ? 'bg-paddle text-pitch' : p.done === p.total ? 'bg-sold/20 text-sold' : 'bg-white/10'}`}>{p.name} {p.done}/{p.total}</li>
            ))}
          </ol>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-sm">
            <label>Speed <select value={speed} onChange={(e) => setSpeed(e.target.value)} className="rounded bg-panel p-1">{['Normal', 'Fast', 'Turbo'].map((s) => <option key={s}>{s}</option>)}</select></label>
            <label><input type="checkbox" checked={autoNext} onChange={(e) => setAutoNext(e.target.checked)} /> Next player automatically</label>
            <label><input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} /> Auctioneer voice</label>
            {a.status === 'live' && lot.tier && <button className="underline text-paddle" onClick={() => window.confirm('Let the computer finish this set, bidding for your team too?') && act('skipset')}>Finish this set</button>}
          </div>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <article className="rounded-xl bg-black/30 p-4">
              <div className="flex items-center gap-4">
                <PlayerPhoto name={player.name} url={player.imageUrl} />
                <div>
                  <h2 className="text-2xl font-extrabold">{player.name}</h2>
                  <p>{player.role}, {player.nationality}</p>
                  <p className="text-paddle">Base {price(lot.basePrice)}</p>
                </div>
              </div>
              <Record stats={player.stats} team={player.previousTeam} />
            </article>

            <div className="relative flex flex-col items-center rounded-xl bg-black/30 p-4 text-center">
              <span aria-hidden="true" key={`hammer-${lot.currentBid}-${lot.status}`} className="inline-block origin-bottom-left text-5xl motion-safe:animate-[swing_.4s]">🔨</span>
              <p className="mt-2 text-sm text-white/70">Current bid</p>
              <p key={`bid-${lot.currentBid}`} className="text-5xl font-extrabold text-paddle motion-safe:animate-[pop_.3s]">
                {lot.currentBid ? price(lot.currentBid) : price(lot.basePrice)}
              </p>
              <p aria-live="polite" className="mt-1 text-lg">{call}{a.status === 'paused' && ' (paused)'}</p>
              {open && (
                <div className="mt-2 h-2 w-full rounded bg-white/10">
                  <div className="h-2 rounded bg-sold transition-all duration-1000" style={{ width: `${(left / seconds) * 100}%` }} />
                </div>
              )}
              {lot.status !== 'open' && (
                <p className={`mt-3 -rotate-6 rounded border-4 px-6 py-2 text-3xl font-black motion-safe:animate-[stamp_.5s] ${lot.status === 'sold' ? 'border-sold text-sold' : 'border-unsold text-unsold'}`}>
                  {lot.status === 'sold' ? `SOLD to ${leader.code}${lot.currentBid === lot.basePrice ? ' at base price' : ''}` : 'UNSOLD'}
                </p>
              )}
              <ul className="mt-3 text-sm text-white/70">
                {lot.bids.slice(-4).reverse().map((b) => <li key={b.amount}>{b.team} bid {price(b.amount)}</li>)}
              </ul>
              {a.prediction && <p className="mt-auto pt-3 text-sm text-white/60">Estimate {price(a.prediction.expected)}</p>}
            </div>
          </div>

          <div className="sticky bottom-0 z-10 mt-4 flex flex-wrap justify-center gap-2 bg-pitch/95 py-2">
            {open && (
              <>
                <button className={`${main_} text-lg`} disabled={!!a.bidProblem || lot.userPassed} onClick={() => act('bid', { lotIndex, amount })}>Raise paddle {price(amount)}</button>
                <button className={other} onClick={() => setExtra(extra + 25)}>Increase bid</button>
                <button className={other} disabled={lot.userPassed || lot.leader === user.code} onClick={() => act('pass', { lotIndex })}>Pass</button>
                <button className={other} onClick={() => act('sell', { lotIndex })}>Sell player</button>
              </>
            )}
            {a.status === 'live' && lot.status !== 'open' && (
              <button className={main_} onClick={() => act('next', { lotIndex })}>Next player</button>
            )}
            {a.status === 'live' && <button className={other} onClick={() => act('pause')}>Pause</button>}
            {a.status === 'paused' && <button className={main_} onClick={() => act('resume')}>Resume</button>}
            {a.status === 'live' && (
              <button className={other} onClick={() => window.confirm('Let the computer finish the whole auction, bidding for your team too?') && act('finish')}>Finish auction for me</button>
            )}
          </div>
          {open && a.bidProblem && <p className="mt-2 text-center text-white/70">{a.bidProblem}</p>}

          <ul aria-label="Team tables" className="mt-5 grid grid-cols-4 gap-2 md:grid-cols-5">
            {a.teams.map((t) => (
              <li key={t.code} style={{ borderColor: t.colour }} className={`rounded-lg border-t-8 bg-black/40 p-2 text-center text-sm transition-transform ${lot.leader === t.code ? '-translate-y-2 ring-2 ring-paddle' : ''}`}>
                <p className="font-extrabold">{t.code}{t.code === user.code && ' (you)'}</p>
                <p className="text-white/70">{price(t.purse)}</p>
                <p className="text-white/70">{t.squadCount} players</p>
                {t.code !== user.code && <p className="text-xs text-paddle">{a.styles[t.code]}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Strength squad={a.squad} />
      <h2 className="mt-6 text-xl font-bold">Your squad</h2>
      {!a.squad.length && <p className="text-white/70">No players bought yet.</p>}
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {a.squad.map((p) => (
          <li key={p.name} className="flex items-center gap-3 rounded-lg bg-panel p-2">
            <PlayerPhoto name={p.name} url={p.imageUrl} size="h-12 w-12 text-sm" />
            <span>{p.name}<span className="block text-sm text-white/70">{p.role}, {price(p.price)}</span></span>
          </li>
        ))}
      </ul>
    </main>
  );
}
