import { useEffect, useState } from 'react';
import api from '../../api/client.js';
import { price } from '../../utils/format.js';
import { PlayerPhoto } from './Player.jsx';

const need = { Batsman: 6, Bowler: 7, 'All-rounder': 4, Wicketkeeper: 2 };
const avg = (list) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0);

// Ratings out of 100, based on each player's IPL record
export function rate(players) {
  const top = (f, n) => avg(players.map(f).sort((a, b) => b - a).slice(0, n));
  const bat = top((p) => Math.min(100, ((p.stats?.runs || 0) / (p.stats?.matches || 1)) * 3.3), 6);
  const bowl = top((p) => Math.min(100, ((p.stats?.wickets || 0) / (p.stats?.matches || 1)) * 70), 5);
  const balance = avg(Object.entries(need).map(([role, n]) => Math.min(100, (players.filter((p) => p.role === role).length / n) * 100)));
  return { Batting: bat, Bowling: bowl, Balance: balance };
}

export function Strength({ squad }) {
  return (
    <section className="mt-4 rounded-xl bg-panel p-3">
      <h2 className="font-bold">Team strength</h2>
      {Object.entries(rate(squad)).map(([label, v]) => (
        <div key={label} className="mt-1 flex items-center gap-2 text-sm">
          <span className="w-16">{label}</span>
          <span className="h-2 flex-1 rounded bg-white/10"><span className="block h-2 rounded bg-sold transition-all" style={{ width: `${v}%` }} /></span>
          <b className="w-8 text-right">{v}</b>
        </div>
      ))}
      <p className="mt-2 text-sm text-white/70">{Object.entries(need).map(([role, n]) => `${role}: ${squad.filter((p) => p.role === role).length} of ${n}`).join(', ')}</p>
    </section>
  );
}

function gavel() {
  const audio = new AudioContext();
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = 'square'; o.frequency.value = 140;
  g.gain.setValueAtTime(0.5, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.18);
  o.connect(g).connect(audio.destination);
  o.start(); o.stop(audio.currentTime + 0.2);
  o.onended = () => audio.close();
}

export function useAuctioneer(on, call, status, winner, amount) {
  const say = (text) => { window.speechSynthesis?.cancel(); window.speechSynthesis?.speak(new SpeechSynthesisUtterance(text)); };
  useEffect(() => { if (on && call.startsWith('Going')) say(call); }, [call]);
  useEffect(() => {
    if (!on || !status || status === 'open') return;
    gavel();
    say(status === 'sold' ? `Sold to ${winner} for ${amount / 100} crore` : 'Unsold');
  }, [status]);
}

export function SoldCard({ player, team, amount }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-1/4 z-20 flex justify-center px-4">
      <div className="flex items-center gap-4 rounded-2xl border-4 border-paddle p-5 shadow-2xl motion-safe:animate-[stamp_.5s]" style={{ background: team.colour }}>
        <PlayerPhoto name={player.name} url={player.imageUrl} />
        <div className="[text-shadow:0_1px_4px_black]">
          <p className="font-display text-4xl font-extrabold">Sold to {team.code}</p>
          <p className="text-xl">{player.name}</p>
          <p className="font-display text-5xl font-extrabold">{price(amount)}</p>
        </div>
      </div>
    </div>
  );
}

function poster(name, squad) {
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 260 + squad.length * 52;
  const x = c.getContext('2d');
  x.fillStyle = '#0f1b3d'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#ffc629'; x.font = 'bold 64px sans-serif'; x.fillText(name, 60, 120);
  x.fillStyle = '#fff'; x.font = '36px sans-serif';
  squad.forEach((p, i) => { x.fillText(`${p.name} (${p.role})`, 60, 220 + i * 52); x.fillText(price(p.price), 840, 220 + i * 52); });
  const link = document.createElement('a');
  link.href = c.toDataURL(); link.download = 'my-squad.png'; link.click();
}

export function Report({ id }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get(`/auctions/${id}/squads`).then((r) => setData(r.data)).catch(() => setError('Could not load the report card. Refresh to try again.')); }, [id]);
  if (!data) return <p className="mt-4">{error || 'Preparing report card'}</p>;
  const rows = data.teams.map((t) => ({ ...t, score: avg(Object.values(rate(t.players))) })).sort((a, b) => b.score - a.score);
  const mine = data.teams.find((t) => t.code === data.userTeamCode);
  const all = data.teams.flatMap((t) => t.players.map((p) => ({ ...p, team: t.code })));
  const costly = [...all].sort((a, b) => b.price - a.price)[0];
  const value = (p) => (rate([p]).Batting + rate([p]).Bowling) / (p.price + 100);
  const bargain = [...all].sort((a, b) => value(b) - value(a))[0];
  const badges = [
    ['Full house', mine.players.length >= 18],
    ['Big signing', mine.players.some((p) => p.price >= 1500)],
    ['Money saver', mine.players.length >= 18 && mine.purse >= 1000],
    ['Best squad', rows[0].code === mine.code],
  ].filter((b) => b[1]);
  return (
    <section className="mt-4 rounded-xl bg-panel p-4">
      <h2 className="font-display text-3xl font-extrabold">Auction report card</h2>
      <ol className="mt-2">
        {rows.map((t, i) => (
          <li key={t.code} className={`flex justify-between border-b border-white/10 py-1 ${t.code === mine.code ? 'font-bold text-paddle' : ''}`}>
            <span>{i + 1}. {t.name}</span><span>Grade {i < 2 ? 'A' : i < 5 ? 'B' : i < 8 ? 'C' : 'D'} ({t.score})</span>
          </li>
        ))}
      </ol>
      {costly && <p className="mt-3">Costliest buy: {costly.name}, {costly.team}, {price(costly.price)}<br />Best bargain: {bargain.name}, {bargain.team}, {price(bargain.price)}</p>}
      <p className="mt-2">Your badges: {badges.map((b) => b[0]).join(', ') || 'none yet'}</p>
      <button className="mt-3 rounded-md bg-paddle px-4 py-2 font-bold text-pitch" onClick={() => poster(mine.name, mine.players)}>Download squad poster</button>
    </section>
  );
}
