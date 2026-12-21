import { Router } from 'express';
import { z } from 'zod';
import { supabase } from '../supabase.js';
import { authRequired, requireRole } from '../middleware.js';
import { wrap, check, httpError, STATUSES, cleanSearch, leadSearchOr, attachFollowupSummary, filterLeadsByBucket, safeTz, dayKeyInTz } from '../utils.js';
import { safeFilenamePart, sendLeadsExcel } from '../excel.js';

const router = Router();
router.use(authRequired, requireRole('salesman'));

const optionalIso = z.union([z.string().datetime({ message: 'Pick a valid date and time' }), z.literal(''), z.null()]).optional();

const leadSchema = z.object({
  company_name: z.string().trim().min(1, 'Company name is required').max(160),
  customer_name: z.string().trim().min(1, 'Name is required').max(120),
  designation: z.string().trim().min(1, 'Designation is required').max(120),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{6,15}$/, 'Enter a valid phone number'),
  address: z.string().trim().min(1, 'Address is required').max(300),
  requirement: z.string().trim().min(1, 'Requirement is required').max(500),
  remarks: z.string().trim().max(1000).optional().default(''),
  created_at: optionalIso,
  scheduled_at: z.string().datetime({ message: 'Pick a valid schedule date and time' }),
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
  if (s) query = query.or(leadSearchOr(s));
  const { data, error } = await query.limit(1000);
  check(error);
  res.json(data);
}));

// follow-up list with latest remark & follow-up count
router.get('/followups', wrap(async (req, res) => {
  const { status, q } = req.query;
  let query = supabase.from('leads').select('*').eq('salesman_id', req.user.id).order('scheduled_at', { ascending: true });
  if (status && STATUSES.includes(status)) query = query.eq('status', status);
  const s = cleanSearch(q);
  if (s) query = query.or(leadSearchOr(s));
  const { data, error } = await query.limit(1000);
  check(error);
  res.json(await attachFollowupSummary(supabase, data));
}));

// export salesman's leads (today / date range / filtered) as formatted .xlsx Excel table
router.get('/export', wrap(async (req, res) => {
  const { from, to, status, q, label, bucket } = req.query;
  const tz = safeTz(req.query.tz);
  let query = supabase.from('leads').select('*').eq('salesman_id', req.user.id).order('scheduled_at', { ascending: true });
  if (from) query = query.gte('scheduled_at', from);
  if (to) query = query.lte('scheduled_at', to);
  if (status && STATUSES.includes(status)) query = query.eq('status', status);
  const s = cleanSearch(q);
  if (s) query = query.or(leadSearchOr(s));
  const { data, error } = await query.limit(2000);
  check(error);
  const scoped = filterLeadsByBucket(data, bucket, tz);
  const enriched = await attachFollowupSummary(supabase, scoped);
  const dateTag = label ? safeFilenamePart(label) : dayKeyInTz(Date.now(), tz);
  const filename = `${safeFilenamePart(req.user.name)}_leads_${dateTag}.xlsx`;
  await sendLeadsExcel(res, enriched, {
    tz,
    title: `Sales Leads — ${req.user.name}`,
    subtitle: label ? `Period: ${label}` : 'All Matching Leads',
    filename,
  });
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
  const scheduledIso = new Date(body.scheduled_at).toISOString();
  const createdIso = body.created_at ? new Date(body.created_at).toISOString() : new Date().toISOString();
  const insertRow = {
    company_name: body.company_name,
    customer_name: body.customer_name,
    designation: body.designation,
    phone: body.phone,
    email_or_company: body.company_name,
    address: body.address,
    requirement: body.requirement,
    remarks: body.remarks,
    scheduled_at: scheduledIso,
    created_at: createdIso,
    updated_at: new Date().toISOString(),
    salesman_id: req.user.id,
    status: 'created',
  };
  const conflict = await hasConflict(req.user.id, scheduledIso);
  const { data, error } = await supabase.from('leads').insert(insertRow).select().single();
  check(error);
  check((await supabase.from('lead_status_history').insert({
    lead_id: data.id,
    old_status: null,
    new_status: 'created',
    note: body.remarks || 'Lead created',
    next_followup_at: scheduledIso,
    changed_by: req.user.id,
    changed_at: createdIso,
  })).error);
  res.status(201).json({ lead: data, conflict });
}));

router.get('/:id', wrap(async (req, res) => res.json(await ownLead(req.params.id, req.user.id))));

router.put('/:id', wrap(async (req, res) => {
  await ownLead(req.params.id, req.user.id);
  const body = leadSchema.parse(req.body);
  const scheduledIso = new Date(body.scheduled_at).toISOString();
  const updateRow = {
    company_name: body.company_name,
    customer_name: body.customer_name,
    designation: body.designation,
    phone: body.phone,
    email_or_company: body.company_name,
    address: body.address,
    requirement: body.requirement,
    remarks: body.remarks,
    scheduled_at: scheduledIso,
    updated_at: new Date().toISOString(),
  };
  if (body.created_at) updateRow.created_at = new Date(body.created_at).toISOString();
  const conflict = await hasConflict(req.user.id, scheduledIso, req.params.id);
  const { data, error } = await supabase.from('leads').update(updateRow)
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
  const { status, note, next_followup_at } = z.object({
    status: z.enum(STATUSES),
    note: z.string().trim().min(1, 'Remarks are required').max(1000),
    next_followup_at: optionalIso,
  }).parse(req.body);

  const nextIso = next_followup_at ? new Date(next_followup_at).toISOString() : null;
  const updateFields = { status, remarks: note, updated_at: new Date().toISOString() };
  let conflict = false;
  if (nextIso) {
    updateFields.scheduled_at = nextIso;
    conflict = await hasConflict(req.user.id, nextIso, lead.id);
  }

  const { data, error } = await supabase.from('leads').update(updateFields)
    .eq('id', lead.id).eq('salesman_id', req.user.id).select().single();
  check(error);
  check((await supabase.from('lead_status_history').insert({
    lead_id: lead.id,
    old_status: lead.status,
    new_status: status,
    note,
    next_followup_at: nextIso,
    changed_by: req.user.id,
  })).error);
  res.json({ ...data, conflict });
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
