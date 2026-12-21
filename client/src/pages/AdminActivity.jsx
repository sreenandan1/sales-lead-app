import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';
import { fmtDateTime } from '../lib.js';

export default function AdminActivity() {
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => { api('/admin/activity').then(setRows).catch((e) => setErr(e.message)); }, []);
  return (
    <>
      <h2>Salesman activity</h2>
      {err && <div className="error">{err}</div>}
      <div className="card">
        {rows.length ? (
          <ol className="history wide">
            {rows.map((r) => (
              <li key={r.id}>
                <div><b>{r.user?.name || 'Unknown'}</b> {r.old_status ? 'changed' : 'added'}{' '}
                  <Link className="lead-link" to={`/admin/leads/${r.lead?.id}`}>
                    {r.lead?.customer_name}{r.lead?.company_name ? ` (${r.lead.company_name})` : ''}
                  </Link>{' '}
                  {r.old_status && <><StatusBadge status={r.old_status} /> → </>}<StatusBadge status={r.new_status} /></div>
                {r.note && <div className="muted">{r.note}</div>}
                {r.next_followup_at && <div className="small fu-next">Next schedule: <b>{fmtDateTime(r.next_followup_at)}</b></div>}
                <div className="muted small">{fmtDateTime(r.changed_at)}</div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="empty">No activity yet.</div>
        )}
      </div>
    </>
  );
}
