import { db, type Row } from './db';
import { HttpError } from './auth';
import { award, localDate } from './progress';
import { newId } from './questions';
import { POINTS, TASKS, type Mode, type TaskKey, type TaskRunSummary, type TaskStatus, type User } from '../shared/types';

export function taskDef(key: string) {
  const def = TASKS.find((t) => t.key === key);
  if (!def) throw new HttpError(404, 'Unknown task.');
  return def;
}

export function maxScoreFor(mode: Mode): number {
  if (mode === 'write' || mode === 'say') return 20;
  return 10;
}

function isCompletedToday(user: User, key: TaskKey): boolean {
  return !!db
    .prepare('SELECT 1 FROM task_runs WHERE user_id = ? AND task_key = ? AND local_date = ? AND completed = 1')
    .get(user.id, key, localDate(user.timezone));
}

export function taskStatuses(user: User): TaskStatus[] {
  const today = localDate(user.timezone);
  return TASKS.map((def) => {
    const runs = db
      .prepare('SELECT * FROM task_runs WHERE user_id = ? AND task_key = ? AND local_date = ? ORDER BY started_at DESC')
      .all(user.id, def.key, today) as Row[];
    const active = runs.find((r) => !r.finished_at);
    const finished = runs.filter((r) => r.finished_at);
    return {
      ...def,
      completed: runs.some((r) => r.completed),
      activeRunId: active?.id ?? null,
      bestScore: finished.length ? Math.max(...finished.map((r) => (r.max_score ? Math.round((r.score / r.max_score) * 100) : 0))) : null,
    };
  });
}

export function loadRun(user: User, runId: string): Row {
  const run = db.prepare('SELECT * FROM task_runs WHERE id = ? AND user_id = ?').get(runId, user.id) as Row | undefined;
  if (!run) throw new HttpError(404, 'Task run not found.');
  return run;
}

export function startRun(user: User, key: string): Row {
  const def = taskDef(key);
  if (isCompletedToday(user, def.key)) throw new HttpError(409, "You've already completed this task today. Come back tomorrow for a new one!");
  const today = localDate(user.timezone);
  // Resume an unfinished run from today instead of creating duplicates.
  const existing = db
    .prepare('SELECT * FROM task_runs WHERE user_id = ? AND task_key = ? AND local_date = ? AND finished_at IS NULL')
    .get(user.id, def.key, today) as Row | undefined;
  if (existing) return existing;
  const id = newId();
  db.prepare('INSERT INTO task_runs (id, user_id, task_key, local_date, total, max_score) VALUES (?, ?, ?, ?, ?, ?)').run(
    id, user.id, def.key, today, def.totalQuestions, def.maxScore,
  );
  return loadRun(user, id);
}

/** Ensure a practice question may be attached to this run. */
export function assertRunAcceptsQuestion(user: User, runId: string, activity: string) {
  const run = loadRun(user, runId);
  const def = taskDef(run.task_key);
  if (run.finished_at) throw new HttpError(409, 'This task run is already finished.');
  if (def.section !== activity) throw new HttpError(400, 'This question does not belong to that task.');
  if (run.local_date !== localDate(user.timezone)) throw new HttpError(409, 'This task run has expired — start today’s task again.');
  const issued = (db.prepare('SELECT COUNT(*) c FROM questions WHERE task_run_id = ?').get(runId) as Row).c;
  if (issued >= run.total) throw new HttpError(409, 'All questions for this task have been issued. Finish the task to see your results.');
}

export function summarizeRun(run: Row): TaskRunSummary {
  const accuracy = run.answered ? Math.round((run.correct / run.answered) * 100) : 0;
  return {
    id: run.id,
    taskKey: run.task_key,
    date: run.local_date,
    total: run.total,
    answered: run.answered,
    correct: run.correct,
    incorrect: run.incorrect,
    score: run.score,
    maxScore: run.max_score,
    accuracy,
    points: run.points,
    completed: !!run.completed,
    finished: !!run.finished_at,
  };
}

/** Recompute a practice run's stats from its questions. */
export function refreshPracticeRun(runId: string): Row {
  const qs = db.prepare('SELECT mode, status, score, points FROM questions WHERE task_run_id = ?').all(runId) as Row[];
  const answered = qs.filter((q) => q.status !== 'open');
  const correct = answered.filter((q) => q.status === 'correct').length;
  const score = answered.reduce((s, q) => s + q.score, 0);
  const points = qs.reduce((s, q) => s + q.points, 0);
  const run = db.prepare('SELECT * FROM task_runs WHERE id = ?').get(runId) as Row;
  // Max score depends on which modes were used (e.g. listen-and-type vs microphone).
  const perQuestion = qs.length ? qs.reduce((s, q) => s + maxScoreFor(q.mode), 0) / qs.length : run.max_score / run.total;
  const maxScore = Math.round(perQuestion * run.total);
  db.prepare('UPDATE task_runs SET answered = ?, correct = ?, incorrect = ?, score = ?, points = ?, max_score = ? WHERE id = ?').run(
    answered.length, correct, answered.length - correct, score, points, maxScore, runId,
  );
  return db.prepare('SELECT * FROM task_runs WHERE id = ?').get(runId) as Row;
}

/** Finalize a run: decide completion and pay the task reward exactly once per day. */
export function completeRun(
  user: User,
  run: Row,
  stats?: { answered: number; correct: number; score: number; maxScore: number; points: number },
): TaskRunSummary {
  if (run.finished_at) return summarizeRun(run);
  const def = taskDef(run.task_key);
  let current = run;
  if (stats) {
    db.prepare('UPDATE task_runs SET answered = ?, correct = ?, incorrect = ?, score = ?, max_score = ?, points = ? WHERE id = ?').run(
      stats.answered, stats.correct, stats.answered - stats.correct, stats.score, stats.maxScore, stats.points, run.id,
    );
  } else if (def.section !== 'learn' && def.section !== 'tests') {
    current = refreshPracticeRun(run.id);
  }
  current = db.prepare('SELECT * FROM task_runs WHERE id = ?').get(run.id) as Row;
  if (current.answered < current.total) {
    throw new HttpError(400, `Answer all ${current.total} questions to finish this task (${current.answered} done).`);
  }
  const percent = current.max_score ? (current.score / current.max_score) * 100 : 0;
  const completed = percent >= def.requiredPercent;
  let bonus = 0;
  if (completed) bonus = award(user, POINTS.task, 'task', `${current.local_date}:${def.key}`);
  db.prepare("UPDATE task_runs SET finished_at = datetime('now'), completed = ?, points = points + ? WHERE id = ?").run(
    completed ? 1 : 0, bonus, run.id,
  );
  return summarizeRun(db.prepare('SELECT * FROM task_runs WHERE id = ?').get(run.id) as Row);
}

export function taskHistory(user: User, limit = 30) {
  return (db
    .prepare('SELECT * FROM task_runs WHERE user_id = ? AND finished_at IS NOT NULL ORDER BY finished_at DESC LIMIT ?')
    .all(user.id, limit) as Row[]).map(summarizeRun);
}
