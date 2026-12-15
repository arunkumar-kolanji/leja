import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, CheckCircle2, Flame, Sparkles, Star, Target, Trophy } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Stats, TaskStatus, TestSession, WordProgress } from '../../shared/types';
import { CATEGORIES, LEVEL_INFO, WORDS } from '../../shared/vocab';
import { CategoryIcon } from '../components/CategoryIcon';
import { SECTIONS } from '../components/Layout';
import { Badge, Button, Card, ProgressBar, ProgressRing, Spinner, StatTile } from '../components/ui';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { ReadyPrompt } from './Tests';

const SECTION_TEXT: Record<string, string> = {
  '/speak': 'Recognise words and practise pronunciation',
  '/write': 'Handwrite kana and kanji on the canvas',
  '/learn': 'Study vocabulary card by card',
  '/spell': 'Six spelling games',
  '/tasks': "Today's five challenges",
  '/tests': 'Timed level tests',
};

function greeting() {
  const h = new Date().getHours();
  if (h < 11) return { jp: 'おはようございます', en: 'Good morning' };
  if (h < 18) return { jp: 'こんにちは', en: 'Good afternoon' };
  return { jp: 'こんばんは', en: 'Good evening' };
}

export default function Dashboard() {
  const user = useUser();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [tasks, setTasks] = useState<TaskStatus[]>([]);
  const [progress, setProgress] = useState<WordProgress[]>([]);
  const [busy, setBusy] = useState(false);
  const g = greeting();

  const load = () => {
    api<Stats>('/stats').then(setStats).catch(() => {});
    api<{ tasks: TaskStatus[] }>('/tasks').then((d) => setTasks(d.tasks)).catch(() => {});
    api<WordProgress[]>('/words/progress').then(setProgress).catch(() => {});
  };
  useEffect(load, []);

  // Recommend the first category at the learner's level that still has unstudied words.
  const recommended = useMemo(() => {
    const seen = new Set(progress.map((p) => p.wordId));
    for (const c of CATEGORIES) {
      const words = WORDS.filter((w) => w.cat === c.id && w.level === user.level);
      const fresh = words.filter((w) => !seen.has(w.id));
      if (fresh.length) return { c, fresh: fresh.length, total: words.length, sample: fresh[0] };
    }
    return null;
  }, [progress, user.level]);

  async function startLevelTest() {
    setBusy(true);
    try {
      const t = await api<TestSession>('/tests', { body: { kind: 'level', level: user.unlockedLevel, questions: 20 } });
      navigate(`/tests/${t.id}`);
    } catch {
      setBusy(false);
    }
  }

  if (!stats) return <Spinner label="Loading your dashboard…" />;
  const done = tasks.filter((t) => t.completed).length;
  const r = stats.levelReadiness;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="jp text-sm font-bold tracking-[0.15em] text-shu">{g.jp}</p>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            {g.en}, {user.name.split(' ')[0]}!
          </h1>
          <p className="mt-1 text-ink-2">{stats.todayPoints >= stats.dailyTarget ? "You Have Completed Today's Target! 🎉" : 'Ready for Your Next Challenge?'}</p>
        </div>
        <Badge tone="kin" className="px-3 py-1 text-sm">
          <Trophy className="size-4" /> {user.level} · {LEVEL_INFO[user.level].name}
        </Badge>
      </div>

      {r.ready && !r.postponed && (
        <ReadyPrompt
          onStart={startLevelTest}
          busy={busy}
          onLater={() => api('/tests/postpone', { body: {} }).then(load).catch(() => {})}
        />
      )}

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card className="relative overflow-hidden p-6">
          <div className="bg-seigaiha pointer-events-none absolute inset-x-0 bottom-0 h-24 opacity-70" />
          <div className="relative flex flex-wrap items-center gap-6">
            <ProgressRing value={stats.todayPoints} max={stats.dailyTarget} size={136} tone={stats.todayPoints >= stats.dailyTarget ? 'matcha' : 'shu'}>
              <div>
                <p className="text-3xl font-extrabold tabular-nums">{stats.todayPoints}</p>
                <p className="text-xs font-bold text-muted">/ {stats.dailyTarget} pts</p>
              </div>
            </ProgressRing>
            <div className="min-w-48 flex-1">
              <p className="text-xs font-bold tracking-wide text-muted uppercase">Today</p>
              <p className="text-xl font-extrabold">
                {stats.todayPoints >= stats.dailyTarget ? 'Daily target reached!' : `${stats.dailyTarget - stats.todayPoints} points to go`}
              </p>
              <p className="mt-1 text-sm text-ink-2">
                {done}/{tasks.length || 5} daily tasks completed
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to="/tasks">
                  <Button size="sm" icon={<Target className="size-4" />}>
                    Today's tasks
                  </Button>
                </Link>
                <Link to="/progress">
                  <Button size="sm" variant="secondary">
                    View progress
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </Card>

        {recommended ? (
          <Card className="flex flex-col p-6">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-shu uppercase">
              <Sparkles className="size-4" /> Recommended lesson
            </div>
            <div className="mt-3 flex items-center gap-4">
              <span className="grid size-14 place-items-center rounded-2xl bg-shu-soft text-shu">
                <CategoryIcon name={recommended.c.icon} className="size-7" />
              </span>
              <div>
                <p className="text-xl font-extrabold">{recommended.c.name}</p>
                <p className="text-sm text-ink-2">
                  {recommended.fresh} new words at {user.level} · starts with <span className="jp font-bold">{recommended.sample.kanji ?? recommended.sample.kana}</span>
                </p>
              </div>
            </div>
            <ProgressBar className="mt-4" value={recommended.total - recommended.fresh} max={recommended.total} tone="matcha" />
            <Link to="/learn" className="mt-auto pt-5">
              <Button className="w-full flex-row-reverse" icon={<ArrowRight className="size-4" />}>
                Start lesson
              </Button>
            </Link>
          </Card>
        ) : (
          <Card className="p-6">
            <p className="text-xl font-extrabold">Excellent Progress!</p>
            <p className="mt-1 text-ink-2">You've studied every word at {user.level}. Take the level test to unlock the next level.</p>
            <Link to="/tests" className="mt-4 inline-block">
              <Button>Go to tests</Button>
            </Link>
          </Card>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Total points" value={stats.totalPoints} icon={<Star className="size-4" />} tone="shu" />
        <StatTile label="Streak" value={`${stats.streak} days`} sub={`Best: ${stats.bestStreak}`} icon={<Flame className="size-4" />} tone="kin" />
        <StatTile label="Words studied" value={stats.wordsSeen} sub={`${stats.wordsLearned} marked learned`} icon={<BookOpen className="size-4" />} tone="ai" />
        <StatTile label="Accuracy" value={`${stats.accuracy}%`} sub={`${stats.answered} answers`} icon={<CheckCircle2 className="size-4" />} tone="matcha" />
      </div>

      <div>
        <h2 className="mb-3 text-xl font-extrabold">Learning sections</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {SECTIONS.map((s, i) => (
            <motion.div key={s.to} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <Link to={s.to} className="group block h-full">
                <Card className="h-full p-5 transition group-hover:-translate-y-0.5 group-hover:border-shu/40">
                  <div className="flex items-start justify-between">
                    <span className="grid size-11 place-items-center rounded-xl bg-shu-soft text-shu transition group-hover:bg-shu group-hover:text-white">
                      <s.icon className="size-5" />
                    </span>
                    <span className="jp font-mincho text-2xl font-bold text-ink/15">{s.jp}</span>
                  </div>
                  <p className="mt-3 font-extrabold">{s.full}</p>
                  <p className="text-sm text-muted">{SECTION_TEXT[s.to]}</p>
                </Card>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
