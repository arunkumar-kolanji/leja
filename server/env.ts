import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Minimal .env loader (avoids a dependency). Existing environment variables win.
const envFile = path.resolve('.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (!m || line.trim().startsWith('#')) continue;
    const value = m[2].replace(/^(['"])(.*)\1$/, '$2');
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
}

const isProd = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const databaseFile = process.env.DATABASE_FILE || './data/leja.db';

function sessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET;
  if (fromEnv && fromEnv !== 'change-me-to-a-long-random-string') return fromEnv;
  if (isProd) throw new Error('SESSION_SECRET must be set to a long random string in production (see .env.example).');
  // Development: generate once and keep it next to the database so sessions survive restarts.
  const file = path.join(path.dirname(path.resolve(databaseFile)), '.dev-secret');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'));
  return fs.readFileSync(file, 'utf8').trim();
}

export const config = {
  isProd,
  port: Number(process.env.PORT) || 3000,
  databaseFile,
  sessionSecret: sessionSecret(),
  handwritingProvider: (process.env.HANDWRITING_PROVIDER || 'google-input-tools') as 'google-input-tools' | 'none',
  handwritingEndpoint:
    process.env.HANDWRITING_ENDPOINT || 'https://inputtools.google.com/request?ime=handwriting&app=leja&cs=1&oe=UTF-8',
};
