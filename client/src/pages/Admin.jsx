import { useEffect, useState } from 'react';
import api from '../api/client.js';

const resources = ['seasons', 'franchises', 'seasonteams', 'players', 'playerseasons', 'auctions'];
const field = 'w-full rounded-md bg-panel px-3 py-2';
const button = 'rounded-md bg-paddle px-4 py-2 font-bold text-pitch';

export default function Admin() {
  const [resource, setResource] = useState('players');
  const [rows, setRows] = useState([]);
  const [id, setId] = useState('');
  const [text, setText] = useState('{}');
  const [seasons, setSeasons] = useState([]);
  const [seasonId, setSeasonId] = useState('');
  const [csv, setCsv] = useState('');
  const [message, setMessage] = useState('');
  const fail = (err) => setMessage(err.response?.data?.message || err.message);

  const load = () => api.get(`/admin/${resource}`).then(({ data }) => setRows(data)).catch(fail);
  const clear = () => { setId(''); setText('{}'); };

  useEffect(() => { setRows([]); clear(); load(); }, [resource]);
  useEffect(() => {
    api.get('/seasons').then(({ data }) => { setSeasons(data); setSeasonId(data[0]?._id || ''); }).catch(fail);
  }, []);

  const run = async (request) => {
    try {
      const { data } = await request();
      setMessage(data.message || 'Saved');
      clear();
      load();
    } catch (err) {
      fail(err);
    }
  };

  const save = () => run(async () => {
    const body = JSON.parse(text);
    return id ? api.put(`/admin/${resource}/${id}`, body) : api.post(`/admin/${resource}`, body);
  });
  const remove = () => {
    if (window.confirm('Delete this record?')) run(() => api.delete(`/admin/${resource}/${id}`));
  };

  return (
    <main className="mx-auto max-w-2xl px-6 py-6">
      <h1 className="text-3xl font-extrabold">Admin</h1>
      {message && <p role="status" className="mt-3 text-paddle">{message}</p>}

      <h2 className="mt-6 text-xl font-bold">Records</h2>
      <select aria-label="Record type" className={`${field} mt-2`} value={resource} onChange={(e) => setResource(e.target.value)}>
        {resources.map((r) => <option key={r}>{r}</option>)}
      </select>
      <select
        aria-label="Record"
        className={`${field} mt-2`}
        value={id}
        onChange={(e) => {
          const row = rows.find((r) => r._id === e.target.value);
          setId(e.target.value);
          setText(row ? JSON.stringify(row, null, 2) : '{}');
        }}
      >
        <option value="">New record</option>
        {rows.map((r) => (
          <option key={r._id} value={r._id}>{r.name || r.displayName || r.year || r._id} {r.role || r.userTeamCode || ''}</option>
        ))}
      </select>
      <textarea aria-label="Record as JSON" rows={14} className={`${field} mt-2 font-mono text-sm`} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="mt-2 flex gap-3">
        {resource !== 'auctions' && <button className={button} onClick={save}>{id ? 'Save changes' : 'Add record'}</button>}
        {id && <button className="rounded-md border border-unsold px-4 py-2 text-unsold" onClick={remove}>Delete</button>}
      </div>

      <h2 className="mt-8 text-xl font-bold">Add many players</h2>
      <p className="text-white/70">One per line: name,nationality,role,capped or uncapped,base price in lakh.</p>
      <select aria-label="Season" className={`${field} mt-2`} value={seasonId} onChange={(e) => setSeasonId(e.target.value)}>
        {seasons.map((s) => <option key={s._id} value={s._id}>IPL {s.year}</option>)}
      </select>
      <textarea aria-label="Player list" rows={8} className={`${field} mt-2 font-mono text-sm`} value={csv} onChange={(e) => setCsv(e.target.value)} />
      <button className={`${button} mt-2`} onClick={() => run(() => api.post('/admin/import-players', { seasonId, csv }))}>
        Add players
      </button>
    </main>
  );
}
