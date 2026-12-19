import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import { api } from '../api.js';
import LeadCard from '../components/LeadCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { CloseIcon } from '../components/Icons.jsx';
import { STATUS, STATUS_KEYS, dayKey, todayKey } from '../lib.js';

export default function Dashboard() {
  const [leads, setLeads] = useState([]);
  const [sel, setSel] = useState(todayKey());
  const [err, setErr] = useState('');
  const [pending, setPending] = useState(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const range = useRef(null);

  const load = useCallback(async () => {
    if (!range.current) return;
    try {
      const p = new URLSearchParams({ from: range.current.start.toISOString(), to: range.current.end.toISOString() });
      setLeads(await api(`/leads?${p}`));
    } catch (e) { setErr(e.message); }
  }, []);

  useEffect(() => {
    if (!pending) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving) setPending(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pending, saving]);

  const counts = useMemo(() => {
    const m = {};
    leads.forEach((l) => { const k = dayKey(l.scheduled_at); m[k] = (m[k] || 0) + 1; });
    return m;
  }, [leads]);

  const dayLeads = leads.filter((l) => dayKey(l.scheduled_at) === sel);
  const summary = STATUS_KEYS.map((k) => [k, dayLeads.filter((l) => l.status === k).length]);

  const submitStatus = async (leadId, status, noteText = '') => {
    setErr('');
    await api(`/leads/${leadId}/status`, { method: 'PATCH', body: { status, note: noteText } });
    load();
  };

  const changeStatus = async (lead, status) => {
    if (status === 'contacted') {
      try { await submitStatus(lead.id, status, ''); }
      catch (e) { setErr(e.message); }
      return;
    }
    setNote('');
    setPending({ lead, status });
  };

  const submitModal = async (e) => {
    e.preventDefault();
    if (!pending) return;
    setSaving(true);
    try {
      await submitStatus(pending.lead.id, pending.status, note);
      setPending(null);
      setNote('');
    } catch (e2) {
      setErr(e2.message);
      setPending(null);
    } finally {
      setSaving(false);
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
            <Link className="btn primary" to="/leads/new">Add lead</Link>
          </div>
          <div className="chips">
            {summary.map(([k, n]) => <span key={k} className="chip" style={{ '--c': STATUS[k].color }}>{STATUS[k].label}: <b>{n}</b></span>)}
          </div>
          {dayLeads.length === 0
            ? <div className="empty">No leads on this day. Pick another date or add a lead.</div>
            : <div className="tl-list">{dayLeads.map((l) => <LeadCard key={l.id} lead={l} onStatus={changeStatus} />)}</div>}
        </section>
      </div>

      {pending && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => !saving && setPending(null)}
        >
          <form
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="status-modal-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={submitModal}
          >
            <div className="modal-head">
              <div>
                <h3 id="status-modal-title">Update lead status</h3>
                <p className="muted small modal-sub">
                  {pending.lead.customer_name} · <StatusBadge status={pending.status} />
                </p>
              </div>
              <button
                type="button"
                className="modal-close"
                disabled={saving}
                onClick={() => setPending(null)}
                aria-label="Close modal"
              >
                <CloseIcon />
              </button>
            </div>

            <label>
              Add a note (optional)
              <textarea
                rows="3"
                autoFocus
                placeholder="What did the customer say?"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>

            <div className="modal-actions">
              <button type="button" className="btn" disabled={saving} onClick={() => setPending(null)}>
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save status'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
