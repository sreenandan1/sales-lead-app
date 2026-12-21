import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';
import { STATUS, TERMINAL_STATUSES, UPDATE_STATUS_KEYS, fmtDateTime, fmtDayName } from '../lib.js';

export default function LeadDetail({ admin = false }) {
  const { id } = useParams();
  const nav = useNavigate();
  const [lead, setLead] = useState(null);
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState('');
  const [note, setNote] = useState('');
  const [nextFollowup, setNextFollowup] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      if (admin) {
        const d = await api(`/admin/leads/${id}`);
        setLead(d.lead);
        setHistory(d.history);
      } else {
        const [l, h] = await Promise.all([api(`/leads/${id}`), api(`/leads/${id}/history`)]);
        setLead(l);
        setHistory(h);
      }
    } catch (e) { setErr(e.message); }
  }, [id, admin]);
  useEffect(() => { load(); }, [load]);

  const isTerminal = TERMINAL_STATUSES.includes(status);
  const nextDay = fmtDayName(nextFollowup);

  const update = async (e) => {
    e.preventDefault();
    if (!status || !note.trim()) return;
    setErr('');
    setSaving(true);
    try {
      const r = await api(`/leads/${id}/status`, {
        method: 'PATCH',
        body: {
          status,
          note: note.trim(),
          next_followup_at: !isTerminal && nextFollowup ? new Date(nextFollowup).toISOString() : null,
        },
      });
      if (r.conflict) window.alert('Updated. Note: another lead is already scheduled at that exact time.');
      setNote('');
      setStatus('');
      setNextFollowup('');
      load();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSaving(false);
    }
  };

  const del = async () => {
    if (!window.confirm('Delete this lead? This cannot be undone.')) return;
    try { await api(`/leads/${id}`, { method: 'DELETE' }); nav('/leads'); } catch (e) { setErr(e.message); }
  };

  if (!lead) return err ? <div className="error">{err}</div> : <div>Loading…</div>;
  const company = lead.company_name || lead.email_or_company;
  const rows = [
    ['Company name', company || '—'],
    ['Name', lead.customer_name],
    ['Designation', lead.designation || '—'],
    ['Phone', <a className="tel-link" href={`tel:${lead.phone}`}>{lead.phone}</a>],
    ['Address', lead.address],
    ['Requirement', lead.requirement],
    ['Created', `${fmtDateTime(lead.created_at)} (${fmtDayName(lead.created_at)})`],
    ['Scheduled', `${fmtDateTime(lead.scheduled_at)} (${fmtDayName(lead.scheduled_at)})`],
    ['Remarks', lead.remarks || '—'],
  ];
  if (admin) rows.push(['Salesman', lead.salesman?.name]);

  return (
    <div className="detail">
      <section className="card">
        <div className="row between wrap" style={{ marginBottom: 10 }}>
          <div>
            <h2 style={{ margin: 0 }}>{lead.customer_name}</h2>
            {company && <div className="muted small">{company}{lead.designation ? ` · ${lead.designation}` : ''}</div>}
          </div>
          <StatusBadge status={lead.status} />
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
            <h3>Update status & follow-up</h3>
            <div className="seg">
              {UPDATE_STATUS_KEYS.map((k) => (
                <button type="button" key={k} className={status === k ? 'on' : ''} style={{ '--c': STATUS[k].color }} onClick={() => setStatus(k)}>{STATUS[k].label}</button>
              ))}
            </div>
            <label style={{ marginBottom: 4 }}>
              Remarks (required)
              <textarea rows="2" required placeholder="What did the customer say?" value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            {status && !isTerminal && (
              <label style={{ marginBottom: 4 }}>
                <span>
                  Next follow-up date & time (optional) {nextDay && <span className="day-pill">{nextDay}</span>}
                </span>
                <input type="datetime-local" value={nextFollowup} onChange={(e) => setNextFollowup(e.target.value)} />
              </label>
            )}
            <button className="btn primary" disabled={saving || !status || !note.trim()}>
              {saving ? 'Saving…' : 'Save status'}
            </button>
          </form>
        )}
        <h3>Follow-up & status history</h3>
        <ol className="history">
          {history.map((h) => (
            <li key={h.id}>
              <div>{h.old_status ? <><StatusBadge status={h.old_status} /> → </> : null}<StatusBadge status={h.new_status} /></div>
              {h.note && <div className="fu-note">{h.note}</div>}
              {h.next_followup_at && (
                <div className="small fu-next">
                  Next schedule: <b>{fmtDateTime(h.next_followup_at)}</b> ({fmtDayName(h.next_followup_at)})
                </div>
              )}
              <div className="muted small">{h.user?.name || 'Unknown'} · {fmtDateTime(h.changed_at)}</div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
