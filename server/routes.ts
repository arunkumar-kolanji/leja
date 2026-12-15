import { Router, type Request, type Response, type NextFunction } from 'express';
import { db, type Row } from './db';
import {
  HttpError, clearSession, createSession, getUserRow, hashPassword, rateLimit, requireAuth, toUser, verifyPassword, optionalUser,
} from './auth';
import { award, getStats, localDate, recordWordResult, totals, touchActivity } from './progress';
import {
  MODES_BY_ACTIVITY, buildQuestion, gradeAnswer, isValidCategory, isValidLevel, loadQuestion, newId, pickWords, shuffle, solutionFor,
} from './questions';
import { handwriting, sanitizeStrokes, type Stroke } from './handwriting';
import { assertRunAcceptsQuestion, completeRun, loadRun, maxScoreFor, refreshPracticeRun, startRun, summarizeRun, taskDef, taskHistory, taskStatuses } from './tasks';
import { activeTest, createTest, getSession, saveAnswers, submitTest, testHistory } from './tests';
import { pronunciationScore, kataToHira, normalizeJa } from '../shared/japanese';
import { WORDS, getWord, levelIndex, wordsAt, type CategoryId, type Level } from '../shared/vocab';
import {
  DEFAULT_SETTINGS, POINTS, type AnswerResult, type Difficulty, type HandwritingCell, type HandwritingResult, type LessonSummary,
  type Mode, type Settings, type User,
} from '../shared/types';

export const api = Router();

type Handler = (req: Request, res: Response) => unknown | Promise<unknown>;
const h = (fn: Handler) => (req: Request, res: Response, next: NextFunction) =>
  Promise.resolve(fn(req, res))
    .then((out) => {
      if (!res.headersSent) res.json(out ?? { ok: true });
    })
    .catch(next);

// ---------- input helpers ----------
function str(v: unknown, field: string, { min = 0, max = 200 } = {}): string {
  if (typeof v !== 'string') throw new HttpError(400, `${field} is required.`);
  const s = v.trim();
  if (s.length < min) throw new HttpError(400, `${field} must be at least ${min} characters.`);
  if (s.length > max) throw new HttpError(400, `${field} must be at most ${max} characters.`);
  return s;
}
const user = (req: Request) => req.user as User;
function freshUser(req: Request): User {
  return toUser(getUserRow(user(req).id)!);
}
function validTimezone(tz: unknown): string {
  if (typeof tz !== 'string' || tz.length > 64) return 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return 'UTC';
  }
}
const DIFFICULTIES: Difficulty[] = ['beginner', 'intermediate', 'advanced'];

function cleanSettings(input: unknown, current: Settings): Settings {
  const s = { ...current };
  if (!input || typeof input !== 'object') return s;
  const i = input as Record<string, unknown>;
  for (const k of ['showRomaji', 'showEnglish', 'playAudio', 'autoPlay', 'romajiInput'] as const) if (typeof i[k] === 'boolean') s[k] = i[k] as boolean;
  if (typeof i.difficulty === 'string' && DIFFICULTIES.includes(i.difficulty as Difficulty)) s.difficulty = i.difficulty as Difficulty;
  if (typeof i.wordsPerLesson === 'number') s.wordsPerLesson = Math.min(20, Math.max(5, Math.round(i.wordsPerLesson)));
  if (typeof i.dailyTarget === 'number') s.dailyTarget = Math.min(1000, Math.max(20, Math.round(i.dailyTarget / 10) * 10));
  if (typeof i.speechRate === 'number') s.speechRate = Math.min(1.2, Math.max(0.5, i.speechRate));
  return s;
}

