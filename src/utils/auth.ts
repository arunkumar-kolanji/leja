/**
 * DEMO AUTHENTICATION — NOT SECURE.
 *
 * Accounts live in this browser's LocalStorage. Passwords are only obfuscated with a
 * non-cryptographic hash, there is no server to verify anything, and anyone with access to
 * this browser can read or change the data. This exists so the app can demonstrate
 * login / registration flows; never reuse a real password here.
 */
import { DEFAULT_SETTINGS, type Settings, type User } from '../types';
import { LEVELS, levelIndex, type Level } from '../data/vocabulary';
import {
  clearSession, currentUserRecord, deleteUserData, getSessionUserId, loadUsers, newId, resetUserData, saveUsers,
  setSessionUserId, toUser, updateUserRecord, type UserRecord,
} from './storage';
import { validateEmail, validateName, validatePassword } from './validation';
import { AppError } from './errors';

export const DEMO_EMAIL = 'demo@leja.com';
export const DEMO_PASSWORD = 'LeJa123';

/** cyrb53 — a fast non-cryptographic string hash. Obfuscation for the demo only. */
function demoHash(password: string, salt: string): string {
  const str = `${salt}:${password}`;
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `demo$${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16)}`;
}

const simulateNetwork = () => new Promise((r) => setTimeout(r, 350));

/** Make sure the built-in demo account exists. */
export function ensureDemoUser() {
  const users = loadUsers();
  if (users.some((u) => u.email === DEMO_EMAIL)) return;
  users.push({
    id: 'demo-user',
    email: DEMO_EMAIL,
    name: 'Demo Learner',
    passwordHash: demoHash(DEMO_PASSWORD, DEMO_EMAIL),
    level: 'N5',
    unlockedLevel: 'N5',
    onboarded: true,
    settings: { ...DEFAULT_SETTINGS },
    demo: true,
    createdAt: new Date().toISOString(),
    testPostponedOn: null,
  });
  saveUsers(users);
}

export function getCurrentUser(): User | null {
  const id = getSessionUserId();
  const rec = id ? loadUsers().find((u) => u.id === id) : undefined;
  if (id && !rec) clearSession();
  return rec ? toUser(rec) : null;
}

export async function login(email: string, password: string, remember: boolean): Promise<User> {
  const emailError = validateEmail(email);
  if (emailError) throw new AppError(emailError);
  if (!password) throw new AppError('Password is required.');
  await simulateNetwork();
  const key = email.trim().toLowerCase();
  const rec = loadUsers().find((u) => u.email === key);
  if (!rec || rec.passwordHash !== demoHash(password, key)) throw new AppError('Incorrect email or password.', 'unauthorized');
  setSessionUserId(rec.id, remember);
  return toUser(rec);
}

export async function register(name: string, email: string, password: string, remember: boolean): Promise<User> {
  const error = validateName(name) || validateEmail(email) || validatePassword(password);
  if (error) throw new AppError(error);
  await simulateNetwork();
  const key = email.trim().toLowerCase();
  const users = loadUsers();
  if (users.some((u) => u.email === key)) throw new AppError('An account with this email already exists. Try logging in.', 'conflict');
  const rec: UserRecord = {
    id: newId(),
    email: key,
    name: name.trim(),
    passwordHash: demoHash(password, key),
    level: 'N5',
    unlockedLevel: 'N5',
    onboarded: false,
    settings: { ...DEFAULT_SETTINGS },
    demo: false,
    createdAt: new Date().toISOString(),
    testPostponedOn: null,
  };
  saveUsers([...users, rec]);
  setSessionUserId(rec.id, remember);
  return toUser(rec);
}

export function logout() {
  clearSession();
}

const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;

function cleanSettings(input: Partial<Settings> | undefined, current: Settings): Settings {
  const s = { ...current };
  if (!input) return s;
  for (const k of ['showRomaji', 'showEnglish', 'playAudio', 'autoPlay', 'romajiInput'] as const) if (typeof input[k] === 'boolean') s[k] = input[k];
  if (input.difficulty && DIFFICULTIES.includes(input.difficulty)) s.difficulty = input.difficulty;
  if (typeof input.wordsPerLesson === 'number') s.wordsPerLesson = Math.min(20, Math.max(5, Math.round(input.wordsPerLesson)));
  if (typeof input.dailyTarget === 'number') s.dailyTarget = Math.min(1000, Math.max(20, Math.round(input.dailyTarget / 10) * 10));
  if (typeof input.speechRate === 'number') s.speechRate = Math.min(1.2, Math.max(0.5, input.speechRate));
  return s;
}

export type ProfilePatch = Partial<Pick<User, 'name' | 'level' | 'onboarded'>> & { settings?: Partial<Settings> };

export function updateProfile(patch: ProfilePatch): User {
  const u = currentUserRecord();
  const next: Partial<UserRecord> = { settings: cleanSettings(patch.settings, { ...DEFAULT_SETTINGS, ...u.settings }) };
  if (patch.name !== undefined) {
    const err = validateName(patch.name);
    if (err) throw new AppError(err);
    next.name = patch.name.trim();
  }
  if (typeof patch.onboarded === 'boolean') next.onboarded = patch.onboarded;
  if (patch.level !== undefined) {
    if (!LEVELS.includes(patch.level as Level)) throw new AppError('Invalid level.');
    if (levelIndex(patch.level) > levelIndex(u.unlockedLevel)) {
      throw new AppError(`${patch.level} is locked. Pass the ${u.unlockedLevel} level test (or the placement check) to unlock it.`, 'forbidden');
    }
    next.level = patch.level;
  }
  return toUser(updateUserRecord(u.id, next));
}

export async function changePassword(current: string, next: string) {
  const u = currentUserRecord();
  if (u.passwordHash !== demoHash(current, u.email)) throw new AppError('Your current password is incorrect.', 'unauthorized');
  const err = validatePassword(next);
  if (err) throw new AppError(err);
  await simulateNetwork();
  updateUserRecord(u.id, { passwordHash: demoHash(next, u.email) });
}

/** Wipe scores, lessons, tasks, tests and streaks, and return to N5. Settings and account are kept. */
export function resetProgress(): User {
  const u = currentUserRecord();
  resetUserData(u.id);
  return toUser(updateUserRecord(u.id, { level: 'N5', unlockedLevel: 'N5', testPostponedOn: null }));
}

/** Delete the account and its progress from this browser. The demo account is recreated with a clean slate. */
export function deleteAccount() {
  const u = currentUserRecord();
  deleteUserData(u.id);
  saveUsers(loadUsers().filter((x) => x.id !== u.id));
  clearSession();
  ensureDemoUser();
}
