export const STATUSES = ['created', 'visited', 'contacted', 'interested', 'not_interested', 'closed'];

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

export const leadSearchOr = (s) =>
  `company_name.ilike.%${s}%,customer_name.ilike.%${s}%,designation.ilike.%${s}%,phone.ilike.%${s}%,email_or_company.ilike.%${s}%,requirement.ilike.%${s}%`;

export async function attachFollowupSummary(supabase, leads) {
  if (!leads?.length) return [];
  const ids = leads.map((l) => l.id);
  const rows = [];
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const { data, error } = await supabase
      .from('lead_status_history')
      .select('*, user:changed_by(name)')
      .in('lead_id', chunk)
      .order('changed_at', { ascending: false });
    check(error);
    if (data?.length) rows.push(...data);
  }

  const byLead = new Map();
  for (const r of rows) {
    let entry = byLead.get(r.lead_id);
    if (!entry) {
      entry = { latest: r, count: 0 };
      byLead.set(r.lead_id, entry);
    }
    if (r.old_status !== null) entry.count += 1;
  }

  return leads.map((l) => {
    const meta = byLead.get(l.id);
    return {
      ...l,
      company_name: l.company_name || l.email_or_company || '',
      latest_followup: meta?.latest || null,
      followup_count: meta?.count || 0,
    };
  });
}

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

const TERMINAL_STATUSES = new Set(['not_interested', 'closed']);

export function filterLeadsByBucket(leads, bucket, tz) {
  if (!bucket || bucket === 'all') return leads;
  const today = dayKeyInTz(Date.now(), tz);
  const now = Date.now();
  return leads.filter((l) => {
    const terminal = TERMINAL_STATUSES.has(l.status);
    const ts = new Date(l.scheduled_at).getTime();
    if (bucket === 'today') return !terminal && dayKeyInTz(l.scheduled_at, tz) === today;
    if (bucket === 'overdue') return !terminal && ts < now;
    if (bucket === 'upcoming') return !terminal && ts >= now && dayKeyInTz(l.scheduled_at, tz) > today;
    if (bucket === 'done') return terminal;
    return true;
  });
}
