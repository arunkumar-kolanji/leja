/**
 * Tests: level tests, lesson tests, the daily vocabulary quiz and the onboarding placement
 * check. Builds questions, enforces the timer, grades, and produces results with weak areas.
 */
import { getWord, levelIndex, LEVELS, WORDS, categoryOf, type Level, type Word } from '../data/vocabulary';
import {
  PASS_PERCENT, POINTS, TEST_LENGTHS, type Mode, type TestKind, type TestResult, type TestSession,
} from '../types';
import {
  currentUserRecord, localDate, mutate, newId, updateUserRecord, view, type TestRecord, type UserData, type UserRecord,
} from './storage';
import { accuracy, award, getStats, recordWordResult, testHistoryOf } from './scoring';
import { buildQuestion, gradeAnswer, modeFits, pickWords, shuffle, solutionFor } from './questionEngine';
import { completeRun, loadRun } from './taskEngine';
import { AppError } from './errors';

const TEST_MODES: Mode[] = ['ja2en', 'en2ja', 'romaji2ja', 'mc', 'blanks'];
const MODE_LABEL: Record<string, string> = {
  ja2en: 'Japanese → English', en2ja: 'English → Japanese', romaji2ja: 'Romaji → Japanese', mc: 'Multiple choice', blanks: 'Fill in the blanks',
};
/** Extra seconds allowed after the timer for the final autosave/submit to land. */
const GRACE_SEC = 20;

export interface CreateTestOptions {
  kind: TestKind;
  questions?: number;
  level?: Level;
  wordIds?: string[];
  taskRunId?: string;
}

function studiedWords(d: UserData, level: Level): Word[] {
  return Object.keys(d.wordProgress)
    .map(getWord)
    .filter((w): w is Word => !!w && w.level === level);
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

function deadline(t: TestRecord): number {
  return new Date(t.startedAt).getTime() + (t.durationSec + GRACE_SEC) * 1000;
}

function toSession(t: TestRecord): TestSession {
  return {
    id: t.id,
    kind: t.kind,
    level: t.level,
    questions: t.questions.map((q) => q.pub),
    answers: t.answers,
    durationSec: t.durationSec,
    startedAt: t.startedAt,
    serverNow: new Date().toISOString(),
    submitted: false,
  };
}

/** Create a test inside an ongoing change (used by tasks). */
export function createTestIn(d: UserData, u: Readonly<UserRecord>, opts: CreateTestOptions): TestSession {
  let level: Level = opts.level ?? u.unlockedLevel;
  if (levelIndex(level) > levelIndex(u.unlockedLevel) && opts.kind !== 'placement') {
    throw new AppError(`${level} is locked. Pass the ${u.unlockedLevel} test to unlock it.`, 'forbidden');
  }
  let items: { w: Word; mode: Mode }[];
  let durationSec: number;

  if (opts.kind === 'placement') {
    level = 'N5';
    const picks = (['N5', 'N4', 'N3'] as Level[]).flatMap((lv) => shuffle(WORDS.filter((w) => w.level === lv && w.kind === 'word')).slice(0, 4));
    items = picks.map((w) => ({ w, mode: 'mc' as Mode }));
    durationSec = 6 * 60;
  } else if (opts.kind === 'lesson') {
    const words = (opts.wordIds ?? []).map(getWord).filter((w): w is Word => !!w);
    if (words.length < 3) throw new AppError('A lesson test needs at least 3 words.');
    if (words.some((w) => levelIndex(w.level) > levelIndex(u.unlockedLevel))) throw new AppError('Those words are locked.', 'forbidden');
    const n = Math.min(10, Math.max(5, words.length));
    const list = shuffle(words);
    while (list.length < n) list.push(words[list.length % words.length]);
    items = assignModes(list.slice(0, n), shuffle(TEST_MODES));
    level = words[0].level;
    durationSec = n * 30;
  } else if (opts.kind === 'quiz') {
    const run = opts.taskRunId ? loadRun(d, opts.taskRunId) : null;
    if (!run || run.taskKey !== 'quiz' || run.finishedAt) throw new AppError('Start the quiz from the Tasks page.');
    const existing = d.tests.find((t) => t.taskRunId === run.id && !t.submittedAt && Date.now() <= deadline(t));
    if (existing) return toSession(existing);
    const words = pickWords(d, u, { count: 10, mode: 'mc', difficulty: u.settings.difficulty });
    items = assignModes(words, shuffle(['mc', 'ja2en', 'en2ja', 'mc', 'romaji2ja'] as Mode[]));
    durationSec = 5 * 60;
  } else {
    const len = TEST_LENGTHS.find((t) => t.questions === opts.questions) ?? TEST_LENGTHS[1];
    const atLevel = WORDS.filter((w) => w.level === level);
    const studied = shuffle(studiedWords(d, level));
    const studiedIds = new Set(studied.map((w) => w.id));
    // Tests cover what you've studied first, then the rest of the level's vocabulary.
    let pool = [...studied, ...shuffle(atLevel.filter((w) => !studiedIds.has(w.id)))];
    if (pool.length < len.questions) pool = [...pool, ...shuffle(WORDS.filter((w) => levelIndex(w.level) < levelIndex(level)))];
    const list = pool.slice(0, len.questions);
    while (list.length < len.questions) list.push(pool[list.length % pool.length]);
    items = assignModes(shuffle(list), TEST_MODES);
    durationSec = len.minutes * 60;
  }

  const record: TestRecord = {
    id: newId(),
    kind: opts.kind,
    level,
    questions: items.map(({ w, mode }) => {
      const { pub, priv } = buildQuestion(w, mode, u.settings.difficulty, u.settings.showRomaji);
      return { pub: { ...pub, id: newId() }, priv };
    }),
    answers: {},
    durationSec,
    taskRunId: opts.taskRunId ?? null,
    startedAt: new Date().toISOString(),
    submittedAt: null,
    total: items.length,
    correct: 0,
    score: 0,
    passed: false,
    timeTakenSec: 0,
    result: null,
  };
  d.tests.push(record);
  return toSession(record);
}

function findTest(d: UserData, id: string): TestRecord {
  const t = d.tests.find((x) => x.id === id);
  if (!t) throw new AppError('Test not found. It may have been removed when progress was reset.', 'not-found');
  return t;
}

function cleanAnswers(t: TestRecord, input: Record<string, string> | undefined): Record<string, string> {
  const ids = new Set(t.questions.map((q) => q.pub.id));
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(input ?? {})) if (ids.has(k) && typeof v === 'string') out[k] = v.slice(0, 200);
  return out;
}

