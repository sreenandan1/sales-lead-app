import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { supabase } from '../supabase.js';
import { authRequired } from '../middleware.js';
import { wrap, httpError } from '../utils.js';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, message: { error: 'Too many login attempts. Try again in 15 minutes' } });

router.post('/login', limiter, wrap(async (req, res) => {
  const { username, password } = z.object({ username: z.string().min(1), password: z.string().min(1) }).parse(req.body);
  const { data: user } = await supabase.from('users').select('*').eq('username', username.trim().toLowerCase()).maybeSingle();
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw httpError(401, 'Wrong username or password');
  if (!user.is_active) throw httpError(403, 'This account is disabled. Contact the admin');
  const rawExp = (process.env.JWT_EXPIRES_IN || '').trim();
  const expiresIn = /^\d+$/.test(rawExp) ? `${Math.max(1, Number(rawExp))}h` : (rawExp || '12h');
  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn });
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      username: user.username,
      role: user.role,
      is_active: user.is_active,
      created_at: user.created_at,
    },
  });
}));

router.get('/me', authRequired, (req, res) => res.json({ user: req.user }));

export default router;
