import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { supabase } from '../src/supabase.js';

const username = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
const password = process.env.ADMIN_PASSWORD || 'Admin@12345';
const name = process.env.ADMIN_NAME || 'Super Admin';

const { data: existing } = await supabase.from('users').select('id').eq('username', username).maybeSingle();
const row = { name, username, password_hash: await bcrypt.hash(password, 10), role: 'admin', is_active: true };
const { error } = existing
  ? await supabase.from('users').update(row).eq('id', existing.id)
  : await supabase.from('users').insert(row);
if (error) { console.error('Failed:', error.message); process.exit(1); }
console.log(`Super Admin ready -> username: ${username}  password: ${password}`);
