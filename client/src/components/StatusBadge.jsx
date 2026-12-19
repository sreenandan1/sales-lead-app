import { STATUS } from '../lib.js';

export default function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.created;
  return <span className="badge" style={{ '--c': s.color }}>{s.label}</span>;
}
