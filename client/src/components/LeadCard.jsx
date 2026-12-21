import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge.jsx';
import { PhoneIcon, PinIcon } from './Icons.jsx';
import { STATUS, UPDATE_STATUS_KEYS, fmtTime } from '../lib.js';

export default function LeadCard({ lead, onStatus }) {
  const company = lead.company_name || lead.email_or_company;
  return (
    <div className="tl-item">
      <div className="tl-time">{fmtTime(lead.scheduled_at)}</div>
      <div className="tl-body">
        <div className="row between wrap">
          <div>
            <Link to={`/leads/${lead.id}`} className="tl-name">{lead.customer_name}</Link>
            {(company || lead.designation) && (
              <div className="muted small">
                {company}{lead.designation ? ` · ${lead.designation}` : ''}
              </div>
            )}
          </div>
          <StatusBadge status={lead.status} />
        </div>
        <div className="tl-req">{lead.requirement}</div>
        <div className="muted small tl-meta">
          <a className="tel-link" href={`tel:${lead.phone}`}>
            <PhoneIcon />
            <span>{lead.phone}</span>
          </a>
          <span className="tl-meta-item">
            <PinIcon />
            <span>{lead.address}</span>
          </span>
        </div>
        {onStatus && (
          <div className="row gap quick">
            {UPDATE_STATUS_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                className="btn sm status-quick-btn"
                style={{ '--c': STATUS[k].color }}
                onClick={() => onStatus(lead, k)}
              >
                {STATUS[k].label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
