import { motion } from 'framer-motion';
import { CheckCircle2, ListChecks, Trophy, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TASKS, type TaskRunSummary } from '../../shared/types';
import { Button, Card, ProgressBar, cx } from './ui';

export function TaskProgress({ run, onFinish, finishing }: { run: TaskRunSummary | null; onFinish: () => void; finishing?: boolean }) {
  if (!run) return null;
  const def = TASKS.find((t) => t.key === run.taskKey);
  const done = run.answered >= run.total;
  return (
    <Card className="mb-5 flex flex-wrap items-center gap-4 border-ai/30 bg-ai-soft/40 p-4">
      <span className="grid size-10 place-items-center rounded-xl bg-ai text-white dark:text-paper">
        <ListChecks className="size-5" />
      </span>
      <div className="min-w-48 flex-1">
        <p className="text-sm font-extrabold">Daily task: {def?.name}</p>
        <div className="mt-1.5 flex items-center gap-3">
          <ProgressBar value={run.answered} max={run.total} tone="ai" className="max-w-xs" />
          <span className="text-sm font-bold tabular-nums text-ink-2">
            {run.answered}/{run.total}
          </span>
        </div>
      </div>
      {done && !run.finished && (
        <Button variant="indigo" onClick={onFinish} loading={finishing}>
          Finish task & see results
        </Button>
      )}
    </Card>
  );
}

export function TaskSummary({ run }: { run: TaskRunSummary }) {
  const def = TASKS.find((t) => t.key === run.taskKey);
  const pct = run.maxScore ? Math.round((run.score / run.maxScore) * 100) : 0;
  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
      <Card className="overflow-hidden">
        <div className={cx('px-6 py-8 text-center', run.completed ? 'bg-matcha-soft' : 'bg-kin-soft')}>
          {run.completed ? <Trophy className="mx-auto size-12 text-kin" /> : <XCircle className="mx-auto size-12 text-kin" />}
          <h2 className="mt-3 text-2xl font-extrabold">{run.completed ? "You Have Completed Today's Task!" : 'Keep Practicing!'}</h2>
          <p className="mt-1 text-ink-2">
            {def?.name} — {run.completed ? 'completed' : `needs ${def?.requiredPercent}% of the maximum score (you scored ${pct}%)`}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3">
          {[
            ['Final score', `${run.score}/${run.maxScore}`],
            ['Correct', run.correct],
            ['Incorrect', run.incorrect],
            ['Accuracy', `${run.accuracy}%`],
            ['Points earned', `+${run.points}`],
            ['Status', run.completed ? 'Completed' : 'Not completed'],
          ].map(([k, v]) => (
            <div key={k as string} className="bg-surface px-4 py-4 text-center">
              <p className="text-xl font-extrabold tabular-nums">{v}</p>
              <p className="text-xs font-bold tracking-wide text-muted uppercase">{k}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-3 p-5">
          <Link to="/tasks">
            <Button icon={<CheckCircle2 className="size-4" />}>{run.completed ? 'Ready for Your Next Challenge?' : 'Back to tasks'}</Button>
          </Link>
          <Link to="/dashboard">
            <Button variant="secondary">Dashboard</Button>
          </Link>
        </div>
      </Card>
    </motion.div>
  );
}