/** Grade a test inside an ongoing change. Returns the result and any level to unlock. */
function submitTestIn(d: UserData, u: Readonly<UserRecord>, id: string, raw?: Record<string, string>): { result: TestResult; unlock: Level | null } {
  const t = findTest(d, id);
  if (t.submittedAt && t.result) return { result: t.result, unlock: null };
  const late = Date.now() > deadline(t);
  // After the deadline only previously autosaved answers count.
  const answers = late ? cleanAnswers(t, t.answers) : cleanAnswers(t, raw);
  const kind = t.kind;
  const today = localDate();

  let correctCount = 0;
  let points = 0;
  const details = t.questions.map(({ pub, priv }) => {
    const w = getWord(priv.wordId)!;
    const answer = answers[pub.id] ?? '';
    const res = gradeAnswer(w, priv, answer);
    if (res.correct) correctCount++;
    if (kind !== 'placement') recordWordResult(d, w.id, res.correct);
    if (res.correct && (kind === 'lesson' || kind === 'quiz')) points += award(d, POINTS.vocab, 'quiz', `${id}:${pub.id}`);
    return { question: pub, answer, correct: res.correct, explanation: res.correct ? res.note : res.explanation, solution: solutionFor(w, priv) };
  });

  const total = t.questions.length;
  const score = accuracy(correctCount, total);
  const passed = score >= PASS_PERCENT;
  const timeTakenSec = Math.min(t.durationSec, Math.round((Date.now() - new Date(t.startedAt).getTime()) / 1000));

  // Areas for improvement: categories and question types under the pass mark.
  const groups = new Map<string, { c: number; n: number }>();
  for (const det of details) {
    for (const label of [categoryOf(det.question.category).name, MODE_LABEL[det.question.mode] ?? det.question.mode]) {
      const g = groups.get(label) ?? { c: 0, n: 0 };
      g.n++;
      if (det.correct) g.c++;
      groups.set(label, g);
    }
  }
  const weakAreas = [...groups.entries()]
    .map(([label, g]) => ({ label, accuracy: accuracy(g.c, g.n), count: g.n }))
    .filter((g) => g.accuracy < PASS_PERCENT)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 5);

  const prev = d.tests
    .filter((x) => x.kind === kind && x.level === t.level && x.submittedAt && x.id !== id)
    .sort((a, b) => (b.submittedAt! > a.submittedAt! ? 1 : -1))[0];

  let bonus = 0;
  let unlock: Level | null = null;
  let suggestedLevel: Level | undefined;

  if (kind === 'level' && passed) {
    bonus = award(d, POINTS.testPass, 'test', `pass:${t.level}:${today}`);
    // A full level test (20+ questions) at your highest level unlocks the next level.
    const idx = levelIndex(t.level);
    if (total >= 20 && t.level === u.unlockedLevel && idx < LEVELS.length - 1) unlock = LEVELS[idx + 1];
  }
  if (kind === 'placement') {
    // Highest level where the learner got at least 3 of 4 right, climbing from N5.
    suggestedLevel = 'N5';
    for (const lv of ['N5', 'N4', 'N3'] as Level[]) {
      const ok = details.filter((x) => x.question.level === lv && x.correct).length;
      if (ok >= 3) suggestedLevel = lv;
      else break;
    }
    // Placement can raise your starting level (never lowers what you've unlocked).
    if (levelIndex(suggestedLevel) > levelIndex(u.unlockedLevel)) unlock = suggestedLevel;
  }

  const result: TestResult = {
    id,
    kind,
    level: t.level,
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
    previous: prev ? { score: prev.score, submittedAt: prev.submittedAt! } : null,
    levelUnlocked: unlock,
    suggestedLevel,
    retake: { kind, level: t.level, questions: total, wordIds: kind === 'lesson' ? [...new Set(t.questions.map((q) => q.priv.wordId))] : undefined },
  };

  Object.assign(t, { answers, submittedAt: result.submittedAt, correct: correctCount, score, passed, timeTakenSec, result });
  if (kind !== 'placement') {
    d.testAnswered += total;
    d.testCorrect += correctCount;
  }

  if (kind === 'quiz' && t.taskRunId) {
    const run = d.taskRuns.find((r) => r.id === t.taskRunId);
    if (run) completeRun(d, run, { answered: total, correct: correctCount, score, maxScore: 100, points });
  }
  return { result, unlock };
}

