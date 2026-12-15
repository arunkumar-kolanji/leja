import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db, type Row } from './db';
import { config } from './env';
import { DEFAULT_SETTINGS, type Settings, type User } from '../shared/types';
import type { Level } from '../shared/vocab';

const COOKIE = 'leja_session';
const SESSION_DAYS = 30;

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// ---------- passwords (scrypt) ----------
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, saltHex, hashHex] = stored.split('$');
  if (scheme !== 'scrypt' || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

// ---------- signed session tokens ----------
function sign(data: string): string {
  return crypto.createHmac('sha256', config.sessionSecret).update(data).digest('base64url');
}

export function createSession(res: Response, userId: number) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Date.now() + SESSION_DAYS * 864e5 })).toString('base64url');
  const token = `${payload}.${sign(payload)}`;
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    maxAge: SESSION_DAYS * 864e5,
    path: '/',
  });
}

export function clearSession(res: Response) {
  res.clearCookie(COOKIE, { path: '/' });
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return undefined;
}

function sessionUserId(req: Request): number | null {
  const token = readCookie(req, COOKIE);
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (expected.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return null;
  try {
    const { uid, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (typeof uid !== 'number' || Date.now() > exp) return null;
    return uid;
  } catch {
    return null;
  }
}

// ---------- user mapping ----------
export function toUser(row: Row): User {
  let settings: Settings = DEFAULT_SETTINGS;
  try {
    settings = { ...DEFAULT_SETTINGS, ...JSON.parse(row.settings) };
  } catch {
    /* keep defaults */
  }
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    level: row.level as Level,
    unlockedLevel: row.unlocked_level as Level,
    onboarded: !!row.onboarded,
    settings,
    timezone: row.timezone,
    createdAt: row.created_at,
  };
}

export function getUserRow(id: number): Row | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Row | undefined;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const uid = sessionUserId(req);
  const row = uid ? getUserRow(uid) : undefined;
  if (!row) return next(new HttpError(401, 'Please log in to continue.'));
  req.user = toUser(row);
  next();
}

export function optionalUser(req: Request): User | null {
  const uid = sessionUserId(req);
  const row = uid ? getUserRow(uid) : undefined;
  return row ? toUser(row) : null;
}

// ---------- simple in-memory rate limiter ----------
const buckets = new Map<string, { count: number; reset: number }>();
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now > b.reset) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return;
  }
  b.count++;
  if (b.count > max) throw new HttpError(429, 'Too many requests — please slow down and try again shortly.');
}
