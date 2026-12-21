import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import StatusBadge from './StatusBadge.jsx';
import { CloseIcon, PhoneIcon } from './Icons.jsx';
import { STATUS, TERMINAL_STATUSES, UPDATE_STATUS_KEYS, fmtDateTime, fmtDayName } from '../lib.js';

export default function FollowUpHistoryModal({ leadId, admin = false, onClose, onUpdated }) {
  const [lead, setLead] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  // Salesman inline follow-up update state
  const [status, setStatus] = useState('');
  const [note, setNote] = useState('');
  const [nextFollowup, setNextFollowup] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!leadId) return;
    setLoading(true);
    setErr('');
    try {
      if (admin) {
        const d = await api(`/admin/leads/${leadId}`);
        setLead(d.lead);
        setHistory(d.history || []);
      } else {
        const [l, h] = await Promise.all([api(`/leads/${leadId}`), api(`/leads/${leadId}/history`)]);
        setLead(l);
        setHistory(h || []);
        setStatus((prev) => prev || (l.status === 'created' ? 'contacted' : l.status));
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, [leadId, admin]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [saving, onClose]);

  if (!leadId) return null;

  const isTerminal = TERMINAL_STATUSES.includes(status);
  const nextDay = fmtDayName(nextFollowup);
  const company = lead ? (lead.company_name || lead.email_or_company) : '';

  const submitFollowup = async (e) => {
    e.preventDefault();
    if (!status || !note.trim()) return;
    setSaving(true);
    setErr('');
    try {
      const r = await api(`/leads/${leadId}/status`, {
        method: 'PATCH',
        body: {
          status,
          note: note.trim(),
          next_followup_at: !isTerminal && nextFollowup ? new Date(nextFollowup).toISOString() : null,
        },
      });
      if (r.conflict) window.alert('Saved. Note: another lead is already scheduled at this exact time.');
      setNote('');
      setNextFollowup('');
      await load();
      if (onUpdated) onUpdated();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={() => !saving && onClose()}>
      <div
        className="modal-card fu-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fu-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <h3 id="fu-modal-title">
              {lead ? lead.customer_name : 'Follow-up details'}
            </h3>
            {lead && (
              <p className="muted small modal-sub">
                {company && <span>{company}</span>}
                {lead.designation && <span>· {lead.designation}</span>}
                <StatusBadge status={lead.status} />
              </p>
            )}
          </div>
          <button type="button" className="modal-close" disabled={saving} onClick={onClose} aria-label="Close modal">
            <CloseIcon />
          </button>
        </div>

        <div className="cal-modal-body">
          {err && <div className="error">{err}</div>}
          {loading && !lead ? (
            <div className="empty">Loading follow-up history…</div>
          ) : lead ? (
            <>
              <div className="fu-summary">
                <div>
                  <span className="fu-lbl">Phone</span>
                  <a className="tel-link" href={`tel:${lead.phone}`}><PhoneIcon /><span>{lead.phone}</span></a>
                </div>
                <div>
                  <span className="fu-lbl">Scheduled</span>
                  <span>{fmtDateTime(lead.scheduled_at)}</span>
                </div>
                <div>
                  <span className="fu-lbl">Created</span>
                  <span>{fmtDateTime(lead.created_at)}</span>
                </div>
                {admin && lead.salesman?.name && (
                  <div>
                    <span className="fu-lbl">Salesman</span>
                    <span>{lead.salesman.name}</span>
                  </div>
                )}
                <div className="fu-summary-wide">
                  <span className="fu-lbl">Requirement</span>
                  <span>{lead.requirement}</span>
                </div>
              </div>

              {!admin && (
                <form onSubmit={submitFollowup} className="fu-update-box">
                  <h4>Add follow-up / update status</h4>
                  <div className="seg seg-sm">
                    {UPDATE_STATUS_KEYS.map((k) => (
                      <button
                        type="button"
                        key={k}
                        className={status === k ? 'on' : ''}
                        style={{ '--c': STATUS[k].color }}
                        onClick={() => setStatus(k)}
                      >
                        {STATUS[k].label}
                      </button>
                    ))}
                  </div>
                  <label>
                    Remarks (required)
                    <textarea
                      rows="2"
                      required
                      placeholder="What happened on the call / visit?"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </label>
                  {!isTerminal && (
                    <label>
                      <span>
                        Next follow-up date & time {nextDay && <span className="day-pill">{nextDay}</span>}
                      </span>
                      <input
                        type="datetime-local"
                        value={nextFollowup}
                        onChange={(e) => setNextFollowup(e.target.value)}
                      />
                    </label>
                  )}
                  <div className="row between wrap">
                    <Link to={`/leads/${lead.id}`} className="btn sm" onClick={onClose}>
                      Open full page
                    </Link>
                    <button type="submit" className="btn primary sm" disabled={saving || !status || !note.trim()}>
                      {saving ? 'Saving…' : 'Save follow-up'}
                    </button>
                  </div>
                </form>
              )}

              <div className="fu-history-head">
                <h4>Complete follow-up history ({history.length})</h4>
                {admin && (
                  <Link to={`/admin/leads/${lead.id}`} className="btn sm" onClick={onClose}>
                    Open full page
                  </Link>
                )}
              </div>

              {history.length === 0 ? (
                <div className="empty">No follow-up history recorded yet.</div>
              ) : (
                <ol className="history fu-history-list">
                  {history.map((h) => (
                    <li key={h.id}>
                      <div className="row wrap gap">
                        {h.old_status ? (
                          <>
                            <StatusBadge status={h.old_status} />
                            <span>→</span>
                          </>
                        ) : null}
                        <StatusBadge status={h.new_status} />
                      </div>
                      {h.note && <div className="fu-note">{h.note}</div>}
                      {h.next_followup_at && (
                        <div className="small fu-next">
                          Next schedule: <b>{fmtDateTime(h.next_followup_at)}</b> ({fmtDayName(h.next_followup_at)})
                        </div>
                      )}
                      <div className="muted small">
                        {h.user?.name || 'Unknown'} · {fmtDateTime(h.changed_at)}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : null}
        </div>

        <div className="cal-modal-foot">
          <button type="button" className="btn" disabled={saving} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
