import { db, type Row } from './db';
import type { Stats, TestKind, User } from '../shared/types';
import { LESSONS_FOR_LEVEL_TEST, PASS_PERCENT } from '../shared/types';
import type { Level } from '../shared/vocab';

/** YYYY-MM-DD in the learner's own timezone, so "today" matches their day. */
export function localDate(timezone: string, d = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function touchActivity(user: User) {
  db.prepare('INSERT OR IGNORE INTO activity_days (user_id, local_date) VALUES (?, ?)').run(user.id, localDate(user.timezone));
}

/**
 * Award points exactly once per (source, ref). Returns the amount actually awarded
 * (0 if this reward was already claimed).
 */
export function award(user: User, amount: number, source: string, ref: string): number {
  if (amount <= 0) return 0;
  const info = db
    .prepare('INSERT OR IGNORE INTO points (user_id, amount, source, ref, local_date) VALUES (?, ?, ?, ?, ?)')
    .run(user.id, amount, source, ref, localDate(user.timezone));
  touchActivity(user);
  return info.changes > 0 ? amount : 0;
}

export function totals(user: User): { today: number; total: number } {
  const today = localDate(user.timezone);
  const r = db
    .prepare(
      `SELECT COALESCE(SUM(amount),0) AS total, COALESCE(SUM(CASE WHEN local_date = ? THEN amount END),0) AS today
       FROM points WHERE user_id = ?`,
    )
    .get(today, user.id) as Row;
  return { today: r.today, total: r.total };
}

export function recordWordResult(userId: number, wordId: string, correct: boolean) {
  db.prepare(
    `INSERT INTO word_progress (user_id, word_id, status, correct, incorrect) VALUES (?, ?, 'seen', ?, ?)
     ON CONFLICT(user_id, word_id) DO UPDATE SET correct = correct + excluded.correct,
       incorrect = incorrect + excluded.incorrect, updated_at = datetime('now')`,
  ).run(userId, wordId, correct ? 1 : 0, correct ? 0 : 1);
}

function streaks(userId: number, today: string): { current: number; best: number } {
  const days = (db.prepare('SELECT local_date FROM activity_days WHERE user_id = ? ORDER BY local_date').all(userId) as Row[]).map(
    (r) => r.local_date as string,
  );
  const set = new Set(days);
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev && shiftDate(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  // Current streak counts back from today (or yesterday, so the streak isn't "lost" before you study today).
  let cursor = set.has(today) ? today : shiftDate(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor = shiftDate(cursor, -1);
  }
  return { current, best };
}

export function levelReadiness(user: User) {
  const today = localDate(user.timezone);
  const lessonsAtLevel = (
    db.prepare('SELECT COUNT(*) AS c FROM lessons WHERE user_id = ? AND level = ?').get(user.id, user.unlockedLevel) as Row
  ).c as number;
  const passed = !!db
    .prepare(`SELECT 1 FROM tests WHERE user_id = ? AND kind = 'level' AND level = ? AND passed = 1 LIMIT 1`)
    .get(user.id, user.unlockedLevel);
  const row = db.prepare('SELECT test_postponed_on FROM users WHERE id = ?').get(user.id) as Row;
  return {
    lessonsAtLevel,
    required: LESSONS_FOR_LEVEL_TEST,
    ready: lessonsAtLevel >= LESSONS_FOR_LEVEL_TEST && !passed,
    postponed: row?.test_postponed_on === today,
    passed,
  };
}

export function getStats(user: User): Stats {
  const today = localDate(user.timezone);
  const weekStart = shiftDate(today, -6);
  const monthPrefix = today.slice(0, 7);
  const p = db
    .prepare(
      `SELECT COALESCE(SUM(amount),0) total,
        COALESCE(SUM(CASE WHEN local_date = @today THEN amount END),0) today,
        COALESCE(SUM(CASE WHEN local_date >= @weekStart THEN amount END),0) week,
        COALESCE(SUM(CASE WHEN substr(local_date,1,7) = @month THEN amount END),0) month
       FROM points WHERE user_id = @uid`,
    )
    .get({ today, weekStart, month: monthPrefix, uid: user.id }) as Row;

  const q = db
    .prepare(
      `SELECT COUNT(*) answered, COALESCE(SUM(CASE WHEN status = 'correct' THEN 1 END),0) correct
       FROM questions WHERE user_id = ? AND status IN ('correct','wrong')`,
    )
    .get(user.id) as Row;
  const t = db
    .prepare(`SELECT COALESCE(SUM(total),0) total, COALESCE(SUM(correct),0) correct FROM tests WHERE user_id = ? AND submitted_at IS NOT NULL AND kind != 'placement'`)
    .get(user.id) as Row;
  const answered = q.answered + t.total;
  const correct = q.correct + t.correct;

  const lessons = (db.prepare('SELECT COUNT(*) c FROM lessons WHERE user_id = ?').get(user.id) as Row).c;
  const tasks = db
    .prepare(`SELECT COUNT(*) c, COALESCE(SUM(CASE WHEN local_date = ? THEN 1 END),0) today FROM task_runs WHERE user_id = ? AND completed = 1`)
    .get(today, user.id) as Row;
  const words = db
    .prepare(`SELECT COUNT(*) seen, COALESCE(SUM(CASE WHEN status = 'learned' THEN 1 END),0) learned FROM word_progress WHERE user_id = ?`)
    .get(user.id) as Row;

  const dayRows = db
    .prepare('SELECT local_date, SUM(amount) pts FROM points WHERE user_id = ? AND local_date >= ? GROUP BY local_date')
    .all(user.id, shiftDate(today, -13)) as Row[];
  const byDay = new Map(dayRows.map((r) => [r.local_date, r.pts]));
  const last14 = Array.from({ length: 14 }, (_, i) => {
    const date = shiftDate(today, i - 13);
    return { date, points: (byDay.get(date) as number) ?? 0 };
  });

  const bySource = (
    db.prepare('SELECT source, SUM(amount) points FROM points WHERE user_id = ? GROUP BY source ORDER BY points DESC').all(user.id) as Row[]
  ).map((r) => ({ source: r.source as string, points: r.points as number }));

  const tests = (
    db
      .prepare(
        `SELECT id, kind, level, score, passed, submitted_at FROM tests
         WHERE user_id = ? AND submitted_at IS NOT NULL AND kind != 'placement' ORDER BY submitted_at DESC LIMIT 20`,
      )
      .all(user.id) as Row[]
  ).map((r) => ({ id: r.id, kind: r.kind as TestKind, level: r.level as Level, score: r.score, passed: !!r.passed, submittedAt: r.submitted_at }));

  const s = streaks(user.id, today);
  return {
    totalPoints: p.total,
    todayPoints: p.today,
    weekPoints: p.week,
    monthPoints: p.month,
    dailyTarget: user.settings.dailyTarget,
    level: user.level,
    unlockedLevel: user.unlockedLevel,
    accuracy: answered ? Math.round((correct / answered) * 100) : 0,
    answered,
    completedLessons: lessons,
    completedTasks: tasks.c,
    todayTasksCompleted: tasks.today,
    wordsLearned: words.learned,
    wordsSeen: words.seen,
    streak: s.current,
    bestStreak: s.best,
    last14,
    bySource,
    tests,
    levelReadiness: levelReadiness(user),
  };
}

export { PASS_PERCENT };
