import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';
import { STATUS, STATUS_KEYS, fmtDateTime } from '../lib.js';

export default function Leads() {
  const [leads, setLeads] = useState([]);
  const [f, setF] = useState({ q: '', status: '', from: '', to: '' });
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const p = new URLSearchParams();
    if (f.q) p.set('q', f.q);
    if (f.status) p.set('status', f.status);
    if (f.from) p.set('from', new Date(f.from + 'T00:00:00+05:30').toISOString());
    if (f.to) p.set('to', new Date(f.to + 'T23:59:59+05:30').toISOString());
    try { setLeads(await api(`/leads?${p}`)); setErr(''); } catch (e) { setErr(e.message); }
  }, [f]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const del = async (l) => {
    if (!window.confirm(`Delete lead "${l.customer_name}"? This cannot be undone.`)) return;
    try { await api(`/leads/${l.id}`, { method: 'DELETE' }); load(); } catch (e) { setErr(e.message); }
  };

  return (
    <>
      <div className="page-head"><h2>My leads</h2><Link className="btn primary" to="/leads/new">Add lead</Link></div>
      {err && <div className="error">{err}</div>}
      <div className="filters">
        <input placeholder="Search name, phone, company…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
          <option value="">All statuses</option>
          {STATUS_KEYS.map((k) => <option key={k} value={k}>{STATUS[k].label}</option>)}
        </select>
        <input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} aria-label="From date" />
        <input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} aria-label="To date" />
      </div>
      <div className="card table-wrap table-cards">
        <table>
          <thead><tr><th>Customer</th><th>When</th><th>Phone</th><th>Requirement</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id}>
                <td data-label="Customer" className="card-primary"><Link className="lead-link" to={`/leads/${l.id}`}>{l.customer_name}</Link></td>
                <td data-label="When">{fmtDateTime(l.scheduled_at)}</td>
                <td data-label="Phone"><a className="tel-link" href={`tel:${l.phone}`}>{l.phone}</a></td>
                <td data-label="Requirement">{l.requirement}</td>
                <td data-label="Status"><StatusBadge status={l.status} /></td>
                <td className="actions"><Link className="btn sm" to={`/leads/${l.id}/edit`}>Edit</Link><button className="btn sm warn" onClick={() => del(l)}>Delete</button></td>
              </tr>
            ))}
            {!leads.length && <tr><td colSpan="6" className="empty">No leads found.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
