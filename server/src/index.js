import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import authRoutes from './routes/auth.js';
import leadRoutes from './routes/leads.js';
import adminRoutes from './routes/admin.js';

if (!process.env.JWT_SECRET) { console.error('Missing JWT_SECRET in server/.env'); process.exit(1); }

const app = express();
const parseOrigin = (u) => {
  try { return new URL(u.trim()).origin; } catch { return u.trim().replace(/\/+$/, ''); }
};
const origins = Array.from(new Set([
  ...(process.env.CLIENT_URL || 'http://localhost:5173').split(',').map(parseOrigin).filter(Boolean),
  'https://sreenandan1.github.io',
]));
app.use(helmet());
app.use(cors({ origin: origins, exposedHeaders: ['Content-Disposition'] }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/admin', adminRoutes);

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => {
  if (err.name === 'ZodError') return res.status(400).json({ error: err.issues[0]?.message || 'Invalid input' });
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Something went wrong on the server' : err.message });
});

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