// ---------- auth ----------
api.post('/auth/register', h((req, res) => {
  rateLimit(`register:${req.ip}`, 10, 60 * 60_000);
  const name = str(req.body?.name, 'Name', { min: 1, max: 60 });
  const email = str(req.body?.email, 'Email', { max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  const password = str(req.body?.password, 'Password', { min: 8, max: 200 });
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw new HttpError(409, 'An account with this email already exists. Try logging in.');
  const info = db
    .prepare('INSERT INTO users (email, name, password_hash, settings, timezone) VALUES (?, ?, ?, ?, ?)')
    .run(email, name, hashPassword(password), JSON.stringify(DEFAULT_SETTINGS), validTimezone(req.body?.timezone));
  createSession(res, Number(info.lastInsertRowid));
  return { user: toUser(getUserRow(Number(info.lastInsertRowid))!) };
}));

api.post('/auth/login', h((req, res) => {
  rateLimit(`login:${req.ip}`, 20, 15 * 60_000);
  const email = str(req.body?.email, 'Email').toLowerCase();
  const password = str(req.body?.password, 'Password');
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as Row | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) throw new HttpError(401, 'Incorrect email or password.');
  const tz = validTimezone(req.body?.timezone);
  if (tz !== 'UTC' && tz !== row.timezone) db.prepare('UPDATE users SET timezone = ? WHERE id = ?').run(tz, row.id);
  createSession(res, row.id);
  return { user: toUser(getUserRow(row.id)!) };
}));

api.post('/auth/logout', h((_req, res) => {
  clearSession(res);
  return { ok: true };
}));

api.get('/auth/me', h((req) => ({ user: optionalUser(req) })));

// Everything below requires a session.
api.use(requireAuth);

// ---------- profile ----------
api.patch('/me', h((req) => {
  const u = user(req);
  const b = req.body ?? {};
  const name = b.name !== undefined ? str(b.name, 'Name', { min: 1, max: 60 }) : u.name;
  const settings = cleanSettings(b.settings, u.settings);
  const timezone = b.timezone !== undefined ? validTimezone(b.timezone) : u.timezone;
  const onboarded = typeof b.onboarded === 'boolean' ? b.onboarded : u.onboarded;
  let level = u.level;
  if (b.level !== undefined) {
    if (typeof b.level !== 'string' || !isValidLevel(b.level)) throw new HttpError(400, 'Invalid level.');
    if (levelIndex(b.level) > levelIndex(u.unlockedLevel)) throw new HttpError(403, `${b.level} is locked. Pass the ${u.unlockedLevel} level test (or the placement check) to unlock it.`);
    level = b.level;
  }
  db.prepare('UPDATE users SET name = ?, settings = ?, timezone = ?, onboarded = ?, level = ? WHERE id = ?').run(
    name, JSON.stringify(settings), timezone, onboarded ? 1 : 0, level, u.id,
  );
  return { user: freshUser(req) };
}));

api.post('/me/password', h((req) => {
  const row = getUserRow(user(req).id)!;
  const current = str(req.body?.current, 'Current password');
  const next = str(req.body?.next, 'New password', { min: 8, max: 200 });
  if (!verifyPassword(current, row.password_hash)) throw new HttpError(401, 'Your current password is incorrect.');
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), row.id);
  return { ok: true };
}));

api.get('/stats', h((req) => getStats(user(req))));

api.get('/history', h((req) => {
  const u = user(req);
  const lessons = (db
    .prepare('SELECT id, category, level, word_ids, new_words, points, completed_at FROM lessons WHERE user_id = ? ORDER BY completed_at DESC LIMIT 30')
    .all(u.id) as Row[]).map((r) => ({ ...r, word_count: JSON.parse(r.word_ids).length, word_ids: undefined }));
  return { lessons, tasks: taskHistory(u), tests: testHistory(u) };
}));

