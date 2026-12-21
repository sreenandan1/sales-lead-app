import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { EyeIcon, EyeOffIcon } from '../components/Icons.jsx';
import { fmtDateTime } from '../lib.js';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'SA';
}

function PasswordField({ label, value, onChange, autoComplete, placeholder, required = false, minLength }) {
  const [show, setShow] = useState(false);
  return (
    <label>
      {label}
      <div className="pw-wrap">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
        />
        <button
          type="button"
          className="pw-toggle"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
        >
          {show ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
    </label>
  );
}

export default function AdminProfile() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setUsername(user.username || '');
  }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setOk('');

    const cleanName = name.trim();
    const cleanUsername = username.trim().toLowerCase();

    if (!cleanName) return setErr('Name is required');
    if (cleanUsername.length < 3 || !/^[a-z0-9._-]+$/.test(cleanUsername)) {
      return setErr('Username must be at least 3 characters (letters, numbers, . _ - only)');
    }
    if (!currentPassword) return setErr('Current password is required');
    if (newPassword && newPassword.length < 6) {
      return setErr('New password needs at least 6 characters');
    }
    if (newPassword !== confirmPassword) {
      return setErr('New password and confirmation do not match');
    }
    if (cleanName === user?.name && cleanUsername === user?.username && !newPassword) {
      return setErr('Change your name, username, or password before saving');
    }

    const body = {
      currentPassword,
      name: cleanName,
      username: cleanUsername,
      ...(newPassword ? { newPassword } : {}),
    };

    setSaving(true);
    try {
      const res = await api('/admin/profile', { method: 'PATCH', body });
      updateUser(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setOk('Admin profile updated successfully.');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Super Admin Profile</h2>
          <p className="muted small" style={{ margin: '4px 0 0' }}>
            View account details and reset your Super Admin username or password.
          </p>
        </div>
      </div>

      {err && <div className="error">{err}</div>}
      {ok && <div className="note" onClick={() => setOk('')}>{ok}</div>}

      <div className="detail">
        <section className="card">
          <div className="profile-hero">
            <span className="avatar profile-avatar" aria-hidden="true">{getInitials(user?.name)}</span>
            <div>
              <h3 style={{ margin: '0 0 2px' }}>{user?.name}</h3>
              <p className="muted small" style={{ margin: 0 }}>@{user?.username}</p>
            </div>
          </div>

          <dl>
            <div>
              <dt>Full name</dt>
              <dd>{user?.name || '—'}</dd>
            </div>
            <div>
              <dt>Username</dt>
              <dd>{user?.username || '—'}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>Super Admin</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{user?.is_active === false ? 'Disabled' : 'Active'}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{user?.created_at ? fmtDateTime(user.created_at) : '—'}</dd>
            </div>
          </dl>
        </section>

        <section className="card">
          <h3 style={{ marginTop: 0 }}>Reset Admin Credentials</h3>
          <p className="muted small" style={{ marginTop: 0, marginBottom: 16 }}>
            Enter your current password to save a new display name, username, or password.
          </p>

          <form onSubmit={submit}>
            <label>
              Full name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>

            <label>
              Username
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
              />
            </label>

            <PasswordField
              label="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="Enter current password"
              required
            />

            <PasswordField
              label="New password (optional)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="Leave blank to keep current password"
              minLength={6}
            />

            <PasswordField
              label="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="Re-enter new password"
            />

            <button className="btn primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
