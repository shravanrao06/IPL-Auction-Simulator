import { useEffect, useState } from 'react';
import { getHealth } from '../api/client.js';

function Status({ label, ok }) {
  const text = ok === null ? 'Checking' : ok ? 'Connected' : 'Not connected';
  const color = ok === null ? 'text-paddle' : ok ? 'text-sold' : 'text-unsold';
  return (
    <li className="flex justify-between border-b border-white/10 py-3">
      <span>{label}</span>
      <span className={`font-semibold ${color}`}>{text}</span>
    </li>
  );
}

export default function Home() {
  const [health, setHealth] = useState({ server: null, database: null });

  const check = () => {
    setHealth({ server: null, database: null });
    getHealth()
      .then(setHealth)
      .catch(() => setHealth({ server: false, database: false }));
  };

  useEffect(check, []);

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-3xl font-extrabold">IPL Auction Simulator</h1>
      <p className="mt-2 text-white/70">Setup check before the auction room is built.</p>
      <ul className="mt-8 rounded-lg bg-panel px-4">
        <Status label="Server" ok={health.server} />
        <Status label="Database" ok={health.database} />
      </ul>
      <button onClick={check} className="mt-6 rounded-md bg-paddle px-5 py-2 font-bold text-pitch">
        Check again
      </button>
    </main>
  );
}
