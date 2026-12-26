import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client.js';
import { price } from '../utils/format.js';

const roles = ['Batsman', 'Bowler', 'All-rounder', 'Wicketkeeper'];
const select = 'rounded-md bg-panel px-3 py-2';

export default function Players() {
  const [seasons, setSeasons] = useState([]);
  const [seasonId, setSeasonId] = useState('');
  const [players, setPlayers] = useState(null);
  const [role, setRole] = useState('');
  const [origin, setOrigin] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const fail = () => setError('Could not load players. Refresh to try again.');

  useEffect(() => {
    api.get('/seasons').then(({ data }) => {
      setSeasons(data);
      if (data[0]) setSeasonId(data[0]._id);
      else setPlayers([]);
    }).catch(fail);
  }, []);

  useEffect(() => {
    if (seasonId) api.get(`/seasons/${seasonId}/players`).then(({ data }) => setPlayers(data)).catch(fail);
  }, [seasonId]);

  const shown = players?.filter(
    (p) =>
      (!role || p.role === role) &&
      (!origin || String(p.isOverseas) === origin) &&
      p.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <main className="mx-auto max-w-2xl px-6 py-8">
      <h1 className="text-3xl font-extrabold">Players</h1>
      <div className="mt-4 flex flex-wrap gap-3">
        <select aria-label="Season" className={select} value={seasonId} onChange={(e) => setSeasonId(e.target.value)}>
          {seasons.map((s) => <option key={s._id} value={s._id}>IPL {s.year}</option>)}
        </select>
        <select aria-label="Role" className={select} value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">All roles</option>
          {roles.map((r) => <option key={r}>{r}</option>)}
        </select>
        <select aria-label="Origin" className={select} value={origin} onChange={(e) => setOrigin(e.target.value)}>
          <option value="">Indian and overseas</option>
          <option value="false">Indian</option>
          <option value="true">Overseas</option>
        </select>
        <input aria-label="Search by name" placeholder="Search by name" className={select} value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {error && <p role="alert" className="mt-4 text-unsold">{error}</p>}
      {shown?.length === 0 && <p className="mt-4">No players match these filters.</p>}
      <ul className="mt-4 divide-y divide-white/10 rounded-lg bg-panel px-4">
        {shown?.map((p) => (
          <li key={p.id}>
            <Link to={`/players/${p.id}`} className="flex justify-between gap-4 py-3">
              <span>
                <span className="block font-bold">{p.name}</span>
                <span className="text-white/70">{p.role}, {p.nationality}</span>
              </span>
              <span className="text-right text-paddle">Base {price(p.basePrice)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
