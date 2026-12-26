import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [auctions, setAuctions] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/auctions')
      .then(({ data }) => setAuctions(data))
      .catch(() => setError('Could not load your auctions. Refresh to try again.'));
  }, []);

  const navigate = useNavigate();
  const restart = async (id) => {
    try {
      const { data } = await api.post(`/auctions/${id}/restart`);
      navigate(`/auctions/${data._id}`);
    } catch {
      setError('Could not restart this auction. Try again.');
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold">Welcome, {user.name}</h1>
        <button onClick={logout} className="rounded-md border border-white/30 px-4 py-2">Log out</button>
      </header>
      <Link to="/auctions/new" className="mt-8 inline-block rounded-md bg-paddle px-5 py-2 font-bold text-pitch">
        New auction
      </Link>
      <h2 className="mt-8 text-xl font-bold">Your auctions</h2>
      {error && <p role="alert" className="mt-2 text-unsold">{error}</p>}
      {auctions?.length === 0 && <p className="mt-2 text-white/70">No saved auctions yet.</p>}
      <ul className="mt-3 space-y-3">
        {auctions?.map((a) => {
          const team = a.teams.find((t) => t.code === a.userTeamCode);
          return (
            <li key={a._id} style={{ borderColor: team.colour }} className="rounded-md border-l-8 bg-panel px-4 py-3">
              <Link to={`/auctions/${a._id}`} className="font-bold underline">IPL {a.year}: {team.name}</Link>
              <p className="text-white/70">
                {team.squadCount} players, spent ₹{((a.rulesSnapshot.purse.value - team.purse) / 100).toFixed(2)} crore, {a.status}, created {new Date(a.createdAt).toLocaleDateString()}
              </p>
              <div className="mt-1 flex gap-4 text-paddle underline">
                <Link to={`/auctions/${a._id}/squad`}>Squad</Link>
                <button className="underline" onClick={() => restart(a._id)}>Restart</button>
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
