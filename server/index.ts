import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { config } from './env';
import { HttpError } from './auth';
import { api } from './routes';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback');
app.use(express.json({ limit: '1mb' }));

// Basic security headers.
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'microphone=(self), camera=()');
  next();
});

// Reject cross-site state-changing requests (CSRF defence on top of SameSite cookies).
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const origin = req.headers.origin;
    if (origin && new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'Cross-origin request blocked.' });
  }
  next();
});

app.use('/api', api);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err && typeof err === 'object' && 'type' in err && (err as { type: string }).type === 'entity.parse.failed')
    return res.status(400).json({ error: 'Invalid JSON body.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
});

async function start() {
  if (config.isProd) {
    const dist = path.resolve('dist');
    if (!fs.existsSync(dist)) throw new Error('Build the client first: npm run build');
    app.use(express.static(dist, { index: false, maxAge: '7d' }));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  } else {
    // Development: serve the React app through Vite's middleware (HMR included) on the same port.
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  }
  app.listen(config.port, () => {
    console.log(`\n  LeJa running at http://localhost:${config.port}  (${config.isProd ? 'production' : 'development'})\n`);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
