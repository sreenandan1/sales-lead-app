export const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';

export const TZ_SHORT = (() => {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'short' }).formatToParts(new Date());
    return parts.find((p) => p.type === 'timeZoneName')?.value || '';
  } catch {
    return '';
  }
})();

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
// YYYY-MM-DD in the user's current device timezone
export const dayKey = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ });
export const todayKey = () => dayKey(new Date().toISOString());

// YYYY-MM-DD + local time -> UTC ISO string in the user's device timezone
export const localDateTimeIso = (dateStr, h = 0, m = 0, s = 0, ms = 0) => {
  const [y, mo, d] = dateStr.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m, s, ms).toISOString();
};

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
