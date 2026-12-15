import { db, type Row } from './db';
import { HttpError } from './auth';
import { award, localDate, recordWordResult } from './progress';
import { buildQuestion, gradeAnswer, modeFits, newId, pickWords, shuffle, solutionFor, type PrivateData } from './questions';
import { completeRun, loadRun } from './tasks';
import { getWord, levelIndex, LEVELS, WORDS, categoryOf, type Level, type Word } from '../shared/vocab';
import {
  PASS_PERCENT, POINTS, TEST_LENGTHS, type Mode, type PublicQuestion, type TestKind, type TestResult, type TestSession, type User,
} from '../shared/types';

const TEST_MODES: Mode[] = ['ja2en', 'en2ja', 'romaji2ja', 'mc', 'blanks'];
const MODE_LABEL: Record<string, string> = {
  ja2en: 'Japanese → English', en2ja: 'English → Japanese', romaji2ja: 'Romaji → Japanese', mc: 'Multiple choice', blanks: 'Fill in the blanks',
};
const GRACE_SEC = 20;

interface StoredQuestion {
  pub: PublicQuestion;
  priv: PrivateData;
}

function studiedWords(user: User, level: Level): Word[] {
  const ids = (db.prepare('SELECT word_id FROM word_progress WHERE user_id = ?').all(user.id) as Row[]).map((r) => r.word_id);
  return ids.map(getWord).filter((w): w is Word => !!w && w.level === level);
}

function assignModes(words: Word[], modes: Mode[]): { w: Word; mode: Mode }[] {
  return words.map((w, i) => {
    for (let k = 0; k < modes.length; k++) {
      const mode = modes[(i + k) % modes.length];
      if (modeFits(w, mode)) return { w, mode };
    }
    return { w, mode: 'mc' as Mode };
  });
}

export function createTest(
  user: User,
  opts: { kind: TestKind; questions?: number; level?: Level; wordIds?: string[]; taskRunId?: string },
): TestSession {
  let level: Level = opts.level ?? user.unlockedLevel;
  if (levelIndex(level) > levelIndex(user.unlockedLevel) && opts.kind !== 'placement') {
    throw new HttpError(403, `${level} is locked. Pass the ${user.unlockedLevel} test to unlock it.`);
  }
  let items: { w: Word; mode: Mode }[];
  let durationSec: number;

  if (opts.kind === 'placement') {
    level = 'N5';
    const picks = (['N5', 'N4', 'N3'] as Level[]).flatMap((lv) =>
      shuffle(WORDS.filter((w) => w.level === lv && w.kind === 'word')).slice(0, 4),
    );
    items = picks.map((w) => ({ w, mode: 'mc' as Mode }));
    durationSec = 6 * 60;
  } else if (opts.kind === 'lesson') {
    const words = (opts.wordIds ?? []).map(getWord).filter((w): w is Word => !!w);
    if (words.length < 3) throw new HttpError(400, 'A lesson test needs at least 3 words.');
    if (words.some((w) => levelIndex(w.level) > levelIndex(user.unlockedLevel))) throw new HttpError(403, 'Those words are locked.');
    const n = Math.min(10, Math.max(5, words.length));
    const list = shuffle(words);
    while (list.length < n) list.push(words[list.length % words.length]);
    items = assignModes(list.slice(0, n), shuffle(TEST_MODES));
    level = words[0].level;
    durationSec = n * 30;
  } else if (opts.kind === 'quiz') {
    const run = opts.taskRunId ? loadRun(user, opts.taskRunId) : null;
    if (!run || run.task_key !== 'quiz' || run.finished_at) throw new HttpError(400, 'Start the quiz from the Tasks page.');
    const existing = db.prepare('SELECT id FROM tests WHERE task_run_id = ? AND submitted_at IS NULL').get(run.id) as Row | undefined;
    if (existing) return getSession(user, existing.id) as TestSession;
    const words = pickWords(user, { count: 10, mode: 'mc', difficulty: user.settings.difficulty });
    items = assignModes(words, shuffle(['mc', 'ja2en', 'en2ja', 'mc', 'romaji2ja'] as Mode[]));
    durationSec = 5 * 60;
  } else {
    const len = TEST_LENGTHS.find((t) => t.questions === opts.questions) ?? TEST_LENGTHS[1];
    const atLevel = WORDS.filter((w) => w.level === level);
    const studied = shuffle(studiedWords(user, level));
    const studiedIds = new Set(studied.map((w) => w.id));
    // Tests cover what you've studied first, then the rest of the level's vocabulary.
    let pool = [...studied, ...shuffle(atLevel.filter((w) => !studiedIds.has(w.id)))];
    if (pool.length < len.questions) {
      const lower = WORDS.filter((w) => levelIndex(w.level) < levelIndex(level));
      pool = [...pool, ...shuffle(lower)];
    }
    const list = pool.slice(0, len.questions);
    while (list.length < len.questions) list.push(pool[list.length % pool.length]);
    items = assignModes(shuffle(list), TEST_MODES);
    durationSec = len.minutes * 60;
  }

  const questions: StoredQuestion[] = items.map(({ w, mode }) => {
    const { pub, priv } = buildQuestion(w, mode, user.settings.difficulty, user.settings.showRomaji);
    return { pub: { ...pub, id: newId() }, priv };
  });
  const id = newId();
  db.prepare(
    'INSERT INTO tests (id, user_id, kind, level, questions, duration_sec, task_run_id, started_at, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(id, user.id, opts.kind, level, JSON.stringify(questions), durationSec, opts.taskRunId ?? null, new Date().toISOString(), questions.length);
  return getSession(user, id) as TestSession;
}

function loadTest(user: User, id: string): Row {
  const row = db.prepare('SELECT * FROM tests WHERE id = ? AND user_id = ?').get(id, user.id) as Row | undefined;
  if (!row) throw new HttpError(404, 'Test not found.');
  return row;
}

function deadline(row: Row): number {
  return new Date(row.started_at).getTime() + (row.duration_sec + GRACE_SEC) * 1000;
}

/** Returns the live session, or the result if it's finished (auto-submitting expired tests). */
export function getSession(user: User, id: string): TestSession | { result: TestResult } {
  const row = loadTest(user, id);
  if (row.submitted_at) return { result: JSON.parse(row.result) };
  if (Date.now() > deadline(row)) return { result: submitTest(user, id, JSON.parse(row.answers)) };
  const questions = (JSON.parse(row.questions) as StoredQuestion[]).map((q) => q.pub);
  return {
    id: row.id,
    kind: row.kind,
    level: row.level,
    questions,
    answers: JSON.parse(row.answers),
    durationSec: row.duration_sec,
    startedAt: row.started_at,
    serverNow: new Date().toISOString(),
    submitted: false,
  };
}

function cleanAnswers(row: Row, input: unknown): Record<string, string> {
  const ids = new Set((JSON.parse(row.questions) as StoredQuestion[]).map((q) => q.pub.id));
  const out: Record<string, string> = {};
  if (input && typeof input === 'object') {
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (ids.has(k) && typeof v === 'string') out[k] = v.slice(0, 200);
    }
  }
  return out;
}

