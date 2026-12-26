import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client.js';

export default function NewAuction() {
  const navigate = useNavigate();
  const [seasons, setSeasons] = useState(null);
  const [seasonId, setSeasonId] = useState('');
  const [teams, setTeams] = useState([]);
  const [teamCode, setTeamCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fail = (err) => setError(err.response?.data?.message || 'Could not reach the server. Try again.');

  useEffect(() => {
    api.get('/seasons').then(({ data }) => {
      setSeasons(data);
      if (data[0]) setSeasonId(data[0]._id);
    }).catch(fail);
  }, []);

  useEffect(() => {
    setTeams([]);
    setTeamCode('');
    if (seasonId) api.get(`/seasons/${seasonId}/teams`).then(({ data }) => setTeams(data)).catch(fail);
  }, [seasonId]);

  const start = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/auctions', { seasonId, teamCode, mode: 'fantasy' });
      navigate(`/auctions/${data._id}`);
    } catch (err) {
      fail(err);
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <Link to="/dashboard" className="text-paddle underline">Back to dashboard</Link>
      <h1 className="mt-4 text-3xl font-extrabold">New auction</h1>

      <label className="mt-6 block">
        Season
        <select value={seasonId} onChange={(e) => setSeasonId(e.target.value)} className="mt-1 w-full rounded-md bg-panel px-3 py-2">
          {seasons?.map((s) => <option key={s._id} value={s._id}>IPL {s.year} ({s.auctionType} auction)</option>)}
        </select>
      </label>
      {seasons?.length === 0 && <p className="mt-2">No seasons found. Run the import script first.</p>}

      <p className="mt-4 text-white/70">
        Mode: Fantasy. Every team starts with an empty squad and a full purse. Historical mode will open once retained players are added.
      </p>

      <h2 className="mt-6 text-xl font-bold">Choose your team</h2>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {teams.map((t) => (
          <button
            key={t.code}
            onClick={() => setTeamCode(t.code)}
            aria-pressed={teamCode === t.code}
            style={{ borderColor: t.colour }}
            className={`rounded-md border-l-8 bg-panel px-4 py-3 text-left ${teamCode === t.code ? 'ring-2 ring-paddle' : ''}`}
          >
            {t.logoUrl && <img src={t.logoUrl} alt="" className="mr-2 inline h-8 w-8 object-contain" />}
            <span className="font-bold">{t.code}</span> {t.name}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mt-4 text-unsold">{error}</p>}
      <button onClick={start} disabled={!teamCode || busy} className="mt-6 rounded-md bg-paddle px-5 py-2 font-bold text-pitch disabled:opacity-50">
        Create auction
      </button>
    </main>
  );
}
