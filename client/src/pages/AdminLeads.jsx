import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, downloadFile } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';
import { DownloadIcon } from '../components/Icons.jsx';
import { STATUS, STATUS_KEYS, TZ, fmtDateTime, localDateTimeIso } from '../lib.js';

export default function AdminLeads() {
  const [leads, setLeads] = useState([]);
  const [men, setMen] = useState([]);
  const [f, setF] = useState({ q: '', status: '', salesman: '', from: '', to: '' });
  const [exporting, setExporting] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => { api('/admin/salesmen').then(setMen).catch(() => {}); }, []);

  const params = useCallback(() => {
    const p = new URLSearchParams();
    if (f.q) p.set('q', f.q);
    if (f.status) p.set('status', f.status);
    if (f.salesman) p.set('salesman', f.salesman);
    if (f.from) p.set('from', localDateTimeIso(f.from, 0, 0, 0, 0));
    if (f.to) p.set('to', localDateTimeIso(f.to, 23, 59, 59, 999));
    return p;
  }, [f]);

  useEffect(() => {
    const t = setTimeout(() => api(`/admin/leads?${params()}`).then((d) => { setLeads(d); setErr(''); }).catch((e) => setErr(e.message)), 250);
    return () => clearTimeout(t);
  }, [params]);

  const exportExcel = async () => {
    setErr('');
    setExporting(true);
    try {
      const p = params();
      if (TZ) p.set('tz', TZ);
      await downloadFile(`/admin/leads/export?${p}`, 'all_leads.xlsx');
    } catch (e) { setErr(e.message); } finally { setExporting(false); }
  };

  return (
    <>
      <div className="page-head">
        <h2>All leads</h2>
        <button type="button" className="btn" disabled={exporting || !leads.length} onClick={exportExcel}>
          <DownloadIcon />
          <span>{exporting ? 'Exporting…' : 'Export Excel'}</span>
        </button>
      </div>
      {err && <div className="error">{err}</div>}
      <div className="filters">
        <input placeholder="Search company, name, designation, phone…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <select value={f.salesman} onChange={(e) => setF({ ...f, salesman: e.target.value })}>
          <option value="">All salesmen</option>{men.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
          <option value="">All statuses</option>{STATUS_KEYS.map((k) => <option key={k} value={k}>{STATUS[k].label}</option>)}
        </select>
        <input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} aria-label="From date" />
        <input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} aria-label="To date" />
      </div>
      <div className="card table-wrap table-cards">
        <table>
          <thead><tr><th>Name</th><th>Company & Designation</th><th>When</th><th>Phone</th><th>Salesman</th><th>Requirement</th><th>Status</th></tr></thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id}>
                <td data-label="Name" className="card-primary"><Link className="lead-link" to={`/admin/leads/${l.id}`}>{l.customer_name}</Link></td>
                <td data-label="Company">{l.company_name || l.email_or_company}{l.designation ? <div className="muted small">{l.designation}</div> : null}</td>
                <td data-label="When">{fmtDateTime(l.scheduled_at)}</td>
                <td data-label="Phone"><a className="tel-link" href={`tel:${l.phone}`}>{l.phone}</a></td>
                <td data-label="Salesman">{l.salesman?.name}</td>
                <td data-label="Requirement">{l.requirement}</td>
                <td data-label="Status"><StatusBadge status={l.status} /></td>
              </tr>
            ))}
            {!leads.length && <tr><td colSpan="7" className="empty">No leads match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
