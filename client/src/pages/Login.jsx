import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import LiveClock from '../components/LiveClock.jsx';
import { EyeIcon, EyeOffIcon } from '../components/Icons.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ username: '', password: '' });
  const [ready, setReady] = useState({ username: false, password: false });
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;

  const unlock = (field) => () => setReady((r) => (r[field] ? r : { ...r, [field]: true }));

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
      <div className="login-shell">
        <div className="login-head">
          <img
            className="login-logo"
            src={`${import.meta.env.BASE_URL}ofero-logo-light.png`}
            alt="Ofero Digital Solutions"
          />
          <p className="login-tagline">Every lead, every visit, every follow-up — on one calendar.</p>
        </div>

        <form className="login-card" onSubmit={submit} autoComplete="off">
          <div className="login-card-top">
            <span className="login-kicker">LeadDesk CRM</span>
            <h1>Sign in</h1>
            <p className="login-sub">Enter your credentials to access your workspace.</p>
          </div>
          {err && <div className="error">{err}</div>}
          <label>
            Username
            <input
              name="leaddesk_login_user"
              autoComplete="off"
              readOnly={!ready.username}
              onFocus={unlock('username')}
              onPointerDown={unlock('username')}
              placeholder="Enter username"
              value={f.username}
              onChange={(e) => setF({ ...f, username: e.target.value })}
              required
            />
          </label>
          <label>
            Password
            <div className="pw-wrap">
              <input
                name="leaddesk_login_pass"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                readOnly={!ready.password}
                onFocus={unlock('password')}
                onPointerDown={unlock('password')}
                placeholder="Enter password"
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
          <button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>

        <div className="login-foot">
          <LiveClock />
        </div>
      </div>
    </div>
  );
}
