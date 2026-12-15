/** Daily tasks: start, track and complete task runs, and pay the reward once per day. */
import { POINTS, TASKS, type TaskKey, type TaskRunSummary, type TaskStatus } from '../types';
import { localDate, mutate, newId, view, type TaskRunRecord, type UserData } from './storage';
import { award, getStats, summarizeRun, taskHistoryOf } from './scoring';
import { maxScoreFor } from './questionEngine';
import { createTestIn } from './testEngine';
import { AppError } from './errors';

export function taskDef(key: string) {
  const def = TASKS.find((t) => t.key === key);
  if (!def) throw new AppError('Unknown task.', 'not-found');
  return def;
}

export function loadRun(d: UserData, runId: string): TaskRunRecord {
  const run = d.taskRuns.find((r) => r.id === runId);
  if (!run) throw new AppError('Task run not found.', 'not-found');
  return run;
}

function taskStatusesOf(d: UserData): TaskStatus[] {
  const today = localDate();
  return TASKS.map((def) => {
    const runs = d.taskRuns.filter((r) => r.taskKey === def.key && r.date === today);
    const active = runs.find((r) => !r.finishedAt);
    const finished = runs.filter((r) => r.finishedAt);
    return {
      ...def,
      completed: runs.some((r) => r.completed),
      activeRunId: active?.id ?? null,
      bestScore: finished.length ? Math.max(...finished.map((r) => (r.maxScore ? Math.round((r.score / r.maxScore) * 100) : 0))) : null,
    };
  });
}

/** Ensure a practice question may be attached to this run. */
export function assertRunAcceptsQuestion(d: UserData, runId: string, activity: string) {
  const run = loadRun(d, runId);
  const def = taskDef(run.taskKey);
  if (run.finishedAt) throw new AppError('This task run is already finished.', 'conflict');
  if (def.section !== activity) throw new AppError('This question does not belong to that task.');
  if (run.date !== localDate()) throw new AppError('This task run has expired — start today’s task again.', 'conflict');
  const issued = d.questions.filter((q) => q.taskRunId === runId).length;
  if (issued >= run.total) throw new AppError('All questions for this task have been issued. Finish the task to see your results.', 'conflict');
}

/** Recompute a practice run's stats from its questions. */
export function refreshPracticeRun(d: UserData, runId: string): TaskRunRecord {
  const run = loadRun(d, runId);
  if (run.finishedAt) return run;
  const qs = d.questions.filter((q) => q.taskRunId === runId);
  const answered = qs.filter((q) => q.status !== 'open');
  run.answered = answered.length;
  run.correct = answered.filter((q) => q.status === 'correct').length;
  run.incorrect = run.answered - run.correct;
  run.score = answered.reduce((s, q) => s + q.score, 0);
  run.points = qs.reduce((s, q) => s + q.points, 0);
  // Max score depends on which modes were used (e.g. listen-and-type vs microphone).
  const perQuestion = qs.length ? qs.reduce((s, q) => s + maxScoreFor(q.mode), 0) / qs.length : run.maxScore / run.total;
  run.maxScore = Math.round(perQuestion * run.total);
  return run;
}

/** Finalize a run: decide completion and pay the task reward exactly once per day. */
export function completeRun(
  d: UserData,
  run: TaskRunRecord,
  stats?: { answered: number; correct: number; score: number; maxScore: number; points: number },
): TaskRunSummary {
  if (run.finishedAt) return summarizeRun(run);
  const def = taskDef(run.taskKey);
  if (stats) {
    Object.assign(run, { ...stats, incorrect: stats.answered - stats.correct });
  } else if (def.section !== 'learn' && def.section !== 'tests') {
    refreshPracticeRun(d, run.id);
  }
  if (run.answered < run.total) {
    throw new AppError(`Answer all ${run.total} questions to finish this task (${run.answered} done).`);
  }
  const percent = run.maxScore ? (run.score / run.maxScore) * 100 : 0;
  run.completed = percent >= def.requiredPercent;
  if (run.completed) run.points += award(d, POINTS.task, 'task', `${run.date}:${def.key}`);
  run.finishedAt = new Date().toISOString();
  return summarizeRun(run);
}

// ---------- public API used by pages ----------

export function getTasksOverview() {
  const stats = getStats();
  return view((d, u) => ({
    tasks: taskStatusesOf(d),
    today: localDate(),
    todayPoints: stats.todayPoints,
    totalPoints: stats.totalPoints,
    dailyTarget: u.settings.dailyTarget,
    streak: stats.streak,
    history: taskHistoryOf(d),
  }));
}

export function getTaskStatuses(): TaskStatus[] {
  return view((d) => taskStatusesOf(d));
}

/** Start (or resume) today's run of a task. The quiz task also creates its test. */
export function startTask(key: TaskKey): { run: TaskRunSummary; testId?: string } {
  return mutate((d, u) => {
    const def = taskDef(key);
    const today = localDate();
    if (d.taskRuns.some((r) => r.taskKey === def.key && r.date === today && r.completed)) {
      throw new AppError("You've already completed this task today. Come back tomorrow for a new one!", 'conflict');
    }
    // Resume an unfinished run from today instead of creating duplicates.
    let run = d.taskRuns.find((r) => r.taskKey === def.key && r.date === today && !r.finishedAt);
    if (!run) {
      run = {
        id: newId(), taskKey: def.key, date: today, startedAt: new Date().toISOString(), finishedAt: null,
        total: def.totalQuestions, answered: 0, correct: 0, incorrect: 0, score: 0, maxScore: def.maxScore, points: 0, completed: false,
      };
      d.taskRuns.push(run);
    }
    let testId: string | undefined;
    if (def.key === 'quiz') testId = createTestIn(d, u, { kind: 'quiz', taskRunId: run.id }).id;
    return { run: summarizeRun(run), testId };
  });
}

export function getTaskRun(runId: string): TaskRunSummary {
  return mutate((d) => summarizeRun(refreshPracticeRun(d, runId)));
}

export function finishTaskRun(runId: string): TaskRunSummary {
  return mutate((d) => {
    const run = loadRun(d, runId);
    if (run.taskKey === 'learn' || run.taskKey === 'quiz') throw new AppError('This task finishes automatically when you complete it.');
    return completeRun(d, run);
  });
}
