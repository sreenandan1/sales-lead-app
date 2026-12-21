import jwt from 'jsonwebtoken';
import { supabase } from './supabase.js';
import { wrap, httpError } from './utils.js';

export const authRequired = wrap(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw httpError(401, 'Please log in');
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw httpError(401, 'Session expired. Please log in again');
  }
  const { data: user } = await supabase
    .from('users')
    .select('id,name,username,role,is_active,created_at')
    .eq('id', payload.id)
    .maybeSingle();
  if (!user || !user.is_active) throw httpError(401, 'Account is disabled or not found');
  req.user = user;
  next();
});

export const requireRole = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.user.role)) return next(httpError(403, 'You do not have access to this'));
  next();
};
