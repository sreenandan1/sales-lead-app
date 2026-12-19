import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { supabase } from '../supabase.js';
import { authRequired, requireRole } from '../middleware.js';
import { wrap, check, httpError, STATUSES, cleanSearch } from '../utils.js';

const router = Router();
router.use(authRequired, requireRole('admin'));

const SELECT = '*, salesman:salesman_id(name,username)';

function filtered(req) {
  const { from, to, status, salesman, q } = req.query;
  let query = supabase.from('leads').select(SELECT).order('scheduled_at', { ascending: true });
  if (from) query = query.gte('scheduled_at', from);
  if (to) query = query.lte('scheduled_at', to);
  if (status && STATUSES.includes(status)) query = query.eq('status', status);
  if (salesman) query = query.eq('salesman_id', salesman);
  const s = cleanSearch(q);
  if (s) query = query.or(`customer_name.ilike.%${s}%,phone.ilike.%${s}%,email_or_company.ilike.%${s}%,requirement.ilike.%${s}%`);
  return query;
}

router.get('/stats', wrap(async (_req, res) => {
  const { data: leads, error } = await supabase.from('leads').select('status,salesman_id,scheduled_at');
  check(error);
  const { data: users, error: e2 } = await supabase.from('users').select('id,name,is_active').eq('role', 'salesman');
  check(e2);
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  const per = Object.fromEntries(users.map((u) => [u.id, { id: u.id, name: u.name, is_active: u.is_active, total: 0, ...byStatus }]));
  const offset = 5.5 * 3600 * 1000;
  const todayKey = new Date(Date.now() + offset).toISOString().slice(0, 10);
  let today = 0;
  for (const l of leads) {
    byStatus[l.status]++;
    if (per[l.salesman_id]) { per[l.salesman_id].total++; per[l.salesman_id][l.status]++; }
    if (new Date(new Date(l.scheduled_at).getTime() + offset).toISOString().slice(0, 10) === todayKey) today++;
  }
  res.json({ totalSalesmen: users.length, totalLeads: leads.length, today, byStatus, perSalesman: Object.values(per) });
}));

router.get('/salesmen', wrap(async (_req, res) => {
  const { data, error } = await supabase.from('users').select('id,name,username,is_active,created_at').eq('role', 'salesman').order('created_at', { ascending: false });
  check(error);
  res.json(data);
}));

router.post('/salesmen', wrap(async (req, res) => {
  const body = z.object({
    name: z.string().trim().min(1, 'Name is required'),
    username: z.string().trim().toLowerCase().min(3, 'Username needs at least 3 characters').regex(/^[a-z0-9._-]+$/, 'Username: letters, numbers, . _ - only'),
    password: z.string().min(6, 'Password needs at least 6 characters'),
  }).parse(req.body);
  const { data: exists } = await supabase.from('users').select('id').eq('username', body.username).maybeSingle();
  if (exists) throw httpError(409, 'This username is already taken');
  const { data, error } = await supabase.from('users')
    .insert({ name: body.name, username: body.username, password_hash: await bcrypt.hash(body.password, 10), role: 'salesman' })
    .select('id,name,username,is_active,created_at').single();
  check(error);
  res.status(201).json(data);
}));

router.patch('/salesmen/:id', wrap(async (req, res) => {
  const body = z.object({ is_active: z.boolean().optional(), name: z.string().trim().min(1).optional(), password: z.string().min(6).optional() }).parse(req.body);
  const update = {};
  if (body.is_active !== undefined) update.is_active = body.is_active;
  if (body.name) update.name = body.name;
  if (body.password) update.password_hash = await bcrypt.hash(body.password, 10);
  const { data, error } = await supabase.from('users').update(update).eq('id', req.params.id).eq('role', 'salesman').select('id,name,username,is_active').single();
  check(error);
  res.json(data);
}));

router.get('/leads', wrap(async (req, res) => {
  const { data, error } = await filtered(req).limit(2000);
  check(error);
  res.json(data);
}));

router.get('/leads/export', wrap(async (req, res) => {
  const { data, error } = await filtered(req).limit(5000);
  check(error);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Scheduled (IST)', 'Customer', 'Phone', 'Email/Company', 'Address', 'Requirement', 'Remarks', 'Status', 'Salesman'];
  const rows = data.map((l) => [
    new Date(l.scheduled_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), l.customer_name, l.phone, l.email_or_company,
    l.address, l.requirement, l.remarks, l.status, l.salesman?.name,
  ].map(esc).join(','));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="leads.csv"');
  res.send('\ufeff' + [head.map(esc).join(','), ...rows].join('\n'));
}));

router.get('/leads/:id', wrap(async (req, res) => {
  const { data: lead, error } = await supabase.from('leads').select(SELECT).eq('id', req.params.id).maybeSingle();
  check(error);
  if (!lead) throw httpError(404, 'Lead not found');
  const { data: history, error: e2 } = await supabase.from('lead_status_history').select('*, user:changed_by(name)').eq('lead_id', lead.id).order('changed_at', { ascending: false });
  check(e2);
  res.json({ lead, history });
}));

router.get('/activity', wrap(async (req, res) => {
  let q = supabase.from('lead_status_history').select('*, lead:lead_id(id,customer_name), user:changed_by(name)').order('changed_at', { ascending: false }).limit(150);
  if (req.query.user) q = q.eq('changed_by', req.query.user);
  const { data, error } = await q;
  check(error);
  res.json(data);
}));

export default router;
