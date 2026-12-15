import { Award, Clock, GraduationCap, Lock, Play, RotateCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PASS_PERCENT, TEST_LENGTHS, type Stats } from '../types';
import { LEVELS, LEVEL_INFO, levelIndex, type Level } from '../data/vocabulary';
import { Badge, Button, Card, ErrorNote, PageHeader, Segmented, Spinner, cx } from '../components/ui';
import { errorMessage } from '../utils/errors';
import { postponeLevelTest } from '../utils/scoring';
import { createTest, getTestsOverview } from '../utils/testEngine';
import { useUser } from '../context/AuthContext';

interface Overview {
  readiness: Stats['levelReadiness'];
  active: { id: string; kind: string; level: Level } | null;
  history: { id: string; kind: string; level: Level; total: number; correct: number; score: number; passed: boolean; timeTakenSec: number; submittedAt: string }[];
  level: Level;
}

const KIND_LABEL: Record<string, string> = { level: 'Level test', lesson: 'Lesson test', quiz: 'Vocabulary quiz', placement: 'Placement check' };

export function fmtTime(sec: number) {
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

export function ReadyPrompt({ onStart, onLater, busy }: { onStart: () => void; onLater: () => void; busy?: boolean }) {
  return (
    <Card className="mb-6 flex flex-wrap items-center gap-4 border-shu/30 bg-shu-soft/50 p-5">
      <span className="grid size-12 place-items-center rounded-2xl bg-shu text-white">
        <GraduationCap className="size-6" />
      </span>
      <div className="min-w-56 flex-1">
        <p className="font-extrabold">You have completed your learning activities. Are you ready to take your Japanese test?</p>
        <p className="text-sm text-ink-2">Passing the level test is required to complete this level and unlock the next one.</p>
      </div>
      <div className="flex gap-2">
        <Button onClick={onStart} loading={busy}>
          Start Test
        </Button>
        <Button variant="secondary" onClick={onLater}>
          Take Test Later
        </Button>
      </div>
    </Card>
  );
}

export default function Tests() {
  const user = useUser();
  const navigate = useNavigate();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [level, setLevel] = useState<Level>(user.unlockedLevel);
  const [length, setLength] = useState(20);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    try {
      setData(getTestsOverview());
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);
  useEffect(load, [load]);

  async function start(lv = level, questions = length) {
    setBusy(true);
    setError('');
    try {
      const t = createTest({ kind: 'level', level: lv, questions });
      navigate(`/tests/${t.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  async function postpone() {
    postponeLevelTest();
    load();
  }

  if (!data) return error ? <ErrorNote message={error} onRetry={load} /> : <Spinner />;
  const r = data.readiness;
  const unlocksNext = level === user.unlockedLevel && length >= 20 && user.unlockedLevel !== 'N1';

  return (
    <div>
      <PageHeader jp="試験 · Tests" title="Japanese Knowledge Tests" subtitle="Timed tests built from the vocabulary you've studied. Pass to complete a level." />
      {r.ready && !r.postponed && <ReadyPrompt onStart={() => start(user.unlockedLevel, 20)} onLater={postpone} busy={busy} />}
      {data.active && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="font-semibold">
            You have an unfinished {KIND_LABEL[data.active.kind]?.toLowerCase()} ({data.active.level}). The timer is still running!
          </p>
          <Link to={`/tests/${data.active.id}`}>
            <Button size="sm" variant="indigo" icon={<Play className="size-4" />}>
              Resume test
            </Button>
          </Link>
        </Card>
      )}
      {error && (
        <div className="mb-4">
          <ErrorNote message={error} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="p-6">
          <h2 className="text-xl font-extrabold">Start a level test</h2>
          <p className="mt-1 text-sm text-ink-2">
            Questions include Japanese → English, English → Japanese, Romaji → Japanese, multiple choice and fill in the blanks. Pass mark: {PASS_PERCENT}%.
          </p>

          <p className="mt-6 mb-2 text-xs font-bold tracking-wide text-muted uppercase">Level</p>
          <Segmented
            value={level}
            onChange={setLevel}
            options={LEVELS.map((l) => ({
              value: l,
              disabled: levelIndex(l) > levelIndex(user.unlockedLevel),
              label: (
                <>
                  {levelIndex(l) > levelIndex(user.unlockedLevel) && <Lock className="size-3" />}
                  {l}
                </>
              ),
            }))}
          />
          <p className="mt-2 text-sm text-ink-2">
            {level} · {LEVEL_INFO[level].name}
          </p>

          <p className="mt-6 mb-2 text-xs font-bold tracking-wide text-muted uppercase">Length & timer</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {TEST_LENGTHS.map((t) => (
              <button
                key={t.questions}
                onClick={() => setLength(t.questions)}
                className={cx('rounded-2xl border-2 p-3 text-left transition', length === t.questions ? 'border-shu bg-shu-soft' : 'border-line hover:border-ink-2')}
              >
                <p className="text-lg font-extrabold">{t.questions} questions</p>
                <p className="flex items-center gap-1 text-sm text-ink-2">
                  <Clock className="size-3.5" /> {t.minutes} minutes
                </p>
              </button>
            ))}
          </div>
          <p className={cx('mt-4 rounded-xl px-4 py-3 text-sm', unlocksNext ? 'bg-matcha-soft text-matcha' : 'bg-surface-2 text-ink-2')}>
            {unlocksNext
              ? `Pass this test to complete ${level} and unlock ${LEVELS[levelIndex(level) + 1]}. +50 bonus points.`
              : level !== user.unlockedLevel
                ? 'Practice test for a level you have already completed.'
                : user.unlockedLevel === 'N1'
                  ? 'N1 is the highest level — pass to prove your mastery! +50 bonus points.'
                  : 'Choose 20+ questions for a test that can unlock the next level.'}
          </p>
          <Button className="mt-6 w-full sm:w-auto" size="lg" icon={<Play className="size-5" />} onClick={() => start()} loading={busy}>
            Start test
          </Button>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <p className="text-xs font-bold tracking-wide text-muted uppercase">Level progress</p>
            <p className="mt-1 text-2xl font-extrabold">
              {user.unlockedLevel} · {LEVEL_INFO[user.unlockedLevel].name}
            </p>
            <p className="mt-2 text-sm text-ink-2">
              Lessons completed at this level: <b>{Math.min(r.lessonsAtLevel, r.required)}</b>/{r.required}
            </p>
            <p className="mt-1 text-sm text-ink-2">
              {r.passed ? 'Level test passed ✓' : r.ready ? 'Ready for the level test!' : 'Complete more lessons to unlock the level test prompt.'}
            </p>
          </Card>
          <Card className="p-5">
            <p className="mb-3 font-extrabold">Previous results</p>
            {data.history.length === 0 ? (
              <p className="text-sm text-ink-2">No tests taken yet.</p>
            ) : (
              <ul className="space-y-2">
                {data.history.slice(0, 8).map((h) => (
                  <li key={h.id}>
                    <Link to={`/tests/${h.id}`} className="flex items-center justify-between gap-3 rounded-xl px-2 py-1.5 hover:bg-surface-2">
                      <span>
                        <span className="block text-sm font-bold">
                          {KIND_LABEL[h.kind]} · {h.level}
                        </span>
                        <span className="text-xs text-muted">
                          {new Date(h.submittedAt).toLocaleDateString()} · {h.correct}/{h.total} · {fmtTime(h.timeTakenSec ?? 0)}
                        </span>
                      </span>
                      <Badge tone={h.passed ? 'matcha' : 'err'}>
                        {h.passed ? <Award className="size-3" /> : <RotateCw className="size-3" />} {h.score}%
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
