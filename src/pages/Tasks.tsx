import { motion } from 'framer-motion';
import { BookOpen, CheckCircle2, ClipboardCheck, Clock, Flame, Gift, ListChecks, Mic, PenTool, Play, Spline, Star, Target, Trophy } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TASKS, type TaskKey, type TaskRunSummary, type TaskStatus } from '../../shared/types';
import { Badge, Button, Card, ErrorNote, Modal, PageHeader, ProgressBar, Spinner, StatTile, cx } from '../components/ui';
import { api, errorMessage } from '../lib/api';

const ICON: Record<TaskKey, typeof BookOpen> = { learn: BookOpen, spell: Spline, write: PenTool, speak: Mic, quiz: ClipboardCheck };

interface TasksData {
  tasks: TaskStatus[];
  today: string;
  todayPoints: number;
  totalPoints: number;
  dailyTarget: number;
  streak: number;
  history: TaskRunSummary[];
}

export default function Tasks() {
  const navigate = useNavigate();
  const [data, setData] = useState<TasksData | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<TaskStatus | null>(null);
  const [starting, setStarting] = useState(false);

  const load = useCallback(() => {
    setError('');
    api<TasksData>('/tasks')
      .then(setData)
      .catch((err) => setError(errorMessage(err)));
  }, []);
  useEffect(load, [load]);

  async function start(t: TaskStatus) {
    setStarting(true);
    try {
      const res = await api<{ run: TaskRunSummary; testId?: string }>(`/tasks/${t.key}/start`, { body: {} });
      if (t.key === 'quiz' && res.testId) navigate(`/tests/${res.testId}`);
      else navigate(`/${t.section}?task=${res.run.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setSelected(null);
    } finally {
      setStarting(false);
    }
  }

  if (!data) return error ? <ErrorNote message={error} onRetry={load} /> : <Spinner label="Loading today's tasks…" />;

  const completed = data.tasks.filter((t) => t.completed).length;
  const remaining = Math.max(0, data.dailyTarget - data.todayPoints);
  const pct = Math.min(100, Math.round((data.todayPoints / data.dailyTarget) * 100));

  return (
    <div>
      <PageHeader jp="課題 · Daily Tasks" title="Daily Learning Challenges" subtitle="Five tasks every day. Complete them to earn rewards and reach your daily target." />
      {error && (
        <div className="mb-4">
          <ErrorNote message={error} />
        </div>
      )}

      <Card className="mb-6 overflow-hidden">
        <div className="grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-extrabold">Today's progress</p>
              <p className="text-sm font-bold text-ink-2 tabular-nums">
                {data.todayPoints} / {data.dailyTarget} points · {pct}%
              </p>
            </div>
            <ProgressBar className="mt-3 h-3.5" value={data.todayPoints} max={data.dailyTarget} tone={pct >= 100 ? 'matcha' : 'shu'} />
            <p className="mt-2 text-sm text-ink-2">
              {remaining > 0 ? (
                <>
                  <b>{remaining} points</b> to reach today's target. Keep going!
                </>
              ) : (
                <b className="text-matcha">Daily target reached — Excellent Progress!</b>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-kin-soft px-5 py-3 text-kin">
            <Flame className="size-7" />
            <div>
              <p className="text-2xl leading-none font-extrabold">{data.streak}</p>
              <p className="text-xs font-bold uppercase">day streak</p>
            </div>
          </div>
        </div>
      </Card>

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <StatTile label="Total score" value={data.totalPoints} icon={<Star className="size-4" />} tone="shu" />
        <StatTile label="Daily target" value={data.dailyTarget} icon={<Target className="size-4" />} tone="ai" />
        <StatTile label="Remaining" value={remaining} icon={<Clock className="size-4" />} tone="kin" />
        <StatTile label="Completed" value={completed} sub={`of ${TASKS.length} tasks`} icon={<CheckCircle2 className="size-4" />} tone="matcha" />
        <StatTile label="Pending" value={TASKS.length - completed} icon={<ListChecks className="size-4" />} />
        <StatTile label="Streak" value={`${data.streak}d`} icon={<Flame className="size-4" />} tone="kin" />
      </div>

      <div className="space-y-3">
        {data.tasks.map((t, i) => {
          const Icon = ICON[t.key];
          return (
            <motion.div key={t.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <Card className={cx('flex flex-wrap items-center gap-4 p-4 sm:p-5', t.completed && 'bg-matcha-soft/40')}>
                <span className={cx('grid size-12 shrink-0 place-items-center rounded-2xl', t.completed ? 'bg-matcha text-white dark:text-paper' : 'bg-shu-soft text-shu')}>
                  {t.completed ? <CheckCircle2 className="size-6" /> : <Icon className="size-6" />}
                </span>
                <div className="min-w-48 flex-1">
                  <p className="text-xs font-bold text-muted">Task {i + 1}</p>
                  <p className="font-extrabold">{t.name}</p>
                  <p className="text-sm text-ink-2">{t.description}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone="kin">
                    <Gift className="size-3" /> {t.reward} pts
                  </Badge>
                  {t.completed ? (
                    <Badge tone="matcha">Completed</Badge>
                  ) : (
                    <Button size="sm" icon={<Play className="size-4" />} onClick={() => setSelected(t)}>
                      {t.activeRunId ? 'Continue' : 'Start'}
                    </Button>
                  )}
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>

      <h2 className="mt-10 mb-3 text-xl font-extrabold">Task history</h2>
      {data.history.length === 0 ? (
        <Card className="p-6 text-center text-ink-2">No finished tasks yet — start with Task 1 above!</Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs tracking-wide text-muted uppercase">
              <tr className="border-b border-line">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3">Accuracy</th>
                <th className="px-4 py-3">Points</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.history.map((h) => (
                <tr key={h.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 tabular-nums">{h.date}</td>
                  <td className="px-4 py-3 font-semibold">{TASKS.find((t) => t.key === h.taskKey)?.name}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {h.score}/{h.maxScore}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{h.accuracy}%</td>
                  <td className="px-4 py-3 tabular-nums">+{h.points}</td>
                  <td className="px-4 py-3">{h.completed ? <Badge tone="matcha">Completed</Badge> : <Badge tone="kin">Not passed</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.name}>
        {selected && (
          <div>
            <p className="text-ink-2">{selected.description}</p>
            <dl className="mt-5 grid grid-cols-2 gap-3">
              {[
                ['Required score', selected.key === 'learn' ? 'View all 10 words' : `${selected.requiredPercent}% of max`],
                ['Total questions', selected.key === 'learn' ? '10 words' : selected.totalQuestions],
                ['Expected time', `~${selected.minutes} minutes`],
                ['Reward', `${selected.reward} points`],
              ].map(([k, v]) => (
                <div key={k as string} className="rounded-xl bg-surface-2 p-3">
                  <dt className="text-xs font-bold tracking-wide text-muted uppercase">{k}</dt>
                  <dd className="mt-0.5 font-extrabold">{v}</dd>
                </div>
              ))}
            </dl>
            {selected.bestScore !== null && <p className="mt-3 text-sm text-ink-2">Your best attempt today: {selected.bestScore}%</p>}
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setSelected(null)}>
                Not now
              </Button>
              <Button icon={<Trophy className="size-4" />} loading={starting} onClick={() => start(selected)}>
                {selected.activeRunId ? 'Continue task' : 'Start task'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
