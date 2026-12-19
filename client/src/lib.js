export const TZ = 'Asia/Kolkata';

export const STATUS = {
  created: { label: 'Created', color: '#6b7280' },
  contacted: { label: 'Contacted', color: '#2563eb' },
  interested: { label: 'Interested', color: '#15803d' },
  not_interested: { label: 'Not interested', color: '#c2410c' },
};
export const STATUS_KEYS = Object.keys(STATUS);

export const fmtDateTime = (iso) =>
  new Date(iso).toLocaleString('en-IN', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
export const fmtTime = (iso) =>
  new Date(iso).toLocaleTimeString('en-IN', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: true });
// YYYY-MM-DD in India time
export const dayKey = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ });
export const todayKey = () => dayKey(new Date().toISOString());

// ISO -> value for <input type="datetime-local">
export const toLocalInput = (iso) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export const defaultSlot = () => {
  const d = new Date();
  d.setMinutes(Math.ceil(d.getMinutes() / 30) * 30, 0, 0);
  return d.toISOString();
};
