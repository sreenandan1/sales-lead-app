import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';
import { STATUS, STATUS_KEYS, fmtDateTime } from '../lib.js';

export default function LeadDetail({ admin = false }) {
  const { id } = useParams();
  const nav = useNavigate();
  const [lead, setLead] = useState(null);
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      if (admin) {
        const d = await api(`/admin/leads/${id}`);
        setLead(d.lead); setHistory(d.history);
      } else {
        const [l, h] = await Promise.all([api(`/leads/${id}`), api(`/leads/${id}/history`)]);
        setLead(l); setHistory(h);
      }
    } catch (e) { setErr(e.message); }
  }, [id, admin]);
  useEffect(() => { load(); }, [load]);

  const update = async (e) => {
    e.preventDefault(); setErr('');
    try { await api(`/leads/${id}/status`, { method: 'PATCH', body: { status, note } }); setNote(''); setStatus(''); load(); }
    catch (e2) { setErr(e2.message); }
  };
  const del = async () => {
    if (!window.confirm('Delete this lead? This cannot be undone.')) return;
    try { await api(`/leads/${id}`, { method: 'DELETE' }); nav('/leads'); } catch (e) { setErr(e.message); }
  };

  if (!lead) return err ? <div className="error">{err}</div> : <div>Loading…</div>;
  const rows = [
    ['Phone', <a className="tel-link" href={`tel:${lead.phone}`}>{lead.phone}</a>],
    ['Email / company', lead.email_or_company],
    ['Address', lead.address],
    ['Requirement', lead.requirement],
    ['Scheduled', fmtDateTime(lead.scheduled_at)],
    ['Remarks', lead.remarks || '—'],
  ];
  if (admin) rows.push(['Salesman', lead.salesman?.name]);

  return (
    <div className="detail">
      <section className="card">
        <div className="row between wrap" style={{ marginBottom: 10 }}>
          <h2 style={{ margin: 0 }}>{lead.customer_name}</h2><StatusBadge status={lead.status} />
        </div>
        {err && <div className="error">{err}</div>}
        <dl>{rows.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}</dl>
        {!admin && (
          <div className="row gap wrap">
            <Link className="btn" to={`/leads/${id}/edit`}>Edit</Link>
            <button className="btn warn" onClick={del}>Delete</button>
          </div>
        )}
        {admin && <Link className="btn" to="/admin/leads">Back to all leads</Link>}
      </section>

      <section className="card">
        {!admin && (
          <form onSubmit={update} className="status-form">
            <h3>Update status</h3>
            <div className="seg">
              {STATUS_KEYS.filter((k) => k !== lead.status).map((k) => (
                <button type="button" key={k} className={status === k ? 'on' : ''} style={{ '--c': STATUS[k].color }} onClick={() => setStatus(k)}>{STATUS[k].label}</button>
              ))}
            </div>
            <textarea rows="2" placeholder="Note (optional) — what did the customer say?" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn primary" disabled={!status}>Save status</button>
          </form>
        )}
        <h3>Status history</h3>
        <ol className="history">
          {history.map((h) => (
            <li key={h.id}>
              <div>{h.old_status ? <><StatusBadge status={h.old_status} /> → </> : null}<StatusBadge status={h.new_status} /></div>
              {h.note && <div className="muted">{h.note}</div>}
              <div className="muted small">{h.user?.name || 'Unknown'} · {fmtDateTime(h.changed_at)}</div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
