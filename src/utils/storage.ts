/**
 * Browser persistence for LeJa. There is no backend or database: everything lives in
 * LocalStorage (or SessionStorage for a "don't remember me" login), with an in-memory
 * fallback when the browser blocks storage (e.g. some private windows).
 *
 * Keys:
 *   leja:users          demo accounts (UserRecord[])
 *   leja:session        id of the logged-in user (LocalStorage or SessionStorage)
 *   leja:data:<userId>  that user's progress (UserData)
 */
import type { PublicQuestion, Mode, Settings, TestKind, TestResult, TaskKey, User, WordProgress } from '../types';
import { DEFAULT_SETTINGS } from '../types';
import type { CategoryId, Level } from '../data/vocabulary';
import { AppError } from './errors';

// ---------- record shapes ----------
export interface UserRecord {
  id: string;
  email: string;
  name: string;
  /** Demo-only obfuscation of the password — NOT secure hashing. */
  passwordHash: string;
  level: Level;
  unlockedLevel: Level;
  onboarded: boolean;
  settings: Settings;
  demo: boolean;
  createdAt: string;
  testPostponedOn: string | null;
}

export interface PointEntry {
  amount: number;
  source: string;
  /** Together with source, identifies the reward so it can only be claimed once. */
  ref: string;
  date: string;
}

/** Hidden part of a question (the expected answer). */
export interface PrivateData {
  wordId: string;
  mode: Mode;
  expected: string;
  hidden?: number[];
  options?: string[];
}

export interface QuestionRecord {
  id: string;
  activity: string;
  mode: Mode;
  wordId: string;
  pub: PublicQuestion;
  priv: PrivateData;
  taskRunId: string | null;
  status: 'open' | 'correct' | 'wrong';
  attempts: number;
  points: number;
  score: number;
  date: string;
  createdAt: number;
}

export interface WordProgressRecord extends Omit<WordProgress, 'wordId'> {
  lessonDone: boolean;
}

export interface LessonRecord {
  id: string;
  category: CategoryId;
  level: Level;
  wordIds: string[];
  newWords: number;
  points: number;
  date: string;
  completedAt: string;
}

export interface TaskRunRecord {
  id: string;
  taskKey: TaskKey;
  date: string;
  startedAt: string;
  finishedAt: string | null;
  total: number;
  answered: number;
  correct: number;
  incorrect: number;
  score: number;
  maxScore: number;
  points: number;
  completed: boolean;
}

export interface TestRecord {
  id: string;
  kind: TestKind;
  level: Level;
  questions: { pub: PublicQuestion; priv: PrivateData }[];
  answers: Record<string, string>;
  durationSec: number;
  taskRunId: string | null;
  startedAt: string;
  submittedAt: string | null;
  total: number;
  correct: number;
  score: number;
  passed: boolean;
  timeTakenSec: number;
  result: TestResult | null;
}

export interface UserData {
  version: 1;
  points: PointEntry[];
  activityDays: string[];
  questions: QuestionRecord[];
  /** Running totals, so accuracy survives pruning of old questions/tests. */
  practiceAnswered: number;
  practiceCorrect: number;
  testAnswered: number;
  testCorrect: number;
  wordProgress: Record<string, WordProgressRecord>;
  lessons: LessonRecord[];
  taskRuns: TaskRunRecord[];
  tests: TestRecord[];
}

export function emptyUserData(): UserData {
  return {
    version: 1,
    points: [],
    activityDays: [],
    questions: [],
    practiceAnswered: 0,
    practiceCorrect: 0,
    testAnswered: 0,
    testCorrect: 0,
    wordProgress: {},
    lessons: [],
    taskRuns: [],
    tests: [],
  };
}

// ---------- low-level storage with fallback ----------
const memory = new Map<string, string>();

function probe(store: () => Storage): Storage | null {
  try {
    const s = store();
    s.setItem('leja:probe', '1');
    s.removeItem('leja:probe');
    return s;
  } catch {
    return null;
  }
}
const local = typeof window !== 'undefined' ? probe(() => window.localStorage) : null;
const session = typeof window !== 'undefined' ? probe(() => window.sessionStorage) : null;

/** False when the browser blocks storage; progress then lasts only until the tab closes. */
export const storageAvailable = !!local;

function read(key: string, store: Storage | null = local): string | null {
  try {
    return store ? store.getItem(key) : memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

function write(key: string, value: string, store: Storage | null = local) {
  memory.set(key, value);
  try {
    store?.setItem(key, value);
  } catch (err) {
    // Quota exceeded: keep working from memory for this tab.
    console.warn('[leja] could not save to storage:', (err as Error).message);
  }
}

function remove(key: string, store: Storage | null = local) {
  memory.delete(key);
  try {
    store?.removeItem(key);
  } catch {
    /* ignore */
  }
}

function readJson<T>(key: string, fallback: T, store: Storage | null = local): T {
  const raw = read(key, store);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Fired on window whenever progress or account data changes. */
export const CHANGE_EVENT = 'leja:change';
function notify() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CHANGE_EVENT));
}

