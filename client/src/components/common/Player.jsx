import { useEffect, useState } from 'react';

const cache = new Map();

// Looks up a freely hosted photo on Wikipedia, checking it is a cricketer with the same surname
function findPhoto(name) {
  if (!cache.has(name)) {
    const url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=5' +
      `&gsrsearch=${encodeURIComponent(name + ' cricketer')}&prop=pageimages|description&piprop=thumbnail&pithumbsize=400&pilicense=free`;
    const surname = name.split(' ').pop().toLowerCase();
    cache.set(name, fetch(url).then((r) => r.json()).then((d) =>
      Object.values(d.query?.pages || {}).sort((a, b) => a.index - b.index).find((p) =>
        p.thumbnail && /cricket/i.test(p.description || '') &&
        p.title.toLowerCase().includes(surname) && p.title[0] === name[0]
      )?.thumbnail.source || null
    ).catch(() => { cache.delete(name); return null; }));
  }
  return cache.get(name);
}

export function PlayerPhoto({ name, url, size = 'h-28 w-28' }) {
  const [src, setSrc] = useState(url);
  useEffect(() => {
    let current = true;
    setSrc(url);
    if (!url) findPhoto(name).then((found) => current && setSrc(found));
    return () => { current = false; };
  }, [name, url]);
  const box = `${size} shrink-0 rounded-full border-4 border-paddle bg-pitch`;
  return src ? (
    <img src={src} alt={name} title="Photo: Wikipedia / Wikimedia Commons" className={`${box} object-cover object-top`} />
  ) : (
    <div aria-hidden="true" className={`${box} flex items-center justify-center text-3xl font-extrabold`}>
      {name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
    </div>
  );
}

export function Record({ stats: s, team }) {
  if (!s) return <p className="mt-3 rounded bg-white/5 p-3">No earlier IPL matches: a new face this season.</p>;
  const cells = [['Matches', s.matches], ['Runs', s.runs], ['Average', s.avg], ['Strike rate', s.sr], ['Wickets', s.wickets], ['Economy', s.econ || '-']];
  return (
    <div className="mt-3">
      <p className="text-sm text-white/70">IPL record before this auction</p>
      <dl className="mt-1 grid grid-cols-3 gap-1 text-center">
        {cells.map(([label, value]) => (
          <div key={label} className="rounded bg-white/5 py-2">
            <dd className="text-xl font-extrabold text-paddle">{value}</dd>
            <dt className="text-xs text-white/60">{label}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-1 text-sm">
        Last played {s.last.year}{team && ` for ${team}`}: {s.last.matches} matches, {s.last.runs} runs, {s.last.wickets} wickets
      </p>
    </div>
  );
}
