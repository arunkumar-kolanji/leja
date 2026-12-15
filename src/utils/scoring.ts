/**
 * Points, streaks, accuracy and statistics — all calculated in the browser from the
 * learner's local progress record (see storage.ts).
 */
import { LESSONS_FOR_LEVEL_TEST, POINTS, type Stats, type TaskRunSummary, type TestKind, type WordProgress } from '../types';
import type { Level } from '../data/vocabulary';
import {
  currentUserRecord, localDate, shiftDate, updateUserRecord, view, type TaskRunRecord, type UserData, type UserRecord,
} from './storage';

export { POINTS };

/** Percentage of correct answers, 0–100. */
export function accuracy(correct: number, total: number): number {
  return total ? Math.round((correct / total) * 100) : 0;
}

export function touchActivity(d: UserData) {
  const today = localDate();
  if (!d.activityDays.includes(today)) d.activityDays.push(today);
}

/**
 * Award points exactly once per (source, ref). Returns the amount actually awarded
 * (0 if this reward was already claimed).
 */
export function award(d: UserData, amount: number, source: string, ref: string): number {
  touchActivity(d);
  if (amount <= 0) return 0;
  if (d.points.some((p) => p.source === source && p.ref === ref)) return 0;
  d.points.push({ amount, source, ref, date: localDate() });
  return amount;
}

export function totalsOf(d: UserData): { today: number; total: number } {
  const today = localDate();
  let total = 0;
  let todayPts = 0;
  for (const p of d.points) {
    total += p.amount;
    if (p.date === today) todayPts += p.amount;
  }
  return { today: todayPts, total };
}

export function recordWordResult(d: UserData, wordId: string, correct: boolean) {
  const p = d.wordProgress[wordId] ?? { status: 'seen', views: 0, correct: 0, incorrect: 0, lessonDone: false };
  if (correct) p.correct++;
  else p.incorrect++;
  d.wordProgress[wordId] = p;
}

export function streaksOf(d: UserData): { current: number; best: number } {
  const days = [...d.activityDays].sort();
  const set = new Set(days);
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const day of days) {
    run = prev && shiftDate(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  // Current streak counts back from today (or yesterday, so it isn't "lost" before you study today).
  const today = localDate();
  let cursor = set.has(today) ? today : shiftDate(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor = shiftDate(cursor, -1);
  }
  return { current, best };
}

export function levelReadinessOf(d: UserData, u: UserRecord) {
  const lessonsAtLevel = d.lessons.filter((l) => l.level === u.unlockedLevel).length;
  const passed = d.tests.some((t) => t.kind === 'level' && t.level === u.unlockedLevel && t.submittedAt && t.passed);
  return {
    lessonsAtLevel,
    required: LESSONS_FOR_LEVEL_TEST,
    ready: lessonsAtLevel >= LESSONS_FOR_LEVEL_TEST && !passed,
    postponed: u.testPostponedOn === localDate(),
    passed,
  };
}

export function summarizeRun(run: TaskRunRecord): TaskRunSummary {
  return {
    id: run.id,
    taskKey: run.taskKey,
    date: run.date,
    total: run.total,
    answered: run.answered,
    correct: run.correct,
    incorrect: run.incorrect,
    score: run.score,
    maxScore: run.maxScore,
    accuracy: accuracy(run.correct, run.answered),
    points: run.points,
    completed: run.completed,
    finished: !!run.finishedAt,
  };
}

// ---------- public API used by pages ----------

export function getTotals(): { today: number; total: number } {
  return view((d) => totalsOf(d));
}

export function getStats(): Stats {
  return view((d, u) => {
    const today = localDate();
    const weekStart = shiftDate(today, -6);
    const month = today.slice(0, 7);
    let total = 0;
    let todayPts = 0;
    let week = 0;
    let monthPts = 0;
    const byDay = new Map<string, number>();
    const bySource = new Map<string, number>();
    for (const p of d.points) {
      total += p.amount;
      if (p.date === today) todayPts += p.amount;
      if (p.date >= weekStart) week += p.amount;
      if (p.date.startsWith(month)) monthPts += p.amount;
      byDay.set(p.date, (byDay.get(p.date) ?? 0) + p.amount);
      bySource.set(p.source, (bySource.get(p.source) ?? 0) + p.amount);
    }
    const answered = d.practiceAnswered + d.testAnswered;
    const correct = d.practiceCorrect + d.testCorrect;
    const words = Object.values(d.wordProgress);
    const finishedRuns = d.taskRuns.filter((r) => r.completed);
    const streak = streaksOf(d);
    const tests = d.tests
      .filter((t) => t.submittedAt && t.kind !== 'placement')
      .sort((a, b) => (b.submittedAt! > a.submittedAt! ? 1 : -1))
      .slice(0, 20)
      .map((t) => ({ id: t.id, kind: t.kind as TestKind, level: t.level as Level, score: t.score, passed: t.passed, submittedAt: t.submittedAt! }));

    return {
      totalPoints: total,
      todayPoints: todayPts,
      weekPoints: week,
      monthPoints: monthPts,
      dailyTarget: u.settings.dailyTarget,
      level: u.level,
      unlockedLevel: u.unlockedLevel,
      accuracy: accuracy(correct, answered),
      answered,
      completedLessons: d.lessons.length,
      completedTasks: finishedRuns.length,
      todayTasksCompleted: finishedRuns.filter((r) => r.date === today).length,
      wordsLearned: words.filter((w) => w.status === 'learned').length,
      wordsSeen: words.length,
      streak: streak.current,
      bestStreak: streak.best,
      last14: Array.from({ length: 14 }, (_, i) => {
        const date = shiftDate(today, i - 13);
        return { date, points: byDay.get(date) ?? 0 };
      }),
      bySource: [...bySource.entries()].map(([source, points]) => ({ source, points })).sort((a, b) => b.points - a.points),
      tests,
      levelReadiness: levelReadinessOf(d, u),
    };
  });
}

export function getWordProgress(): WordProgress[] {
  return view((d) => Object.entries(d.wordProgress).map(([wordId, p]) => ({ wordId, status: p.status, views: p.views, correct: p.correct, incorrect: p.incorrect })));
}

export function getHistory() {
  return view((d) => ({
    lessons: [...d.lessons]
      .reverse()
      .slice(0, 30)
      .map((l) => ({ id: l.id, category: l.category, level: l.level, new_words: l.newWords, points: l.points, completed_at: l.completedAt, word_count: l.wordIds.length })),
    tasks: taskHistoryOf(d),
    tests: testHistoryOf(d),
  }));
}

export function taskHistoryOf(d: UserData, limit = 30): TaskRunSummary[] {
  return d.taskRuns
    .filter((r) => r.finishedAt)
    .sort((a, b) => (b.finishedAt! > a.finishedAt! ? 1 : -1))
    .slice(0, limit)
    .map(summarizeRun);
}

export function testHistoryOf(d: UserData) {
  return d.tests
    .filter((t) => t.submittedAt)
    .sort((a, b) => (b.submittedAt! > a.submittedAt! ? 1 : -1))
    .map((t) => ({
      id: t.id,
      kind: t.kind,
      level: t.level,
      total: t.total,
      correct: t.correct,
      score: t.score,
      passed: t.passed,
      timeTakenSec: t.timeTakenSec,
      submittedAt: t.submittedAt!,
    }));
}

/** Remember "Take test later" for today. */
export function postponeLevelTest() {
  updateUserRecord(currentUserRecord().id, { testPostponedOn: localDate() });
}
