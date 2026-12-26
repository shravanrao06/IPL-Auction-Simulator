import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

export default function AuthForm({ mode }) {
  const isRegister = mode === 'register';
  const { user, signIn } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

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
    <main className="mx-auto max-w-sm px-6 py-16">
      <h1 className="text-3xl font-extrabold">{isRegister ? 'Create account' : 'Log in'}</h1>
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
    </main>
  );
}
