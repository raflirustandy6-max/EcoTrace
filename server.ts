/**
 * Server Express untuk Carbon Integrity Portal (EcoTrace).
 * - /api/projects : data proyek karbon yang diisi operator (lihat server/projectsRouter.ts)
 * - /api/*      : API modul Complaint & Audit (lihat server/complaintsRouter.ts)
 * - selain itu  : frontend React (Vite middleware saat dev, folder dist saat production)
 */
import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { complaintsRouter } from './server/complaintsRouter';
import { projectsRouter } from './server/projectsRouter';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

async function start() {
  const app = express();
  app.disable('x-powered-by');
  // Di belakang proxy (Cloud Run/AI Studio menyetel K_SERVICE), percayai 1 hop agar rate limit membaca IP asli pengguna.
  if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? true : Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
  else if (process.env.K_SERVICE) app.set('trust proxy', 1);

  // Header keamanan dasar
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
    if (isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      // CSP dasar untuk build production (tanpa frame-ancestors agar pratinjau AI Studio tetap bisa menyematkan halaman).
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'"
      );
    }
    if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use('/api', projectsRouter);
  app.use('/api', complaintsRouter);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan.' }));

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const dist = path.resolve(process.cwd(), 'dist');
    app.use(express.static(dist, { index: false }));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.listen(PORT, '0.0.0.0', () => console.log(`Carbon Integrity Portal berjalan di http://localhost:${PORT}`));
}

start();