// ---------- practice questions (Speak / Spell / Write) ----------
api.post('/practice/question', h((req) => {
  const u = user(req);
  rateLimit(`q:${u.id}`, 90, 60_000);
  const activity = str(req.body?.activity, 'activity');
  const allowed = MODES_BY_ACTIVITY[activity];
  if (!allowed) throw new HttpError(400, 'Unknown activity.');
  let mode = (req.body?.mode ?? 'mixed') as Mode | 'mixed';
  if (mode !== 'mixed' && !allowed.includes(mode)) throw new HttpError(400, 'Invalid mode for this activity.');
  const difficulty: Difficulty = DIFFICULTIES.includes(req.body?.difficulty) ? req.body.difficulty : u.settings.difficulty;
  const cats = Array.isArray(req.body?.categories) ? (req.body.categories as string[]).filter(isValidCategory) : undefined;
  const taskRunId = typeof req.body?.taskRunId === 'string' ? req.body.taskRunId : null;
  if (taskRunId) {
    // Resuming a task (e.g. after a reload): hand back the unanswered question instead of issuing a new one.
    const open = db.prepare("SELECT public FROM questions WHERE task_run_id = ? AND status = 'open' AND user_id = ?").get(taskRunId, u.id) as Row | undefined;
    if (open) return JSON.parse(open.public);
    assertRunAcceptsQuestion(u, taskRunId, activity);
  }

  if (mode === 'mixed') {
    const mixable = allowed.filter((m) => m !== 'say' && m !== 'listen');
    mode = mixable[Math.floor(Math.random() * mixable.length)];
  }
  const [word] = pickWords(u, { count: 1, mode, difficulty, categories: cats?.length ? cats : undefined, activity });
  if (!word) throw new HttpError(404, 'No words available for these settings. Try another category or difficulty.');
  const { pub, priv } = buildQuestion(word, mode, difficulty, u.settings.showRomaji);
  const id = newId();
  const question = { ...pub, id };
  db.prepare(
    'INSERT INTO questions (id, user_id, activity, mode, word_id, public, private, task_run_id, local_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(id, u.id, activity, mode, word.id, JSON.stringify(question), JSON.stringify(priv), taskRunId, localDate(u.timezone));
  return question;
}));

function finishQuestion(u: User, q: Row, activity: string, correct: boolean, score: number, wordId: string) {
  const first = q.status === 'open';
  let points = 0;
  if (first) {
    points = correct || score > 0 ? award(u, score, activity, q.id) : 0;
    db.prepare("UPDATE questions SET status = ?, attempts = attempts + 1, score = ?, points = ?, answered_at = datetime('now') WHERE id = ?").run(
      correct ? 'correct' : 'wrong', score, points, q.id,
    );
    recordWordResult(u.id, wordId, correct);
    if (q.task_run_id) refreshPracticeRun(q.task_run_id);
  } else {
    db.prepare('UPDATE questions SET attempts = attempts + 1 WHERE id = ?').run(q.id);
    touchActivity(u);
  }
  return { first, points };
}

api.post('/practice/answer', h((req): AnswerResult => {
  const u = user(req);
  rateLimit(`a:${u.id}`, 120, 60_000);
  const loaded = loadQuestion(u.id, str(req.body?.questionId, 'questionId'));
  if (!loaded) throw new HttpError(404, 'Question not found.');
  const { row, word, priv } = loaded;
  if (row.attempts >= 10) throw new HttpError(429, 'Too many attempts on this question — move on to the next one.');
  if (priv.mode === 'write') throw new HttpError(400, 'Handwriting answers are submitted to /practice/write.');

  let correct: boolean;
  let explanation: string | undefined;
  let note: string | undefined;
  let pronunciation: AnswerResult['pronunciation'];
  const max = row.activity === 'speak' && priv.mode !== 'say' ? POINTS.speakTyped : maxScoreFor(priv.mode);

  if (priv.mode === 'say') {
    const transcripts = Array.isArray(req.body?.transcripts)
      ? (req.body.transcripts as unknown[]).filter((t): t is string => typeof t === 'string').slice(0, 10).map((t) => t.slice(0, 100))
      : [];
    if (!transcripts.length) throw new HttpError(400, "We didn't hear anything. Check your microphone and try again.");
    const result = pronunciationScore(transcripts, word);
    pronunciation = { score: Math.round(result.score * 100), heard: result.heard };
    correct = result.score >= 0.75;
    explanation = correct
      ? undefined
      : `We heard 「${result.heard}」. Listen to the model pronunciation and try saying 「${word.kana}」 (${word.romaji}) again, slowly and clearly.`;
  } else {
    const answer = typeof req.body?.answer === 'string' ? req.body.answer.slice(0, 200) : '';
    const res = gradeAnswer(word, priv, answer);
    correct = res.correct;
    explanation = res.explanation;
    note = res.note;
  }
  const { first, points } = finishQuestion(u, row, row.activity, correct, correct ? max : 0, word.id);
  return { correct, firstAttempt: first, points, explanation, note, pronunciation, solution: solutionFor(word, priv), totals: totals(u) };
}));

// Shapes that the recogniser can't tell apart between hiragana and katakana.
const LOOKALIKE = new Set(['へ', 'べ', 'ぺ', 'り', 'か', 'も', 'せ', 'き']);
const NON_JAPANESE = /^[\x00-\x7f]+$/;

api.post('/practice/write', h(async (req): Promise<HandwritingResult> => {
  const u = user(req);
  rateLimit(`w:${u.id}`, 40, 60_000);
  const loaded = loadQuestion(u.id, str(req.body?.questionId, 'questionId'));
  if (!loaded || loaded.priv.mode !== 'write') throw new HttpError(404, 'Handwriting question not found.');
  const { row, word, priv } = loaded;
  const target = [...priv.expected];
  const width = Math.min(4000, Math.max(50, Number(req.body?.cellWidth) || 300));
  const height = Math.min(4000, Math.max(50, Number(req.body?.cellHeight) || 300));
  const rawCells = Array.isArray(req.body?.cells) ? req.body.cells : null;
  if (!rawCells || rawCells.length !== target.length) throw new HttpError(400, `Expected ${target.length} character cell(s).`);
  const cells: Stroke[][] = rawCells.map((c: unknown) => sanitizeStrokes(c));
  if (cells.every((c) => c.length === 0)) throw new HttpError(400, 'The canvas is empty — write your answer first.');

  // One request per cell, plus the whole word laid out left-to-right as a cross-check.
  const whole = cells.flatMap((strokes, i) => strokes.map(([xs, ys, ts]) => [xs.map((x) => x + i * width), ys, ts] as Stroke));
  const requests = cells.filter((strokes) => strokes.length > 0).map((strokes) => ({ strokes, width, height }));
  const results = await handwriting.recognize([...requests, { strokes: whole, width: width * target.length, height }]);
  const wholeCandidates = (results[results.length - 1] ?? []).map(normalizeJa);
  let r = 0;
  const perCell = cells.map((strokes) => (strokes.length ? results[r++] ?? [] : null));

  const wholeMatch = wholeCandidates.slice(0, 5).includes(priv.expected);
  const cellResults: HandwritingCell[] = target.map((expected, i) => {
    const candidates = perCell[i];
    if (candidates === null) return { index: i, expected, recognized: null, candidates: [], status: 'missing' };
    const top = candidates.slice(0, 10);
    const jaTop = top.filter((c) => !NON_JAPANESE.test(c));
    const accepted =
      wholeMatch ||
      top.slice(0, 5).includes(expected) ||
      (LOOKALIKE.has(kataToHira(expected)) && top.slice(0, 5).some((c) => kataToHira(c) === kataToHira(expected)));
    if (accepted) return { index: i, expected, recognized: expected, candidates: top.slice(0, 5), status: 'correct' };
    if (!jaTop.length) return { index: i, expected, recognized: top[0] ?? null, candidates: top.slice(0, 5), status: 'uncertain' };
    return { index: i, expected, recognized: jaTop[0], candidates: top.slice(0, 5), status: 'incorrect' };
  });

  const correctCells = cellResults.filter((c) => c.status === 'correct').length;
  const uncertain = cellResults.filter((c) => c.status === 'uncertain').length;
  const wrong = cellResults.filter((c) => c.status === 'incorrect' || c.status === 'missing').length;
  const recognized = cellResults.map((c) => (c.status === 'correct' ? c.expected : c.recognized ?? '・')).join('');
  const accuracy = Math.round((correctCells / target.length) * 100);
  const solution = solutionFor(word, priv);

  // If the recogniser couldn't read a character, ask for a rewrite instead of marking it wrong.
  if (uncertain > 0 && wrong === 0) {
    touchActivity(u);
    return {
      status: 'uncertain', message: "We couldn't read some of your characters clearly. Please rewrite the highlighted box(es) a little larger and neater.",
      recognized, cells: cellResults, accuracy, score: 0, maxScore: POINTS.write, points: 0, correct: false,
      firstAttempt: row.status === 'open', solution, totals: totals(u),
    };
  }
  const correct = correctCells === target.length;
  const score = Math.round((POINTS.write * correctCells) / target.length);
  const { first, points } = finishQuestion(u, row, 'write', correct, score, word.id);
  const message = correct
    ? 'Beautiful handwriting! Every character was recognised.'
    : `${correctCells}/${target.length} characters recognised correctly. Check the highlighted characters, then try writing them again.`;
  return { status: 'graded', message, recognized, cells: cellResults, accuracy, score, maxScore: POINTS.write, points, correct, firstAttempt: first, solution, totals: totals(u) };
}));

// ---------- lessons (Learn) ----------
api.get('/words/progress', h((req) => {
  const rows = db.prepare('SELECT word_id, status, views, correct, incorrect FROM word_progress WHERE user_id = ?').all(user(req).id) as Row[];
  return rows.map((r) => ({ wordId: r.word_id, status: r.status, views: r.views, correct: r.correct, incorrect: r.incorrect }));
}));

api.get('/lessons/next', h((req) => {
  const u = user(req);
  const category = String(req.query.category ?? '');
  const level = String(req.query.level ?? u.level);
  if (!isValidCategory(category)) throw new HttpError(400, 'Unknown category.');
  if (!isValidLevel(level)) throw new HttpError(400, 'Unknown level.');
  if (levelIndex(level) > levelIndex(u.unlockedLevel)) throw new HttpError(403, `${level} is locked.`);
  const size = Math.min(20, Math.max(3, Number(req.query.size) || u.settings.wordsPerLesson));
  const all = wordsAt(level as Level, category as CategoryId);
  if (!all.length) return { words: [], review: false };
  const progress = new Map((db.prepare('SELECT word_id, status, lesson_done FROM word_progress WHERE user_id = ?').all(u.id) as Row[]).map((r) => [r.word_id, r]));
  const fresh = all.filter((w) => !progress.get(w.id)?.lesson_done);
  const difficult = all.filter((w) => progress.get(w.id)?.status === 'difficult');
  const rest = shuffle(all.filter((w) => !fresh.includes(w) && !difficult.includes(w)));
  const ordered = [...fresh, ...shuffle(difficult.filter((w) => !fresh.includes(w))), ...rest];
  return { words: ordered.slice(0, size), review: fresh.length === 0 };
}));

api.post('/lessons/view', h((req) => {
  const u = user(req);
  const w = getWord(str(req.body?.wordId, 'wordId'));
  if (!w) throw new HttpError(404, 'Unknown word.');
  db.prepare(
    `INSERT INTO word_progress (user_id, word_id, views) VALUES (?, ?, 1)
     ON CONFLICT(user_id, word_id) DO UPDATE SET views = views + 1, updated_at = datetime('now')`,
  ).run(u.id, w.id);
  touchActivity(u);
  return { ok: true };
}));

api.post('/lessons/mark', h((req) => {
  const u = user(req);
  const w = getWord(str(req.body?.wordId, 'wordId'));
  const status = req.body?.status;
  if (!w) throw new HttpError(404, 'Unknown word.');
  if (!['seen', 'learned', 'difficult'].includes(status)) throw new HttpError(400, 'Invalid status.');
  db.prepare(
    `INSERT INTO word_progress (user_id, word_id, status) VALUES (?, ?, ?)
     ON CONFLICT(user_id, word_id) DO UPDATE SET status = excluded.status, updated_at = datetime('now')`,
  ).run(u.id, w.id, status);
  return { ok: true };
}));

api.post('/lessons/complete', h((req): LessonSummary => {
  const u = user(req);
  const ids: unknown = req.body?.wordIds;
  if (!Array.isArray(ids) || ids.length < 3 || ids.length > 20) throw new HttpError(400, 'A lesson has 3–20 words.');
  const words = [...new Set(ids.filter((x): x is string => typeof x === 'string'))].map(getWord);
  if (words.some((w) => !w)) throw new HttpError(400, 'Unknown word in lesson.');
  const list = words as NonNullable<(typeof words)[number]>[];
  const cat = list[0].cat;
  const level = list[0].level;
  if (list.some((w) => w.cat !== cat || w.level !== level)) throw new HttpError(400, 'Lesson words must share a category and level.');
  if (levelIndex(level) > levelIndex(u.unlockedLevel)) throw new HttpError(403, 'That level is locked.');

  const progress = new Map((db.prepare('SELECT word_id, views, lesson_done FROM word_progress WHERE user_id = ?').all(u.id) as Row[]).map((r) => [r.word_id, r]));
  if (list.some((w) => !progress.get(w.id)?.views)) throw new HttpError(400, 'View every card in the lesson before completing it.');
  const newWords = list.filter((w) => !progress.get(w.id)?.lesson_done).length;

  const info = db
    .prepare('INSERT INTO lessons (user_id, category, level, word_ids, new_words, points, local_date) VALUES (?, ?, ?, ?, ?, 0, ?)')
    .run(u.id, cat, level, JSON.stringify(list.map((w) => w.id)), newWords, localDate(u.timezone));
  const mark = db.prepare('UPDATE word_progress SET lesson_done = 1 WHERE user_id = ? AND word_id = ?');
  for (const w of list) mark.run(u.id, w.id);

  // Lesson points only when at least half the words are new — reviewing is encouraged but not farmable.
  let lessonPoints = 0;
  if (newWords >= Math.ceil(list.length / 2)) lessonPoints = award(u, POINTS.lesson, 'lesson', `lesson:${info.lastInsertRowid}`);
  db.prepare('UPDATE lessons SET points = ? WHERE id = ?').run(lessonPoints, info.lastInsertRowid);

  let task = null;
  const runId = typeof req.body?.taskRunId === 'string' ? req.body.taskRunId : null;
  if (runId) {
    const run = loadRun(u, runId);
    if (run.task_key === 'learn' && !run.finished_at) {
      const n = Math.min(list.length, run.total);
      task = completeRun(u, run, { answered: n, correct: n, score: n, maxScore: run.total, points: lessonPoints });
    }
  }
  touchActivity(u);
  return {
    lessonPoints,
    newWords,
    message: lessonPoints ? 'Great Job! Lesson complete.' : 'Review complete — keep practicing!',
    testAvailable: true,
    task,
    totals: totals(u),
  };
}));

// ---------- tasks ----------
api.get('/tasks', h((req) => {
  const u = user(req);
  const stats = getStats(u);
  return {
    tasks: taskStatuses(u),
    today: localDate(u.timezone),
    todayPoints: stats.todayPoints,
    totalPoints: stats.totalPoints,
    dailyTarget: u.settings.dailyTarget,
    streak: stats.streak,
    history: taskHistory(u),
  };
}));

api.post('/tasks/:key/start', h((req) => {
  const u = user(req);
  const def = taskDef(String(req.params.key));
  const run = startRun(u, def.key);
  let testId: string | undefined;
  if (def.key === 'quiz') testId = createTest(u, { kind: 'quiz', taskRunId: run.id }).id;
  return { run: summarizeRun(run), testId };
}));

api.get('/tasks/runs/:id', h((req) => {
  const run = loadRun(user(req), String(req.params.id));
  return summarizeRun(run.finished_at ? run : refreshPracticeRun(run.id));
}));

api.post('/tasks/runs/:id/finish', h((req) => {
  const u = user(req);
  const run = loadRun(u, String(req.params.id));
  if (run.task_key === 'learn' || run.task_key === 'quiz') throw new HttpError(400, 'This task finishes automatically when you complete it.');
  return completeRun(u, run);
}));

// ---------- tests ----------
api.get('/tests/overview', h((req) => {
  const u = user(req);
  return { readiness: getStats(u).levelReadiness, active: activeTest(u), history: testHistory(u), level: u.unlockedLevel };
}));

api.post('/tests', h((req) => {
  const u = user(req);
  rateLimit(`t:${u.id}`, 30, 60 * 60_000);
  const kind = req.body?.kind;
  if (!['level', 'lesson', 'placement'].includes(kind)) throw new HttpError(400, 'Invalid test type.');
  const level = typeof req.body?.level === 'string' && isValidLevel(req.body.level) ? (req.body.level as Level) : undefined;
  const wordIds = Array.isArray(req.body?.wordIds) ? (req.body.wordIds as unknown[]).filter((x): x is string => typeof x === 'string').slice(0, 20) : undefined;
  return createTest(u, { kind, level, questions: Number(req.body?.questions) || 20, wordIds });
}));

api.post('/tests/postpone', h((req) => {
  const u = user(req);
  db.prepare('UPDATE users SET test_postponed_on = ? WHERE id = ?').run(localDate(u.timezone), u.id);
  return { ok: true };
}));

api.get('/tests/:id', h((req) => getSession(user(req), String(req.params.id))));
api.put('/tests/:id/answers', h((req) => saveAnswers(user(req), String(req.params.id), req.body?.answers)));
api.post('/tests/:id/submit', h((req) => submitTest(freshUser(req), String(req.params.id), req.body?.answers)));

// ---------- vocabulary meta ----------
api.get('/vocab/summary', h(() => {
  const counts: Record<string, number> = {};
  for (const w of WORDS) counts[`${w.cat}:${w.level}`] = (counts[`${w.cat}:${w.level}`] ?? 0) + 1;
  return { counts, total: WORDS.length };
}));
