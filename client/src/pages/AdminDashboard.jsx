import { useEffect, useState } from 'react';
import { api } from '../api.js';
import CalendarView from '../components/CalendarView.jsx';
import { STATUS, STATUS_KEYS, TZ } from '../lib.js';

export default function AdminDashboard() {
  const [s, setS] = useState(null);
  const [err, setErr] = useState('');
  const [salesman, setSalesman] = useState('');
  const [status, setStatus] = useState('');
  useEffect(() => { api(`/admin/stats?tz=${encodeURIComponent(TZ)}`).then(setS).catch((e) => setErr(e.message)); }, []);

  return (
    <>
      {err && <div className="error">{err}</div>}
      {s && (
        <>
          <div className="stats">
            <div className="stat"><b>{s.totalSalesmen}</b><span>Salesmen</span></div>
            <div className="stat"><b>{s.totalLeads}</b><span>Total leads</span></div>
            <div className="stat"><b>{s.today}</b><span>Scheduled today</span></div>
            {STATUS_KEYS.map((k) => <div key={k} className="stat" style={{ '--c': STATUS[k].color }}><b>{s.byStatus[k]}</b><span>{STATUS[k].label}</span></div>)}
          </div>
          <div className="card table-wrap table-cards" style={{ margin: '20px 0 24px' }}>
            <table>
              <thead><tr><th>Salesman</th><th>Total</th>{STATUS_KEYS.map((k) => <th key={k}>{STATUS[k].label}</th>)}</tr></thead>
              <tbody>
                {s.perSalesman.map((p) => (
                  <tr key={p.id}>
                    <td data-label="Salesman" className="card-primary">{p.name}{!p.is_active && <span className="muted"> (disabled)</span>}</td>
                    <td data-label="Total"><b>{p.total}</b></td>
                    {STATUS_KEYS.map((k) => <td key={k} data-label={STATUS[k].label}>{p[k]}</td>)}
                  </tr>
                ))}
                {!s.perSalesman.length && <tr><td colSpan={STATUS_KEYS.length + 2} className="empty">No salesmen yet. Add one from the Salesmen page.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="page-head" style={{ marginBottom: 14 }}><h2>All salesmen calendar</h2>
            <div className="row gap wrap" style={{ flex: '1 1 auto', justifyContent: 'flex-end' }}>
              <select style={{ width: 'auto', minWidth: 160, flex: '1 1 160px', maxWidth: 240 }} value={salesman} onChange={(e) => setSalesman(e.target.value)}>
                <option value="">All salesmen</option>
                {s.perSalesman.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select style={{ width: 'auto', minWidth: 150, flex: '1 1 150px', maxWidth: 220 }} value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All statuses</option>
                {STATUS_KEYS.map((k) => <option key={k} value={k}>{STATUS[k].label}</option>)}
              </select>
            </div>
          </div>
        </>
      )}
      <CalendarView base="/admin/leads" admin salesman={salesman} status={status} />
    </>
  );
}