/** Run a change that may submit tests, then apply any level unlock to the account. */
function withUnlocks<T>(fn: (d: UserData, u: Readonly<UserRecord>, unlocks: Level[]) => T): T {
  const unlocks: Level[] = [];
  const out = mutate((d, u) => fn(d, u, unlocks));
  if (unlocks.length) {
    const u = currentUserRecord();
    const best = unlocks.reduce((a, b) => (levelIndex(b) > levelIndex(a) ? b : a));
    if (levelIndex(best) > levelIndex(u.unlockedLevel)) updateUserRecord(u.id, { unlockedLevel: best, level: best });
  }
  return out;
}

// ---------- public API used by pages ----------

export function createTest(opts: CreateTestOptions): TestSession {
  if (opts.kind === 'quiz') throw new AppError('Start the quiz from the Tasks page.');
  return mutate((d, u) => createTestIn(d, u, opts));
}

/** The live session, or the result if it's finished (auto-submitting expired tests). */
export function getTestSession(id: string): TestSession | { result: TestResult } {
  const t = view((d) => findTest(d, id));
  if (t.submittedAt && t.result) return { result: t.result };
  if (Date.now() <= deadline(t)) return toSession(t);
  return withUnlocks((d, u, unlocks) => {
    const { result, unlock } = submitTestIn(d, u, id);
    if (unlock) unlocks.push(unlock);
    return { result };
  });
}

/** Autosave answers while the test is running. */
export function saveTestAnswers(id: string, answers: Record<string, string>) {
  mutate((d) => {
    const t = findTest(d, id);
    if (t.submittedAt) throw new AppError('This test was already submitted.', 'conflict');
    if (Date.now() > deadline(t)) throw new AppError('Time is up for this test.', 'conflict');
    t.answers = cleanAnswers(t, answers);
  });
}

export function submitTest(id: string, answers: Record<string, string>): TestResult {
  return withUnlocks((d, u, unlocks) => {
    const { result, unlock } = submitTestIn(d, u, id, answers);
    if (unlock) unlocks.push(unlock);
    return result;
  });
}

export function getTestsOverview() {
  // Auto-submit any expired test first, so the overview never offers a dead "resume".
  const expired = view((d) => d.tests.filter((t) => !t.submittedAt && Date.now() > deadline(t)).map((t) => t.id));
  if (expired.length) {
    withUnlocks((d, u, unlocks) => {
      for (const id of expired) {
        const { unlock } = submitTestIn(d, u, id);
        if (unlock) unlocks.push(unlock);
      }
    });
  }
  const stats = getStats();
  return view((d, u) => {
    const live = [...d.tests].reverse().find((t) => !t.submittedAt && t.kind !== 'quiz');
    return {
      readiness: stats.levelReadiness,
      active: live ? { id: live.id, kind: live.kind, level: live.level } : null,
      history: testHistoryOf(d),
      level: u.unlockedLevel,
    };
  });
}