// ---------- helpers ----------
export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** YYYY-MM-DD in the learner's local time, so "today" matches their day. */
export function localDate(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// ---------- users ----------
const USERS_KEY = 'leja:users';
const SESSION_KEY = 'leja:session';

export function loadUsers(): UserRecord[] {
  return readJson<UserRecord[]>(USERS_KEY, []);
}

export function saveUsers(users: UserRecord[]) {
  write(USERS_KEY, JSON.stringify(users));
  notify();
}

export function toUser(r: UserRecord): User {
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    level: r.level,
    unlockedLevel: r.unlockedLevel,
    onboarded: r.onboarded,
    settings: { ...DEFAULT_SETTINGS, ...r.settings },
    demo: r.demo,
    createdAt: r.createdAt,
  };
}

export function getSessionUserId(): string | null {
  return read(SESSION_KEY, session) ?? read(SESSION_KEY, local);
}

export function setSessionUserId(id: string, remember: boolean) {
  clearSession();
  write(SESSION_KEY, id, remember ? local : session);
}

export function clearSession() {
  remove(SESSION_KEY, local);
  remove(SESSION_KEY, session);
}

/** The logged-in user's record, or an error if nobody is logged in. */
export function currentUserRecord(): UserRecord {
  const id = getSessionUserId();
  const rec = id ? loadUsers().find((u) => u.id === id) : undefined;
  if (!rec) throw new AppError('Please log in to continue.', 'unauthorized');
  return rec;
}

export function currentUser(): User {
  return toUser(currentUserRecord());
}

export function updateUserRecord(id: string, patch: Partial<UserRecord>): UserRecord {
  const users = loadUsers();
  const i = users.findIndex((u) => u.id === id);
  if (i < 0) throw new AppError('Account not found.', 'not-found');
  users[i] = { ...users[i], ...patch };
  saveUsers(users);
  return users[i];
}

// ---------- per-user progress ----------
const cache = new Map<string, UserData>();
const dataKey = (userId: string) => `leja:data:${userId}`;

export function loadUserData(userId: string): UserData {
  let d = cache.get(userId);
  if (!d) {
    d = { ...emptyUserData(), ...readJson<Partial<UserData>>(dataKey(userId), {}) } as UserData;
    cache.set(userId, d);
  }
  return d;
}

/**
 * Run a change against the current user's data and persist it. The change runs on a copy,
 * so if it throws (e.g. a validation error) nothing is half-saved.
 */
export function mutate<T>(fn: (data: UserData, user: Readonly<UserRecord>) => T): T {
  const user = currentUserRecord();
  const draft = JSON.parse(JSON.stringify(loadUserData(user.id))) as UserData;
  const out = fn(draft, user);
  prune(draft);
  cache.set(user.id, draft);
  write(dataKey(user.id), JSON.stringify(draft));
  notify();
  return out;
}

/** Read-only access to the current user's data. */
export function view<T>(fn: (data: Readonly<UserData>, user: Readonly<UserRecord>) => T): T {
  const user = currentUserRecord();
  return fn(loadUserData(user.id), user);
}

export function resetUserData(userId: string) {
  cache.set(userId, emptyUserData());
  remove(dataKey(userId));
  notify();
}

export function deleteUserData(userId: string) {
  cache.delete(userId);
  remove(dataKey(userId));
}

/** Keep storage small: drop old answered questions and old tests, and fold old point entries into daily totals. */
function prune(d: UserData) {
  const activeRuns = new Set(d.taskRuns.filter((r) => !r.finishedAt).map((r) => r.id));
  const answered = d.questions.filter((q) => q.status !== 'open' && !(q.taskRunId && activeRuns.has(q.taskRunId)));
  if (answered.length > 200) {
    const drop = new Set(answered.slice(0, answered.length - 200).map((q) => q.id));
    d.questions = d.questions.filter((q) => !drop.has(q.id));
  }
  // Open questions nobody answered within a day are abandoned.
  const dayAgo = Date.now() - 86_400_000;
  d.questions = d.questions.filter((q) => q.status !== 'open' || q.createdAt > dayAgo || (q.taskRunId && activeRuns.has(q.taskRunId)));

  const submitted = d.tests.filter((t) => t.submittedAt);
  if (submitted.length > 30) {
    const drop = new Set(submitted.slice(0, submitted.length - 30).map((t) => t.id));
    d.tests = d.tests.filter((t) => !drop.has(t.id));
  }
  if (d.taskRuns.length > 300) d.taskRuns = d.taskRuns.slice(-300);
  if (d.lessons.length > 500) d.lessons = d.lessons.slice(-500);

  const cutoff = shiftDate(localDate(), -30);
  if (d.points.some((p) => p.date < cutoff && !p.ref.startsWith('daily:'))) {
    const folded = new Map<string, PointEntry>();
    const keep: PointEntry[] = [];
    for (const p of d.points) {
      if (p.date >= cutoff || p.ref.startsWith('daily:')) {
        keep.push(p);
        continue;
      }
      const key = `${p.date}:${p.source}`;
      const f = folded.get(key) ?? { amount: 0, source: p.source, ref: `daily:${key}`, date: p.date };
      f.amount += p.amount;
      folded.set(key, f);
    }
    d.points = [...folded.values(), ...keep];
  }
}
