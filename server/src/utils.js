export const STATUSES = ['created', 'contacted', 'interested', 'not_interested'];

export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function check(error) {
  if (error) {
    const e = new Error(error.message || 'Database error');
    e.status = 500;
    throw e;
  }
}

export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

// remove characters that could break PostgREST "or" filter strings
export const cleanSearch = (s = '') => String(s).replace(/[,()%*\\]/g, ' ').trim();

export function safeTz(tz) {
  if (!tz) return 'Asia/Kolkata';
  try {
    Intl.DateTimeFormat(undefined, { timeZone: String(tz) });
    return String(tz);
  } catch {
    return 'Asia/Kolkata';
  }
}

export const dayKeyInTz = (date, tz) =>
  new Date(date).toLocaleDateString('en-CA', { timeZone: safeTz(tz) });
