import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client.js';
import { price } from '../utils/format.js';

// Simulation rule, not an official IPL rule
const minimum = { Batsman: 4, Bowler: 5, 'All-rounder': 2, Wicketkeeper: 1 };
const roles = ['Batsman', 'Bowler', 'All-rounder', 'Wicketkeeper'];

export default function Squad() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/auctions/${id}/squads`)
      .then((res) => { setData(res.data); setCode(res.data.userTeamCode); })
      .catch(() => setError('Could not load the squads.'));
  }, [id]);

  if (!data) return <p className="p-8">{error || 'Loading'}</p>;
  const team = data.teams.find((t) => t.code === code);
  const overseas = team.players.filter((p) => p.isOverseas).length;
  const total = team.purse + team.spent;
  const short = roles.filter((r) => team.players.filter((p) => p.role === r).length < minimum[r]);

  return (
    <main className="mx-auto max-w-2xl px-6 py-6">
      <Link to={`/auctions/${id}`} className="text-paddle underline">Back to auction room</Link>
      <Link to={`/auctions/${id}/match`} className="ml-4 text-paddle underline">Play tournament</Link>
      <Link to={`/auctions/${id}/team`} className="ml-4 text-paddle underline">Manage team</Link>
      <h1 className="mt-3 text-3xl font-extrabold" style={{ borderBottom: `4px solid ${team.colour}` }}>{team.name}</h1>
      {team.logoUrl && <img src={team.logoUrl} alt="" className="mt-3 h-16 w-16 object-contain" />}
      <p className="mt-3">{team.players.length} players, {overseas} overseas</p>
      <p>Spent {price(team.spent) }, remaining {price(team.purse)}</p>
      <div className="mt-2 h-2 rounded bg-white/10">
        <div className="h-2 rounded bg-paddle" style={{ width: `${(team.purse / total) * 100}%` }} />
      </div>

      {short.length > 0 && (
        <p className="mt-3 text-paddle">
          Simulation squad guide not met: {short.map((r) => `${minimum[r]} ${r}`).join(', ')} needed at least.
        </p>
      )}
      {team.players.length < 18 && <p className="text-paddle">Below the 18-player minimum squad.</p>}

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {roles.map((role) => {
          const list = team.players.filter((p) => p.role === role);
          return (
            <section key={role} className="rounded-lg bg-panel p-4">
              <h2 className="font-bold">{role} ({list.length})</h2>
              {!list.length && <p className="text-white/60">None yet</p>}
              {list.map((p) => (
                <p key={p.name} className="mt-2 flex justify-between gap-2">
                  <span>{p.name}{p.isOverseas && ' (overseas)'}</span>
                  <span className="text-paddle">{p.price ? price(p.price) : ''}</span>
                </p>
              ))}
            </section>
          );
        })}
      </div>

      <h2 className="mt-8 text-xl font-bold">Compare teams</h2>
      <p className="text-white/70">Select a team to see its squad.</p>
      <div className="overflow-x-auto">
        <table className="mt-2 w-full text-left">
          <thead>
            <tr>{['Team', 'Players', ...roles.map((r) => r.slice(0, 4)), 'Spent'].map((h) => <th key={h} className="py-2 pr-3">{h}</th>)}</tr>
          </thead>
          <tbody>
            {[...data.teams].sort((a, b) => b.spent - a.spent).map((t) => (
              <tr key={t.code} className={t.code === code ? 'bg-panel' : ''}>
                <td className="py-2 pr-3">
                  <button className="font-bold underline" onClick={() => setCode(t.code)}>{t.code}</button>
                </td>
                <td>{t.players.length}</td>
                {roles.map((r) => <td key={r}>{t.players.filter((p) => p.role === r).length}</td>)}
                <td>{t.spent ? price(t.spent) : '₹0'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
