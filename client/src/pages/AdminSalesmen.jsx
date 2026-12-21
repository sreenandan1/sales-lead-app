import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

export default function AdminSalesmen() {
  const [list, setList] = useState([]);
  const [f, setF] = useState({ name: '', username: '', password: '' });
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  const load = useCallback(() => api('/admin/salesmen').then(setList).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const add = async (e) => {
    e.preventDefault(); setErr(''); setOk('');
    try { await api('/admin/salesmen', { method: 'POST', body: f }); setOk(`Salesman "${f.name}" added`); setF({ name: '', username: '', password: '' }); load(); }
    catch (e2) { setErr(e2.message); }
  };
  const patch = async (id, body) => {
    setErr(''); setOk('');
    try { await api(`/admin/salesmen/${id}`, { method: 'PATCH', body }); setOk('Saved'); load(); } catch (e) { setErr(e.message); }
  };
  const reset = (s) => { const p = window.prompt(`New password for ${s.name} (min 6 characters)`); if (p) patch(s.id, { password: p }); };

  return (
    <>
      <h2>Salesmen</h2>
      {err && <div className="error">{err}</div>}
      {ok && <div className="note" onClick={() => setOk('')}>{ok}</div>}
      <form className="card form inline" onSubmit={add} autoComplete="off">
        <label>Full name<input autoComplete="off" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></label>
        <label>Username<input name="new_salesman_username" autoComplete="off" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} required /></label>
        <label>Password<input name="new_salesman_password" autoComplete="new-password" type="text" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required minLength={6} /></label>
        <button className="btn primary">Add salesman</button>
      </form>
      <div className="card table-wrap table-cards" style={{ marginTop: 18 }}>
        <table>
          <thead><tr><th>Name</th><th>Username</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id}>
                <td data-label="Name" className="card-primary">{s.name}</td>
                <td data-label="Username">{s.username}</td>
                <td data-label="Status">{s.is_active ? 'Active' : <span className="muted">Disabled</span>}</td>
                <td className="actions">
                  <button className="btn sm" onClick={() => reset(s)}>Reset password</button>
                  <button className={`btn sm ${s.is_active ? 'warn' : 'ok'}`} onClick={() => patch(s.id, { is_active: !s.is_active })}>{s.is_active ? 'Disable' : 'Enable'}</button>
                </td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan="4" className="empty">No salesmen yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
