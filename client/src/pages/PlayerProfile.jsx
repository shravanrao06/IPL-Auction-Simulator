import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client.js';
import { PlayerPhoto, Record } from '../components/common/Player.jsx';
import { price } from '../utils/format.js';

const age = (dob) =>
  dob ? `${Math.floor((Date.now() - new Date(dob)) / 31557600000)} today` : null;

export default function PlayerProfile() {
  const { id } = useParams();
  const [p, setPlayer] = useState(null);
  const [error, setError] = useState('');
  const [guess, setGuess] = useState(null);

  useEffect(() => {
    api.get(`/predictions/${id}`).then(({ data }) => setGuess(data)).catch(() => setGuess(null));
  }, [id]);

  useEffect(() => {
    api.get(`/players/${id}`)
      .then(({ data }) => setPlayer(data))
      .catch(() => setError('Could not load this player.'));
  }, [id]);

  if (error) return <p className="p-8">{error}</p>;
  if (!p) return <p className="p-8">Loading</p>;

  const rows = [
    ['Role', p.role],
    ['Nationality', p.nationality],
    ['Age', age(p.dateOfBirth)],
    ['Batting style', p.battingStyle],
    ['Bowling style', p.bowlingStyle],
    ['Category', `${p.capStatus}${p.isOverseas ? ', overseas' : ''}`],
    ['Previous team', p.previousTeamCode],
    ['Base price', price(p.basePrice)],
    ['Real auction result', p.actualPrice ? `${price(p.actualPrice)} (${p.actualTeamCode})` : null],
  ];

  return (
    <main className="mx-auto max-w-md px-6 py-8">
      <Link to="/players" className="text-paddle underline">Back to players</Link>
      <div className="mt-4 flex items-center gap-4">
        <PlayerPhoto name={p.name} url={p.imageUrl} />
        <h1 className="text-3xl font-extrabold">{p.name}</h1>
      </div>
      {p.imageCredit && <p className="mt-2 text-sm text-white/60">Photo: {p.imageCredit} {p.imageLicense}</p>}
      <Record stats={p.statsSnapshot} team={p.previousTeamCode} />
      <dl className="mt-6 rounded-lg bg-panel px-4">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-white/10 py-3 last:border-0">
            <dt className="text-white/70">{label}</dt>
            <dd className="text-right">{value || 'Not added yet'}</dd>
          </div>
        ))}
      </dl>
      {guess && (
        <section className="mt-4 rounded-lg bg-panel p-4">
          <h2 className="font-bold">Rough estimate before the auction</h2>
          <p>Expected price {price(guess.expected)}, sale chance {guess.saleChance}%, {guess.demand} teams could bid</p>
          <p className="text-white/70">Based on base price, capped status, role and age. Performance statistics are not included yet.</p>
        </section>
      )}
      <p className="mt-4 text-white/70">{p.verified ? 'Checked against official data.' : 'This data is not yet verified.'}</p>
    </main>
  );
}
