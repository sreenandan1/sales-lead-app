import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import LiveClock from '../components/LiveClock.jsx';
import { EyeIcon, EyeOffIcon } from '../components/Icons.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ username: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      const u = await login(f.username, f.password);
      nav(u.role === 'admin' ? '/admin' : '/dashboard');
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

  return (
    <div className="login">
      <div className="login-art">
        <img className="login-logo" src={`${import.meta.env.BASE_URL}ofero-logo.jpeg`} alt="Ofero Digital Solutions" />
        <p>Every lead, every visit, every follow-up — on one calendar.</p>
        <LiveClock />
      </div>
      <form className="login-card" onSubmit={submit}>
        <h1>Welcome back</h1>
        <p className="login-sub">Sign in to manage your leads and daily schedule.</p>
        {err && <div className="error">{err}</div>}
        <label>
          Username
          <input autoFocus autoComplete="username" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} required />
        </label>
        <label>
          Password
          <div className="pw-wrap">
            <input
              type={showPw ? 'text' : 'password'}
              autoComplete="current-password"
              value={f.password}
              onChange={(e) => setF({ ...f, password: e.target.value })}
              required
            />
            <button
              type="button"
              className="pw-toggle"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
            >
              {showPw ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
        </label>
        <button className="btn primary" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
    </div>
  );
}
