import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client.js';
import { PlayerPhoto } from '../components/common/Player.jsx';
import { autoLineup } from '../utils/matchSim.js';

const position = (i) => (i < 2 ? 'Opener' : i === 2 ? 'No. 3' : i < 5 ? 'Middle order' : i < 7 ? 'Finisher' : i < 11 ? `Lower order` : 'Bench');

export default function Manage() {
  const { id } = useParams();
  const [team, setTeam] = useState(null);
  const [line, setLine] = useState(null);
  const [message, setMessage] = useState('');
  const fail = (e) => setMessage(e.response?.data?.message || 'Could not reach the server.');

  useEffect(() => {
    api.get(`/auctions/${id}/squads`).then(({ data }) => {
      const mine = data.teams.find((t) => t.code === data.userTeamCode);
      setTeam(mine);
      setLine(data.lineup || autoLineup(mine.players));
    }).catch(fail);
  }, [id]);

  if (!team) return <p className="p-8">{message || 'Loading'}</p>;
  const byId = new Map(team.players.map((p) => [p.id, p]));
  const move = (i, to) => {
    if (to < 0 || to >= line.order.length) return;
    const order = [...line.order];
    [order[i], order[to]] = [order[to], order[i]];
    setLine({ ...line, order });
  };
  const overseas = line.order.slice(0, 11).filter((x) => byId.get(x).isOverseas).length;
  const save = () => api.put(`/auctions/${id}/team`, line).then(({ data }) => setMessage(data.message)).catch(fail);

  return (
    <main className="mx-auto max-w-2xl px-4 py-4">
      <h1 className="text-3xl font-extrabold">Manage {team.name}</h1>
      <p className={overseas > 4 ? 'text-unsold' : 'text-white/70'}>Batting order. The top 11 play. Overseas in XI: {overseas}/4</p>
      <ol className="mt-3 space-y-2">
        {line.order.map((pid, i) => {
          const p = byId.get(pid);
          return (
            <li key={pid} className={`flex items-center gap-2 rounded-lg p-2 ${i < 11 ? 'bg-panel' : 'bg-white/5'}`} style={{ borderLeft: `6px solid ${i < 11 ? team.colour : 'transparent'}` }}>
              <span className="w-6 text-center font-bold">{i + 1}</span>
              <PlayerPhoto name={p.name} size="h-12 w-12 text-sm" />
              <span className="flex-1">{p.name}{p.isOverseas && ' ✈'}<span className="block text-xs text-white/60">{position(i)} · {p.role}</span></span>
              {[['captain', 'C', 'Captain'], ['vice', 'VC', 'Vice-captain']].map(([key, label, title]) => (
                <button key={key} title={title} aria-pressed={line[key] === pid} disabled={i > 10}
                  onClick={() => setLine({ ...line, [key]: pid })}
                  className={`h-9 w-9 rounded-full border text-sm font-bold disabled:opacity-20 ${line[key] === pid ? 'bg-paddle text-pitch' : ''}`}>{label}</button>
              ))}
              <select aria-label={`Position of ${p.name}`} value={i} onChange={(e) => move(i, Number(e.target.value))} className="rounded bg-pitch p-1">
                {line.order.map((_, n) => <option key={n} value={n}>{n + 1}</option>)}
              </select>
            </li>
          );
        })}
      </ol>
      <div className="sticky bottom-0 mt-3 flex flex-wrap items-center gap-3 bg-pitch py-3">
        <button onClick={save} className="rounded-md bg-paddle px-5 py-2 font-bold text-pitch">Save team</button>
        <button onClick={() => setLine(autoLineup(team.players))} className="rounded-md border px-4 py-2">Auto pick</button>
        <Link to={`/auctions/${id}/match`} className="text-paddle underline">Go to tournament</Link>
        <span role="status">{message}</span>
      </div>
    </main>
  );
}
