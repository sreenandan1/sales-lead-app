import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge.jsx';
import { PhoneIcon, PinIcon } from './Icons.jsx';
import { fmtTime } from '../lib.js';

export default function LeadCard({ lead, onStatus }) {
  return (
    <div className="tl-item">
      <div className="tl-time">{fmtTime(lead.scheduled_at)}</div>
      <div className="tl-body">
        <div className="row between wrap">
          <Link to={`/leads/${lead.id}`} className="tl-name">{lead.customer_name}</Link>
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
            {lead.status === 'created' && <button className="btn sm" onClick={() => onStatus(lead, 'contacted')}>Mark contacted</button>}
            {lead.status !== 'interested' && lead.status !== 'created' && <button className="btn sm ok" onClick={() => onStatus(lead, 'interested')}>Interested</button>}
            {lead.status !== 'not_interested' && lead.status !== 'created' && <button className="btn sm warn" onClick={() => onStatus(lead, 'not_interested')}>Not interested</button>}
          </div>
        )}
      </div>
    </div>
  );
}
