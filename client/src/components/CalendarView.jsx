import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import { api } from '../api.js';
import StatusBadge from './StatusBadge.jsx';
import { CloseIcon, PhoneIcon, PinIcon, PlusIcon, UsersIcon } from './Icons.jsx';
import { STATUS, dayKey, fmtTime, localDateTimeIso, todayKey } from '../lib.js';

// base: '/leads' (salesman) or '/admin/leads' (admin). Admin view is read-only.
export default function CalendarView({ base, admin = false, salesman = '', status = '' }) {
  const nav = useNavigate();
  const [leads, setLeads] = useState([]);
  const [viewType, setViewType] = useState('dayGridMonth');
  const [modalDate, setModalDate] = useState(null);
  const [msg, setMsg] = useState('');
  const range = useRef(null);

  const load = useCallback(async () => {
    if (!range.current) return;
    const p = new URLSearchParams({ from: range.current.start.toISOString(), to: range.current.end.toISOString() });
    if (salesman) p.set('salesman', salesman);
    if (status) p.set('status', status);
    try {
      setLeads(await api(`${base}?${p}`));
    } catch (e) { setMsg(e.message); }
  }, [base, salesman, status]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!modalDate) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setModalDate(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalDate]);

  const leadsByDay = useMemo(() => {
    const map = {};
    for (const l of leads) {
      const k = dayKey(l.scheduled_at);
      (map[k] ||= []).push(l);
    }
    for (const k of Object.keys(map)) {
      map[k].sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
    }
    return map;
  }, [leads]);

  const events = useMemo(() => {
    if (viewType === 'dayGridMonth') return [];
    return leads.map((l) => ({
      id: l.id,
      title: `${l.customer_name}${admin && l.salesman ? ` · ${l.salesman.name}` : ''}`,
      start: l.scheduled_at,
      color: STATUS[l.status]?.color || STATUS.created.color,
    }));
  }, [leads, viewType, admin]);

  const reschedule = async (info) => {
    try {
      const r = await api(`/leads/${info.event.id}/schedule`, { method: 'PATCH', body: { scheduled_at: info.event.start.toISOString() } });
      setMsg(r.conflict ? 'Rescheduled. Note: another lead is already at this time.' : 'Lead rescheduled');
      load();
    } catch (e) { info.revert(); setMsg(e.message); }
  };

  const handleDateClick = (info) => {
    if (viewType === 'dayGridMonth') {
      setModalDate(info.dateStr);
      return;
    }
    if (!admin) {
      nav(`/leads/new?at=${encodeURIComponent(info.date.toISOString())}`);
    }
  };

  const modalLeads = modalDate ? (leadsByDay[modalDate] || []) : [];
  const detailBase = admin ? '/admin/leads' : '/leads';
  const dateHeading = !modalDate
    ? ''
    : modalDate === todayKey()
      ? 'Today'
      : new Date(`${modalDate}T00:00:00`).toLocaleDateString('en-IN', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        });

  return (
    <>
      <div className="card cal">
        {msg && <div className="note" onClick={() => setMsg('')}>{msg}</div>}
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{ left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay,listDay' }}
          buttonText={{ today: 'Today', month: 'Month', week: 'Week', day: 'Day', listDay: 'Agenda' }}
          height="auto"
          fixedWeekCount={false}
          events={events}
          editable={!admin && viewType !== 'dayGridMonth'}
          eventDurationEditable={false}
          nowIndicator
          slotMinTime="07:00:00"
          slotMaxTime="22:00:00"
          stickyHeaderDates
          datesSet={(info) => {
            range.current = info;
            setViewType(info.view.type);
            load();
          }}
          dayCellClassNames={(a) => {
            if (a.view?.type !== 'dayGridMonth') return [];
            const k = a.date.toLocaleDateString('en-CA');
            const cls = [];
            if (leadsByDay[k]?.length) cls.push('has-leads');
            if (k === modalDate) cls.push('sel-day');
            return cls;
          }}
          dayCellContent={(a) => {
            if (a.view?.type !== 'dayGridMonth') return a.dayNumberText;
            const k = a.date.toLocaleDateString('en-CA');
            const count = leadsByDay[k]?.length || 0;
            return (
              <div className="cal-cell">
                <span className="cal-num">{a.dayNumberText}</span>
                {count > 0 && (
                  <span className="cal-count" title={`${count} ${count === 1 ? 'lead' : 'leads'}`}>
                    {count}
                    <span className="cal-count-lbl"> {count === 1 ? 'lead' : 'leads'}</span>
                  </span>
                )}
              </div>
            );
          }}
          eventClick={(i) => nav(`${detailBase}/${i.event.id}`)}
          dateClick={handleDateClick}
          eventDrop={reschedule}
        />
        <p className="hint">
          {viewType === 'dayGridMonth'
            ? 'Highlighted dates have leads. Click any date to view its leads.'
            : !admin
              ? 'Click an empty time slot to add a lead. Drag a lead to reschedule.'
              : 'Click any lead to open full details.'}
        </p>
      </div>

      {modalDate && (
        <div className="modal-backdrop" role="presentation" onClick={() => setModalDate(null)}>
          <div
            className="modal-card cal-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cal-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <h3 id="cal-modal-title">{dateHeading}</h3>
                <p className="muted small modal-sub">
                  <span className="cal-day-pill">
                    {modalLeads.length} {modalLeads.length === 1 ? 'lead' : 'leads'}
                  </span>
                </p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setModalDate(null)}
                aria-label="Close modal"
              >
                <CloseIcon />
              </button>
            </div>

            <div className="cal-modal-body">
              {modalLeads.length === 0 ? (
                <div className="empty">No leads scheduled on this date.</div>
              ) : (
                <div className="tl-list">
                  {modalLeads.map((l) => (
                    <div key={l.id} className="tl-item">
                      <div className="tl-time">{fmtTime(l.scheduled_at)}</div>
                      <div className="tl-body">
                        <div className="row between wrap">
                          <div>
                            <Link
                              to={`${detailBase}/${l.id}`}
                              className="tl-name"
                              onClick={() => setModalDate(null)}
                            >
                              {l.customer_name}
                            </Link>
                            {(l.company_name || l.email_or_company || l.designation) && (
                              <div className="muted small">
                                {l.company_name || l.email_or_company}{l.designation ? ` · ${l.designation}` : ''}
                              </div>
                            )}
                          </div>
                          <StatusBadge status={l.status} />
                        </div>
                        <div className="tl-req">{l.requirement}</div>
                        <div className="muted small tl-meta">
                          <a className="tel-link" href={`tel:${l.phone}`}>
                            <PhoneIcon />
                            <span>{l.phone}</span>
                          </a>
                          <span className="tl-meta-item">
                            <PinIcon />
                            <span>{l.address}</span>
                          </span>
                          {admin && l.salesman?.name && (
                            <span className="tl-meta-item">
                              <UsersIcon width={14} height={14} />
                              <span>{l.salesman.name}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="cal-modal-foot">
              <button type="button" className="btn" onClick={() => setModalDate(null)}>
                Close
              </button>
              {!admin && (
                <Link
                  className="btn primary"
                  to={`/leads/new?at=${encodeURIComponent(localDateTimeIso(modalDate, 9, 30, 0, 0))}`}
                  onClick={() => setModalDate(null)}
                >
                  <PlusIcon width={16} height={16} />
                  <span>Add lead</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
