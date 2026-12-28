import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

export default function AuthForm({ mode }) {
  const isRegister = mode === 'register';
  const { user, signIn } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [bid, setBid] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setBid((b) => (b + 1) % 12), 900);
    return () => clearInterval(t);
  }, []);

  if (user) return <Navigate to="/dashboard" replace />;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await signIn(mode, form);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not reach the server. Try again.');
      setBusy(false);
    }
  };

  const field = (name, label, type, autoComplete) => (
    <label className="mt-4 block">
      {label}
      <input
        type={type}
        required
        autoComplete={autoComplete}
        value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
        className="mt-1 w-full rounded-md bg-panel px-3 py-2 outline-none focus:ring-2 focus:ring-paddle"
      />
    </label>
  );

  return (
    <main className="grid min-h-screen lg:grid-cols-[3fr_2fr]">
      <section className="flex flex-col items-center justify-center gap-6 bg-[radial-gradient(ellipse_at_50%_0,#3b62c4,#14234d_50%,#070c1f)] px-6 py-10 text-center">
        <p className="font-display text-5xl font-extrabold leading-none sm:text-7xl">IPL Auction Simulator</p>
        <p className="max-w-md text-lg text-white/80">Pick a franchise, fight for players with your paddle, then take your squad to the final.</p>
        <div aria-hidden="true">
          <p className="font-display text-7xl font-extrabold tabular-nums text-paddle">₹{(2 + bid * 0.25).toFixed(2)} Cr</p>
          <div className="mt-8 flex justify-center gap-2">
            {[['CSK', '#f9cd05'], ['MI', '#004ba0'], ['RCB', '#c8102e'], ['KKR', '#3a225d'], ['RR', '#e11d74']].map(([code, colour], n) => (
              <div key={code} className={`flex flex-col items-center transition-transform duration-300 ${bid % 5 === n ? '-translate-y-5' : ''}`}>
                <span style={{ background: colour }} className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-white font-display text-xl font-extrabold [text-shadow:0_1px_3px_black]">{code}</span>
                <span className="h-10 w-3 rounded-b bg-amber-200" />
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="flex items-center bg-pitch px-6 py-12">
        <div className="mx-auto w-full max-w-sm">
      <h1 className="font-display text-4xl font-extrabold">{isRegister ? 'Create account' : 'Log in'}</h1>
      <form onSubmit={submit}>
        {isRegister && field('name', 'Name', 'text', 'name')}
        {field('email', 'Email', 'email', 'email')}
        {field('password', 'Password', 'password', isRegister ? 'new-password' : 'current-password')}
        {error && <p role="alert" className="mt-4 text-unsold">{error}</p>}
        <button disabled={busy} className="mt-6 w-full rounded-md bg-paddle py-2 font-bold text-pitch disabled:opacity-60">
          {busy ? 'Please wait' : isRegister ? 'Create account' : 'Log in'}
        </button>
      </form>
      <p className="mt-4 text-white/70">
        {isRegister ? 'Already registered? ' : 'New here? '}
        <Link className="text-paddle underline" to={isRegister ? '/login' : '/register'}>
          {isRegister ? 'Log in' : 'Create account'}
        </Link>
      </p>
        </div>
      </section>
    </main>
  );
}
