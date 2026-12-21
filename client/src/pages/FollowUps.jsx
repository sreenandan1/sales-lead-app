import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, downloadFile } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';
import FollowUpHistoryModal from '../components/FollowUpHistoryModal.jsx';
import { DownloadIcon, PhoneIcon, UsersIcon } from '../components/Icons.jsx';
import { STATUS, STATUS_KEYS, TERMINAL_STATUSES, TZ, dayKey, fmtDateTime, fmtDayName, todayKey } from '../lib.js';

export default function FollowUps({ admin = false }) {
  const [leads, setLeads] = useState([]);
  const [men, setMen] = useState([]);
  const [f, setF] = useState({ q: '', status: '', salesman: '' });
  const [bucket, setBucket] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (admin) api('/admin/salesmen').then(setMen).catch(() => {});
  }, [admin]);

  const load = useCallback(async () => {
    const p = new URLSearchParams();
    if (f.q) p.set('q', f.q);
    if (f.status) p.set('status', f.status);
    if (admin && f.salesman) p.set('salesman', f.salesman);
    const endpoint = admin ? '/admin/followups' : '/leads/followups';
    try {
      setLeads(await api(`${endpoint}?${p}`));
      setErr('');
    } catch (e) {
      setErr(e.message);
    }
  }, [admin, f]);

  useEffect(() => {
    const t = setTimeout(load, 220);
    return () => clearTimeout(t);
  }, [load]);

  const today = todayKey();
  const now = Date.now();

  const counts = useMemo(() => {
    const c = { all: leads.length, today: 0, overdue: 0, upcoming: 0, done: 0 };
    for (const l of leads) {
      const terminal = TERMINAL_STATUSES.includes(l.status);
      if (terminal) {
        c.done += 1;
        continue;
      }
      const ts = new Date(l.scheduled_at).getTime();
      if (dayKey(l.scheduled_at) === today) c.today += 1;
      if (ts < now) c.overdue += 1;
      else if (dayKey(l.scheduled_at) > today) c.upcoming += 1;
    }
    return c;
  }, [leads, today, now]);

  const visible = useMemo(() => {
    return leads.filter((l) => {
      const terminal = TERMINAL_STATUSES.includes(l.status);
      const ts = new Date(l.scheduled_at).getTime();
      if (bucket === 'today') return !terminal && dayKey(l.scheduled_at) === today;
      if (bucket === 'overdue') return !terminal && ts < now;
      if (bucket === 'upcoming') return !terminal && ts >= now && dayKey(l.scheduled_at) > today;
      if (bucket === 'done') return terminal;
      return true;
    });
  }, [leads, bucket, today, now]);

  const tabs = [
    ['all', 'All'],
    ['today', 'Today'],
    ['overdue', 'Overdue'],
    ['upcoming', 'Upcoming'],
    ['done', 'Closed / Not interested'],
  ];

  const exportExcel = async () => {
    setErr('');
    setExporting(true);
    try {
      const p = new URLSearchParams();
      if (f.q) p.set('q', f.q);
      if (f.status) p.set('status', f.status);
      if (admin && f.salesman) p.set('salesman', f.salesman);
      if (bucket && bucket !== 'all') {
        p.set('bucket', bucket);
        p.set('label', `followups_${bucket}_${today}`);
      }
      if (TZ) p.set('tz', TZ);
      const endpoint = admin ? '/admin/leads/export' : '/leads/export';
      await downloadFile(`${endpoint}?${p}`, 'followups.xlsx');
    } catch (e) {
      setErr(e.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Follow-ups</h2>
          <p className="muted small" style={{ margin: '4px 0 0' }}>
            Click any lead to open complete follow-up history{admin ? ' (read-only)' : ' and log updates'}.
          </p>
        </div>
        <button type="button" className="btn" disabled={exporting || visible.length === 0} onClick={exportExcel}>
          <DownloadIcon />
          <span>{exporting ? 'Exporting…' : 'Export Excel'}</span>
        </button>
      </div>

      {err && <div className="error">{err}</div>}

      <div className="fu-tabs" role="tablist" aria-label="Follow-up buckets">
        {tabs.map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={bucket === k}
            className={`fu-tab${bucket === k ? ' active' : ''}${k === 'overdue' && counts.overdue > 0 ? ' has-overdue' : ''}`}
            onClick={() => setBucket(k)}
          >
            <span>{label}</span>
            <b>{counts[k]}</b>
          </button>
        ))}
      </div>

      <div className="filters">
        <input
          placeholder="Search company, name, designation, phone…"
          value={f.q}
          onChange={(e) => setF({ ...f, q: e.target.value })}
        />
        {admin && (
          <select value={f.salesman} onChange={(e) => setF({ ...f, salesman: e.target.value })}>
            <option value="">All salesmen</option>
            {men.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        )}
        <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
          <option value="">All statuses</option>
          {STATUS_KEYS.map((k) => (
            <option key={k} value={k}>{STATUS[k].label}</option>
          ))}
        </select>
      </div>

      {visible.length === 0 ? (
        <div className="empty">No follow-ups match the selected filter.</div>
      ) : (
        <div className="fu-grid">
          {visible.map((l) => {
            const isOverdue = !TERMINAL_STATUSES.includes(l.status) && new Date(l.scheduled_at).getTime() < now;
            const company = l.company_name || l.email_or_company;
            const lastNote = l.latest_followup?.note || l.remarks;
            return (
              <article
                key={l.id}
                className={`card fu-card${isOverdue ? ' overdue' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedId(l.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedId(l.id);
                  }
                }}
              >
                <div className="row between wrap">
                  <div className="fu-card-title">
                    <strong>{l.customer_name}</strong>
                    <span className="muted small">
                      {company}{l.designation ? ` · ${l.designation}` : ''}
                    </span>
                  </div>
                  <div className="row gap">
                    {isOverdue && <span className="overdue-pill">Overdue</span>}
                    <StatusBadge status={l.status} />
                  </div>
                </div>

                <div className="fu-card-meta">
                  <a
                    className="tel-link"
                    href={`tel:${l.phone}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <PhoneIcon />
                    <span>{l.phone}</span>
                  </a>
                  <span className="muted small">
                    Schedule: <b>{fmtDateTime(l.scheduled_at)}</b> ({fmtDayName(l.scheduled_at)})
                  </span>
                  {admin && l.salesman?.name && (
                    <span className="tl-meta-item muted small">
                      <UsersIcon width={14} height={14} />
                      <span>{l.salesman.name}</span>
                    </span>
                  )}
                </div>

                {lastNote && (
                  <p className="fu-card-note">
                    {lastNote}
                  </p>
                )}

                <div className="row between wrap fu-card-foot">
                  <span className="muted small">
                    {l.followup_count} {l.followup_count === 1 ? 'follow-up' : 'follow-ups'}
                  </span>
                  <span className="fu-open-hint">View history →</span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedId && (
        <FollowUpHistoryModal
          leadId={selectedId}
          admin={admin}
          onClose={() => setSelectedId(null)}
          onUpdated={load}
        />
      )}
    </>
  );
}
