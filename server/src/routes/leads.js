import { Router } from 'express';
import { z } from 'zod';
import { supabase } from '../supabase.js';
import { authRequired, requireRole } from '../middleware.js';
import { wrap, check, httpError, STATUSES, cleanSearch, safeTz, dayKeyInTz } from '../utils.js';

const router = Router();
router.use(authRequired, requireRole('salesman'));

const leadSchema = z.object({
  customer_name: z.string().trim().min(1, 'Customer name is required').max(120),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{6,15}$/, 'Enter a valid phone number'),
  email_or_company: z.string().trim().min(1, 'Email or company is required').max(160),
  address: z.string().trim().min(1, 'Address is required').max(300),
  requirement: z.string().trim().min(1, 'Requirement is required').max(500),
  remarks: z.string().trim().max(1000).optional().default(''),
  scheduled_at: z.string().datetime({ message: 'Pick a valid date and time' }),
});

async function ownLead(id, userId) {
  const { data, error } = await supabase.from('leads').select('*').eq('id', id).eq('salesman_id', userId).maybeSingle();
  check(error);
  if (!data) throw httpError(404, 'Lead not found');
  return data;
}

async function hasConflict(userId, iso, excludeId) {
  let q = supabase.from('leads').select('id').eq('salesman_id', userId).eq('scheduled_at', iso);
  if (excludeId) q = q.neq('id', excludeId);
  const { data } = await q.limit(1);
  return !!(data && data.length);
}

// list with filters: from, to, status, q
router.get('/', wrap(async (req, res) => {
  const { from, to, status, q } = req.query;
  let query = supabase.from('leads').select('*').eq('salesman_id', req.user.id).order('scheduled_at', { ascending: true });
  if (from) query = query.gte('scheduled_at', from);
  if (to) query = query.lte('scheduled_at', to);
  if (status && STATUSES.includes(status)) query = query.eq('status', status);
  const s = cleanSearch(q);
  if (s) query = query.or(`customer_name.ilike.%${s}%,phone.ilike.%${s}%,email_or_company.ilike.%${s}%,requirement.ilike.%${s}%`);
  const { data, error } = await query.limit(1000);
  check(error);
  res.json(data);
}));

// today's leads (in requested device timezone, fallback IST)
router.get('/today', wrap(async (req, res) => {
  const tz = safeTz(req.query.tz);
  const today = dayKeyInTz(Date.now(), tz);
  const start = new Date(Date.now() - 28 * 3600 * 1000).toISOString();
  const end = new Date(Date.now() + 28 * 3600 * 1000).toISOString();
  const { data, error } = await supabase.from('leads').select('*').eq('salesman_id', req.user.id)
    .gte('scheduled_at', start).lte('scheduled_at', end).order('scheduled_at');
  check(error);
  res.json(data.filter((l) => dayKeyInTz(l.scheduled_at, tz) === today));
}));

router.post('/', wrap(async (req, res) => {
  const body = leadSchema.parse(req.body);
  body.scheduled_at = new Date(body.scheduled_at).toISOString();
  const conflict = await hasConflict(req.user.id, body.scheduled_at);
  const { data, error } = await supabase.from('leads').insert({ ...body, salesman_id: req.user.id, status: 'created' }).select().single();
  check(error);
  check((await supabase.from('lead_status_history').insert({ lead_id: data.id, old_status: null, new_status: 'created', note: 'Lead created', changed_by: req.user.id })).error);
  res.status(201).json({ lead: data, conflict });
}));

router.get('/:id', wrap(async (req, res) => res.json(await ownLead(req.params.id, req.user.id))));

router.put('/:id', wrap(async (req, res) => {
  await ownLead(req.params.id, req.user.id);
  const body = leadSchema.parse(req.body);
  body.scheduled_at = new Date(body.scheduled_at).toISOString();
  const conflict = await hasConflict(req.user.id, body.scheduled_at, req.params.id);
  const { data, error } = await supabase.from('leads').update({ ...body, updated_at: new Date().toISOString() })
    .eq('id', req.params.id).eq('salesman_id', req.user.id).select().single();
  check(error);
  res.json({ lead: data, conflict });
}));

// drag & drop reschedule from calendar
router.patch('/:id/schedule', wrap(async (req, res) => {
  await ownLead(req.params.id, req.user.id);
  const { scheduled_at } = z.object({ scheduled_at: z.string().datetime() }).parse(req.body);
  const iso = new Date(scheduled_at).toISOString();
  const conflict = await hasConflict(req.user.id, iso, req.params.id);
  const { data, error } = await supabase.from('leads').update({ scheduled_at: iso, updated_at: new Date().toISOString() })
    .eq('id', req.params.id).eq('salesman_id', req.user.id).select().single();
  check(error);
  res.json({ lead: data, conflict });
}));

router.patch('/:id/status', wrap(async (req, res) => {
  const lead = await ownLead(req.params.id, req.user.id);
  const { status, note } = z.object({ status: z.enum(STATUSES), note: z.string().trim().max(500).optional().default('') }).parse(req.body);
  if (status === lead.status) throw httpError(400, 'Lead is already in this status');
  const { data, error } = await supabase.from('leads').update({ status, updated_at: new Date().toISOString() })
    .eq('id', lead.id).eq('salesman_id', req.user.id).select().single();
  check(error);
  check((await supabase.from('lead_status_history').insert({ lead_id: lead.id, old_status: lead.status, new_status: status, note, changed_by: req.user.id })).error);
  res.json(data);
}));

router.get('/:id/history', wrap(async (req, res) => {
  await ownLead(req.params.id, req.user.id);
  const { data, error } = await supabase.from('lead_status_history').select('*, user:changed_by(name)')
    .eq('lead_id', req.params.id).order('changed_at', { ascending: false });
  check(error);
  res.json(data);
}));

router.delete('/:id', wrap(async (req, res) => {
  await ownLead(req.params.id, req.user.id);
  check((await supabase.from('leads').delete().eq('id', req.params.id).eq('salesman_id', req.user.id)).error);
  res.json({ ok: true });
}));

export default router;
