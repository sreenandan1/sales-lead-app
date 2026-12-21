import { useEffect, useState } from 'react';
import StatusBadge from './StatusBadge.jsx';
import { CloseIcon } from './Icons.jsx';
import { STATUS, TERMINAL_STATUSES, UPDATE_STATUS_KEYS, fmtDayName } from '../lib.js';

export default function StatusUpdateModal({ lead, initialStatus = '', onClose, onSave }) {
  const [status, setStatus] = useState(initialStatus || (lead?.status === 'created' ? 'contacted' : lead?.status || 'contacted'));
  const [note, setNote] = useState('');
  const [nextFollowup, setNextFollowup] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [saving, onClose]);

  if (!lead) return null;

  const isTerminal = TERMINAL_STATUSES.includes(status);
  const nextDay = fmtDayName(nextFollowup);

  const submit = async (e) => {
    e.preventDefault();
    if (!status) return setErr('Select a status');
    if (!note.trim()) return setErr('Please enter remarks for this update');
    setErr('');
    setSaving(true);
    try {
      await onSave({
        leadId: lead.id,
        status,
        note: note.trim(),
        next_followup_at: !isTerminal && nextFollowup ? new Date(nextFollowup).toISOString() : null,
      });
      onClose();
    } catch (e2) {
      setErr(e2.message);
      setSaving(false);
    }
  };

  const company = lead.company_name || lead.email_or_company;

  return (
    <div className="modal-backdrop" role="presentation" onClick={() => !saving && onClose()}>
      <form
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="status-modal-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <div className="modal-head">
          <div>
            <h3 id="status-modal-title">Update status & follow-up</h3>
            <p className="muted small modal-sub">
              <strong>{lead.customer_name}</strong>
              {company ? <span>· {company}</span> : null}
              <StatusBadge status={status} />
            </p>
          </div>
          <button type="button" className="modal-close" disabled={saving} onClick={onClose} aria-label="Close modal">
            <CloseIcon />
          </button>
        </div>

        {err && <div className="error">{err}</div>}

        <div className="modal-field-group">
          <span className="field-title">Status</span>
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
        </div>

        <label>
          Remarks (required)
          <textarea
            rows="3"
            autoFocus
            required
            placeholder="e.g. Boss was not available, asked to call tomorrow at 11 AM"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>

        {!isTerminal && (
          <label>
            <span>
              Next follow-up date & time (optional) {nextDay && <span className="day-pill">{nextDay}</span>}
            </span>
            <input
              type="datetime-local"
              value={nextFollowup}
              onChange={(e) => setNextFollowup(e.target.value)}
            />
          </label>
        )}

        <div className="modal-actions">
          <button type="button" className="btn" disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={saving || !note.trim()}>
            {saving ? 'Saving…' : 'Save update'}
          </button>
        </div>
      </form>
    </div>
  );
}
