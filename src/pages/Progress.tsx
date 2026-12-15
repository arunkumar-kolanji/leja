import { motion } from 'framer-motion';
import { Award, BookOpen, CalendarDays, CheckCircle2, ClipboardCheck, Flame, ListChecks, Star, Target, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { TASKS, type Stats, type TaskRunSummary } from '../../shared/types';
import { LEVELS, LEVEL_INFO, categoryOf, levelIndex, type CategoryId } from '../../shared/vocab';
import { Badge, Card, ErrorNote, PageHeader, Spinner, StatTile, cx } from '../components/ui';
import { api, errorMessage } from '../lib/api';

interface History {
  lessons: { id: number; category: CategoryId; level: string; word_count: number; new_words: number; points: number; completed_at: string }[];
  tasks: TaskRunSummary[];
  tests: { id: string; kind: string; level: string; score: number; passed: boolean; submittedAt: string }[];
}

const SOURCE_LABEL: Record<string, string> = { spell: 'Spelling', speak: 'Speaking', write: 'Handwriting', lesson: 'Lessons', task: 'Daily tasks', test: 'Test bonuses', quiz: 'Quizzes & lesson tests' };

function Bars({ data, target }: { data: Stats['last14']; target: number }) {
  const max = Math.max(target, ...data.map((d) => d.points), 1);
  return (
    <div>
      <div className="relative flex h-44 items-end gap-1.5 sm:gap-2">
        <div className="absolute inset-x-0 border-t border-dashed border-kin/70" style={{ bottom: `${(target / max) * 100}%` }}>
          <span className="absolute -top-5 right-0 text-[11px] font-bold text-kin">target {target}</span>
        </div>
        {data.map((d, i) => (
          <div key={d.date} className="group relative flex h-full flex-1 items-end">
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: `${(d.points / max) * 100}%` }}
              transition={{ delay: i * 0.02, duration: 0.5 }}
              className={cx('w-full rounded-t-md', d.points >= target ? 'bg-matcha' : d.points ? 'bg-shu' : 'bg-line')}
              style={{ minHeight: 3 }}
            />
            <span className="pointer-events-none absolute -top-7 left-1/2 z-10 -translate-x-1/2 rounded-md bg-ink px-1.5 py-0.5 text-[11px] font-bold whitespace-nowrap text-paper opacity-0 transition group-hover:opacity-100">
              {d.points} pts
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-2">
        {data.map((d) => (
          <span key={d.date} className="flex-1 text-center text-[10px] font-semibold text-muted">
            {new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' })}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function Progress() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api<Stats>('/stats'), api<History>('/history')])
      .then(([s, h]) => {
        setStats(s);
        setHistory(h);
      })
      .catch((err) => setError(errorMessage(err)));
  }, []);

  if (error) return <ErrorNote message={error} />;
  if (!stats || !history) return <Spinner label="Loading your progress…" />;
  const totalBySource = stats.bySource.reduce((s, x) => s + x.points, 0) || 1;

  return (
    <div className="space-y-6">
      <PageHeader jp="進歩 · Progress" title="Score Dashboard" subtitle="Your points, accuracy and learning history across every section." />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Total points" value={stats.totalPoints} icon={<Star className="size-4" />} tone="shu" />
        <StatTile label="Today" value={stats.todayPoints} sub={`Target ${stats.dailyTarget}`} icon={<Target className="size-4" />} tone="matcha" />
        <StatTile label="This week" value={stats.weekPoints} sub="Last 7 days" icon={<CalendarDays className="size-4" />} tone="ai" />
        <StatTile label="This month" value={stats.monthPoints} icon={<CalendarDays className="size-4" />} tone="kin" />
        <StatTile label="Learning level" value={stats.level} sub={LEVEL_INFO[stats.level].name} icon={<Trophy className="size-4" />} tone="kin" />
        <StatTile label="Accuracy" value={`${stats.accuracy}%`} sub={`${stats.answered} answers`} icon={<CheckCircle2 className="size-4" />} tone="matcha" />
        <StatTile label="Lessons" value={stats.completedLessons} sub={`${stats.wordsSeen} words studied`} icon={<BookOpen className="size-4" />} tone="ai" />
        <StatTile label="Tasks" value={stats.completedTasks} sub={`${stats.streak}-day streak · best ${stats.bestStreak}`} icon={<ListChecks className="size-4" />} tone="shu" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-5">
          <div className="mb-6 flex items-center justify-between">
            <p className="font-extrabold">Points, last 14 days</p>
            <Badge tone="kin">
              <Flame className="size-3" /> {stats.streak} day streak
            </Badge>
          </div>
          <Bars data={stats.last14} target={stats.dailyTarget} />
        </Card>
        <Card className="p-5">
          <p className="mb-4 font-extrabold">Where your points come from</p>
          {stats.bySource.length === 0 ? (
            <p className="text-sm text-ink-2">No points yet — complete a lesson to get started!</p>
          ) : (
            <ul className="space-y-3">
              {stats.bySource.map((s) => (
                <li key={s.source}>
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold">{SOURCE_LABEL[s.source] ?? s.source}</span>
                    <span className="tabular-nums text-ink-2">{s.points}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2">
                    <motion.div className="h-full rounded-full bg-ai" initial={{ width: 0 }} animate={{ width: `${(s.points / totalBySource) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <p className="mb-4 font-extrabold">JLPT levels</p>
        <div className="grid grid-cols-5 gap-2">
          {LEVELS.map((l) => {
            const unlocked = levelIndex(l) <= levelIndex(stats.unlockedLevel);
            const passed = levelIndex(l) < levelIndex(stats.unlockedLevel) || (l === stats.unlockedLevel && stats.levelReadiness.passed);
            return (
              <div key={l} className={cx('rounded-xl border-2 p-3 text-center', passed ? 'border-matcha bg-matcha-soft' : unlocked ? 'border-shu bg-shu-soft' : 'border-line opacity-50')}>
                <p className="text-lg font-extrabold">{l}</p>
                <p className="hidden text-xs text-ink-2 sm:block">{LEVEL_INFO[l].name}</p>
                <p className="mt-1 text-[11px] font-bold">{passed ? 'Completed' : unlocked ? 'Current' : 'Locked'}</p>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <p className="mb-3 flex items-center gap-2 font-extrabold">
            <ClipboardCheck className="size-4" /> Test results
          </p>
          {history.tests.length === 0 ? (
            <p className="text-sm text-ink-2">No tests yet.</p>
          ) : (
            <ul className="space-y-1">
              {history.tests.slice(0, 10).map((t) => (
                <li key={t.id}>
                  <Link to={`/tests/${t.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2">
                    <span>
                      <b className="capitalize">{t.kind}</b> · {t.level}
                      <span className="block text-xs text-muted">{new Date(t.submittedAt).toLocaleString()}</span>
                    </span>
                    <Badge tone={t.passed ? 'matcha' : 'err'}>
                      {t.passed && <Award className="size-3" />} {t.score}%
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <p className="mb-3 flex items-center gap-2 font-extrabold">
            <ListChecks className="size-4" /> Completed tasks
          </p>
          {history.tasks.length === 0 ? (
            <p className="text-sm text-ink-2">No tasks finished yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {history.tasks.slice(0, 10).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2">
                  <span>
                    {TASKS.find((d) => d.key === t.taskKey)?.name}
                    <span className="block text-xs text-muted">{t.date}</span>
                  </span>
                  {t.completed ? <Badge tone="matcha">+{t.points}</Badge> : <Badge tone="kin">{t.accuracy}%</Badge>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <p className="mb-3 flex items-center gap-2 font-extrabold">
            <BookOpen className="size-4" /> Learning history
          </p>
          {history.lessons.length === 0 ? (
            <p className="text-sm text-ink-2">No lessons completed yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {history.lessons.slice(0, 10).map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2">
                  <span>
                    {categoryOf(l.category).name} · {l.level}
                    <span className="block text-xs text-muted">
                      {l.word_count} words · {new Date(`${l.completed_at}Z`).toLocaleDateString()}
                    </span>
                  </span>
                  {l.points > 0 ? <Badge tone="matcha">+{l.points}</Badge> : <Badge>review</Badge>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
