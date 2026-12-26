const fielders = [[105, 120], [300, 105], [345, 225], [285, 325], [110, 330], [55, 215], [200, 55], [140, 185], [265, 195]];
let audio;

// Bat crack and crowd noise made with WebAudio, so no sound files are needed
export function sound(event) {
  audio ||= new AudioContext();
  const noise = (length, freq, volume, fade) => {
    const buffer = audio.createBuffer(1, audio.sampleRate * length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (fade ? 1 - i / data.length : Math.sin((Math.PI * i) / data.length));
    const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
    source.buffer = buffer; filter.type = 'bandpass'; filter.frequency.value = freq; gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start();
  };
  if (event.runs && !event.wide) noise(0.06, 1800, 1, true);
  if (event.how || event.runs >= 4) noise(2, 800, event.runs === 6 || event.how ? 0.6 : 0.35, false);
}

export default function Ground({ event, colours, ms }) {
  const reach = !event ? 0 : event.wide ? 20 : event.how ? 34 : event.runs === 6 ? 196 : event.runs === 4 ? 168 : event.runs * 50 + 40;
  const x = event ? 200 + Math.cos(event.angle) * reach : 200, y = event ? 200 + Math.sin(event.angle) * reach : 200;
  const time = `${Math.min(ms * 0.6, 900)}ms`;
  const nearest = event && fielders.reduce((best, f, i) => (Math.hypot(f[0] - x, f[1] - y) < Math.hypot(fielders[best][0] - x, fielders[best][1] - y) ? i : best), 0);
  const swapped = event && event.runs % 2 === 1;
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label={event?.text || 'Cricket ground'} className="w-full">
      <style>{`@keyframes fly{from{transform:translate(200px,160px)}50%{scale:1.0}to{transform:translate(var(--x),var(--y))}}
        @keyframes loft{50%{r:12px}}@keyframes runup{from{transform:translate(0,70px)}}@keyframes crowd{50%{opacity:.35}}`}</style>
      <defs>
        <pattern id="fans" width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="2" fill="#ffc629" /><circle cx="7" cy="4" r="1.8" fill="#e8ecff" /><circle cx="3" cy="7" r="1.8" fill={colours[0]} />
        </pattern>
        <radialGradient id="grass"><stop offset="0" stopColor="#3aa655" /><stop offset="1" stopColor="#166534" /></radialGradient>
      </defs>
      <circle cx="200" cy="200" r="199" fill="#111a36" />
      <circle cx="200" cy="200" r="188" fill="url(#fans)" style={event && (event.how || event.runs >= 4) ? { animation: 'crowd .3s 6' } : undefined} />
      <circle cx="200" cy="200" r="174" fill="url(#grass)" stroke="white" strokeWidth="4" />
      {[140, 100, 60].map((r) => <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="#fff" strokeOpacity=".07" strokeWidth="20" />)}
      <circle cx="200" cy="200" r="100" fill="none" stroke="white" strokeOpacity=".6" strokeDasharray="4 6" />
      <rect x="186" y="145" width="28" height="110" fill="#d6b77c" />
      <path d="M186 160h28M186 240h28M195 150v-5M200 150v-5M205 150v-5M195 255v-5M200 255v-5M205 255v-5" stroke="white" strokeWidth="2" />
      {[[30, 30], [370, 30], [30, 370], [370, 370]].map(([cx, cy]) => <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="14" fill="#fff8d6" opacity=".85" />)}
      {fielders.map(([fx, fy], i) => {
        const chase = i === nearest && event && !event.wide && event.runs < 6;
        return <circle key={i} r="7" fill={colours[1]} stroke="white" strokeWidth="2"
          style={{ transform: `translate(${chase ? fx + (x - fx) * 0.8 : fx}px,${chase ? fy + (y - fy) * 0.8 : fy}px)`, transition: `transform ${time}` }} />;
      })}
      <g key={`b${event?.key}`} style={{ animation: `runup ${time} ease-in` }}><circle cx="208" cy="262" r="7" fill={colours[1]} stroke="black" /></g>
      {[[194, 158], [208, 242]].map(([px, py], i) => (
        <circle key={i} r="8" fill={colours[0]} stroke="white" strokeWidth="2"
          style={{ transform: `translate(${px}px,${swapped ? 400 - py : py}px)`, transition: `transform ${time}` }} />
      ))}
      {event && (
        <circle key={event.key} r="5" fill="#fff" stroke="#c00" strokeWidth="2"
          style={{ '--x': `${x}px`, '--y': `${y}px`, transform: `translate(${x}px,${y}px)`, animation: `fly ${time} ease-out${event.runs === 6 ? `, loft ${time}` : ''}` }} />
      )}
    </svg>
  );
}
