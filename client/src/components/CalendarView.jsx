import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import { api } from '../api.js';
import { STATUS, fmtTime } from '../lib.js';

// base: '/leads' (salesman) or '/admin/leads' (admin). Admin view is read-only.
export default function CalendarView({ base, admin = false, salesman = '', status = '' }) {
  const nav = useNavigate();
  const [events, setEvents] = useState([]);
  const [msg, setMsg] = useState('');
  const range = useRef(null);
  const mobile = window.innerWidth < 720;

  const load = useCallback(async () => {
    if (!range.current) return;
    const p = new URLSearchParams({ from: range.current.start.toISOString(), to: range.current.end.toISOString() });
    if (salesman) p.set('salesman', salesman);
    if (status) p.set('status', status);
    try {
      const leads = await api(`${base}?${p}`);
      setEvents(leads.map((l) => ({
        id: l.id,
        title: `${fmtTime(l.scheduled_at)} ${l.customer_name}${admin && l.salesman ? ` · ${l.salesman.name}` : ''}`,
        start: l.scheduled_at,
        color: STATUS[l.status].color,
      })));
    } catch (e) { setMsg(e.message); }
  }, [base, salesman, status, admin]);

  useEffect(() => { load(); }, [load]);

  const reschedule = async (info) => {
    try {
      const r = await api(`/leads/${info.event.id}/schedule`, { method: 'PATCH', body: { scheduled_at: info.event.start.toISOString() } });
      setMsg(r.conflict ? 'Rescheduled. Note: another lead is already at this time.' : 'Lead rescheduled');
      load();
    } catch (e) { info.revert(); setMsg(e.message); }
  };

  return (
    <div className="card cal">
      {msg && <div className="note" onClick={() => setMsg('')}>{msg}</div>}
      <FullCalendar
        plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
        initialView={mobile ? 'listDay' : 'dayGridMonth'}
        headerToolbar={{ left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay,listDay' }}
        buttonText={{ today: 'Today', month: 'Month', week: 'Week', day: 'Day', listDay: 'Agenda' }}
        height="auto"
        events={events}
        editable={!admin}
        eventDurationEditable={false}
        nowIndicator
        slotMinTime="07:00:00"
        slotMaxTime="22:00:00"
        dayMaxEvents={3}
        stickyHeaderDates
        datesSet={(info) => { range.current = info; load(); }}
        eventClick={(i) => nav(`${admin ? '/admin/leads' : '/leads'}/${i.event.id}`)}
        dateClick={admin ? undefined : (i) => nav(`/leads/new?at=${encodeURIComponent((i.date).toISOString())}`)}
        eventDrop={reschedule}
      />
      {!admin && <p className="hint">Click an empty slot to add a lead there. Drag a lead to move it to another day or time.</p>}
    </div>
  );
}