export function saveAnswers(user: User, id: string, answers: unknown) {
  const row = loadTest(user, id);
  if (row.submitted_at) throw new HttpError(409, 'This test was already submitted.');
  if (Date.now() > deadline(row)) throw new HttpError(409, 'Time is up for this test.');
  db.prepare('UPDATE tests SET answers = ? WHERE id = ?').run(JSON.stringify(cleanAnswers(row, answers)), id);
}

export function submitTest(user: User, id: string, rawAnswers: unknown): TestResult {
  const row = loadTest(user, id);
  if (row.submitted_at) return JSON.parse(row.result);
  const late = Date.now() > deadline(row);
  // After the deadline only previously autosaved answers count.
  const answers = late ? cleanAnswers(row, JSON.parse(row.answers)) : cleanAnswers(row, rawAnswers);
  const stored = JSON.parse(row.questions) as StoredQuestion[];
  const kind = row.kind as TestKind;
  const today = localDate(user.timezone);

  let correctCount = 0;
  let points = 0;
  const details = stored.map(({ pub, priv }) => {
    const w = getWord(priv.wordId)!;
    const answer = answers[pub.id] ?? '';
    const res = gradeAnswer(w, priv, answer);
    if (res.correct) correctCount++;
    if (kind !== 'placement') recordWordResult(user.id, w.id, res.correct);
    if (res.correct && (kind === 'lesson' || kind === 'quiz')) points += award(user, POINTS.vocab, 'quiz', `${id}:${pub.id}`);
    return { question: pub, answer, correct: res.correct, explanation: res.correct ? res.note : res.explanation, solution: solutionFor(w, priv) };
  });

  const total = stored.length;
  const score = Math.round((correctCount / total) * 100);
  const passed = score >= PASS_PERCENT;
  const timeTakenSec = Math.min(row.duration_sec, Math.round((Date.now() - new Date(row.started_at).getTime()) / 1000));

  // Areas for improvement: categories and question types under the pass mark.
  const groups = new Map<string, { c: number; n: number }>();
  for (const d of details) {
    for (const label of [categoryOf(d.question.category).name, MODE_LABEL[d.question.mode] ?? d.question.mode]) {
      const g = groups.get(label) ?? { c: 0, n: 0 };
      g.n++;
      if (d.correct) g.c++;
      groups.set(label, g);
    }
  }
  const weakAreas = [...groups.entries()]
    .map(([label, g]) => ({ label, accuracy: Math.round((g.c / g.n) * 100), count: g.n }))
    .filter((g) => g.accuracy < PASS_PERCENT)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 5);

  const prev = db
    .prepare(
      `SELECT score, submitted_at FROM tests WHERE user_id = ? AND kind = ? AND level = ? AND submitted_at IS NOT NULL AND id != ?
       ORDER BY submitted_at DESC LIMIT 1`,
    )
    .get(user.id, kind, row.level, id) as Row | undefined;

  let bonus = 0;
  let levelUnlocked: Level | null = null;
  let suggestedLevel: Level | undefined;

  if (kind === 'level' && passed) {
    bonus = award(user, POINTS.testPass, 'test', `pass:${row.level}:${today}`);
    // A full level test (20+ questions) at your highest level unlocks the next level.
    const idx = levelIndex(row.level);
    if (total >= 20 && row.level === user.unlockedLevel && idx < LEVELS.length - 1) {
      levelUnlocked = LEVELS[idx + 1];
      db.prepare('UPDATE users SET unlocked_level = ?, level = ? WHERE id = ?').run(levelUnlocked, levelUnlocked, user.id);
    }
  }
  if (kind === 'placement') {
    // Highest level where the learner got at least 3 of 4 right, climbing from N5.
    suggestedLevel = 'N5';
    for (const lv of ['N5', 'N4', 'N3'] as Level[]) {
      const lvDetails = details.filter((d) => d.question.level === lv);
      const ok = lvDetails.filter((d) => d.correct).length;
      if (ok >= 3) suggestedLevel = lv;
      else break;
    }
    // Placement can raise your starting level (never lowers what you've unlocked).
    if (levelIndex(suggestedLevel) > levelIndex(user.unlockedLevel)) {
      db.prepare('UPDATE users SET unlocked_level = ?, level = ? WHERE id = ?').run(suggestedLevel, suggestedLevel, user.id);
      levelUnlocked = suggestedLevel;
    }
  }

  const result: TestResult = {
    id,
    kind,
    level: row.level,
    total,
    correct: correctCount,
    incorrect: total - correctCount,
    score,
    accuracy: score,
    timeTakenSec,
    passed,
    bonus,
    points: points + bonus,
    submittedAt: new Date().toISOString(),
    details,
    weakAreas,
    previous: prev ? { score: prev.score, submittedAt: prev.submitted_at } : null,
    levelUnlocked,
    suggestedLevel,
    retake: { kind, level: row.level, questions: total, wordIds: kind === 'lesson' ? [...new Set(stored.map((q) => q.priv.wordId))] : undefined },
  };

  db.prepare(
    'UPDATE tests SET answers = ?, submitted_at = ?, correct = ?, score = ?, passed = ?, time_taken_sec = ?, result = ? WHERE id = ?',
  ).run(JSON.stringify(answers), result.submittedAt, correctCount, score, passed ? 1 : 0, timeTakenSec, JSON.stringify(result), id);

  if (kind === 'quiz' && row.task_run_id) {
    const run = loadRun(user, row.task_run_id);
    completeRun(user, run, { answered: total, correct: correctCount, score, maxScore: 100, points });
  }
  return result;
}

export function testHistory(user: User) {
  return (db
    .prepare(
      `SELECT id, kind, level, total, correct, score, passed, time_taken_sec, submitted_at FROM tests
       WHERE user_id = ? AND submitted_at IS NOT NULL ORDER BY submitted_at DESC LIMIT 30`,
    )
    .all(user.id) as Row[]).map((r) => ({
    id: r.id, kind: r.kind, level: r.level, total: r.total, correct: r.correct, score: r.score, passed: !!r.passed,
    timeTakenSec: r.time_taken_sec, submittedAt: r.submitted_at,
  }));
}

export function activeTest(user: User) {
  const rows = db
    .prepare(`SELECT id, kind, level, started_at, duration_sec FROM tests WHERE user_id = ? AND submitted_at IS NULL ORDER BY started_at DESC`)
    .all(user.id) as Row[];
  for (const r of rows) {
    if (Date.now() > deadline(r)) submitTest(user, r.id, {});
    else return { id: r.id, kind: r.kind, level: r.level };
  }
  return null;
}
