import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import { api, downloadFile } from '../api.js';
import LeadCard from '../components/LeadCard.jsx';
import StatusUpdateModal from '../components/StatusUpdateModal.jsx';
import { DownloadIcon } from '../components/Icons.jsx';
import { STATUS, STATUS_KEYS, TZ, dayKey, localDateTimeIso, todayKey } from '../lib.js';

export default function Dashboard() {
  const [leads, setLeads] = useState([]);
  const [sel, setSel] = useState(todayKey());
  const [statusFilter, setStatusFilter] = useState('');
  const [exporting, setExporting] = useState(false);
  const [err, setErr] = useState('');
  const [pending, setPending] = useState(null);
  const range = useRef(null);

  const load = useCallback(async () => {
    if (!range.current) return;
    try {
      const p = new URLSearchParams({ from: range.current.start.toISOString(), to: range.current.end.toISOString() });
      setLeads(await api(`/leads?${p}`));
    } catch (e) { setErr(e.message); }
  }, []);

  const counts = useMemo(() => {
    const m = {};
    leads.forEach((l) => { const k = dayKey(l.scheduled_at); m[k] = (m[k] || 0) + 1; });
    return m;
  }, [leads]);

  const dayLeads = leads.filter((l) => dayKey(l.scheduled_at) === sel);
  const summary = STATUS_KEYS.map((k) => [k, dayLeads.filter((l) => l.status === k).length]);
  const visibleLeads = statusFilter ? dayLeads.filter((l) => l.status === statusFilter) : dayLeads;

  const handleSaveStatus = async ({ leadId, status, note, next_followup_at }) => {
    setErr('');
    const r = await api(`/leads/${leadId}/status`, {
      method: 'PATCH',
      body: { status, note, next_followup_at },
    });
    if (r.conflict) window.alert('Updated. Note: another lead is already scheduled at that exact time.');
    load();
  };

  const changeStatus = (lead, status) => {
    setPending({ lead, status });
  };

  const exportDayExcel = async () => {
    setErr('');
    setExporting(true);
    try {
      const p = new URLSearchParams({
        from: localDateTimeIso(sel, 0, 0, 0, 0),
        to: localDateTimeIso(sel, 23, 59, 59, 999),
        label: sel,
        tz: TZ,
      });
      if (statusFilter) p.set('status', statusFilter);
      await downloadFile(`/leads/export?${p}`, `leads_${sel}.xlsx`);
    } catch (e) {
      setErr(e.message);
    } finally {
      setExporting(false);
    }
  };

  const heading = sel === todayKey() ? "Today's schedule" : new Date(sel + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      {err && <div className="error">{err}</div>}
      <div className="dash">
        <section className="card mini">
          <FullCalendar
            plugins={[dayGridPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            headerToolbar={{ left: 'prev', center: 'title', right: 'next' }}
            height="auto"
            fixedWeekCount={false}
            selectable={false}
            datesSet={(i) => { range.current = i; load(); }}
            dateClick={(i) => setSel(i.dateStr)}
            dayCellContent={(a) => {
              const k = a.date.toLocaleDateString('en-CA');
              return <span className="cell">{a.dayNumberText}{counts[k] ? <i className="dot">{counts[k]}</i> : null}</span>;
            }}
            dayCellClassNames={(a) => (a.date.toLocaleDateString('en-CA') === sel ? ['sel-day'] : [])}
          />
          <button className="btn sm" style={{ marginTop: 10 }} onClick={() => setSel(todayKey())}>Go to today</button>
        </section>

        <section className="timeline">
          <div className="page-head">
            <h2>{heading}</h2>
            <div className="row gap wrap">
              <button
                type="button"
                className="btn"
                disabled={exporting || visibleLeads.length === 0}
                onClick={exportDayExcel}
                title={visibleLeads.length === 0 ? 'No leads to export for this selection' : 'Download Excel sheet'}
              >
                <DownloadIcon />
                <span>{exporting ? 'Exporting…' : 'Export Excel'}</span>
              </button>
              <Link className="btn primary" to="/leads/new">Add lead</Link>
            </div>
          </div>
          <div className="chips" role="group" aria-label="Filter leads by status">
            <button
              type="button"
              className={`chip${statusFilter === '' ? ' active' : ''}`}
              style={{ '--c': 'var(--accent)' }}
              aria-pressed={statusFilter === ''}
              onClick={() => setStatusFilter('')}
            >
              All: <b>{dayLeads.length}</b>
            </button>
            {summary.map(([k, n]) => (
              <button
                type="button"
                key={k}
                className={`chip${statusFilter === k ? ' active' : ''}`}
                style={{ '--c': STATUS[k].color }}
                aria-pressed={statusFilter === k}
                onClick={() => setStatusFilter((prev) => (prev === k ? '' : k))}
              >
                {STATUS[k].label}: <b>{n}</b>
              </button>
            ))}
          </div>
          {dayLeads.length === 0 ? (
            <div className="empty">No leads on this day. Pick another date or add a lead.</div>
          ) : visibleLeads.length === 0 ? (
            <div className="empty">
              No {STATUS[statusFilter]?.label.toLowerCase()} leads on this day.{' '}
              <button type="button" className="btn sm" style={{ marginLeft: 8 }} onClick={() => setStatusFilter('')}>
                Show all ({dayLeads.length})
              </button>
            </div>
          ) : (
            <div className="tl-list">{visibleLeads.map((l) => <LeadCard key={l.id} lead={l} onStatus={changeStatus} />)}</div>
          )}
        </section>
      </div>

      {pending && (
        <StatusUpdateModal
          lead={pending.lead}
          initialStatus={pending.status}
          onClose={() => setPending(null)}
          onSave={handleSaveStatus}
        />
      )}
    </>
  );
}
