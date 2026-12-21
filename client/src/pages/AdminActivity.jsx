import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';
import { fmtDateTime } from '../lib.js';

export default function AdminActivity() {
  const [rows, setRows] = useState([]);
  const [men, setMen] = useState([]);
  const [salesman, setSalesman] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    api('/admin/salesmen').then(setMen).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const path = salesman ? `/admin/activity?user=${encodeURIComponent(salesman)}` : '/admin/activity';
    api(path)
      .then((d) => {
        if (!active) return;
        setRows(d);
        setErr('');
      })
      .catch((e) => {
        if (!active) return;
        setErr(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [salesman]);

  return (
    <>
      <div className="page-head">
        <h2>Salesman activity</h2>
        <div className="activity-filter">
          <select
            value={salesman}
            onChange={(e) => setSalesman(e.target.value)}
            aria-label="Filter by salesman"
          >
            <option value="">All salesmen</option>
            {men.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}{m.is_active ? '' : ' (Disabled)'}
              </option>
            ))}
          </select>
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      <div className="card">
        {loading ? (
          <div className="empty">Loading activity…</div>
        ) : rows.length ? (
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
          <div className="empty">{salesman ? 'No activity for this salesman yet.' : 'No activity yet.'}</div>
        )}
      </div>
    </>
  );
}
