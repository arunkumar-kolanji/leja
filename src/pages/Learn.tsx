import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, ChevronLeft, Eye, Flag, Lock, Settings2, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { LessonSummary, Settings, TestSession, WordProgress } from '../../shared/types';
import { CATEGORIES, LEVELS, LEVEL_INFO, WORDS, levelIndex, type Category, type Level, type Word } from '../../shared/vocab';
import { CategoryIcon } from '../components/CategoryIcon';
import { TaskSummary } from '../components/TaskPanel';
import { Badge, Button, Card, ErrorNote, Modal, PageHeader, ProgressBar, Segmented, Select, Spinner, Toggle, cx } from '../components/ui';
import { api, errorMessage } from '../lib/api';
import { useAuth, useUser } from '../lib/auth';
import { speak } from '../lib/speech';

function LessonSettings({ settings, onChange }: { settings: Settings; onChange: (s: Partial<Settings>) => void }) {
  return (
    <div className="divide-y divide-line">
      <Toggle label="Show Romaji" description="Latin-letter reading under each word" checked={settings.showRomaji} onChange={(v) => onChange({ showRomaji: v })} />
      <Toggle label="Show English meaning" checked={settings.showEnglish} onChange={(v) => onChange({ showEnglish: v })} />
      <Toggle label="Play Japanese pronunciation" checked={settings.playAudio} onChange={(v) => onChange({ playAudio: v })} />
      <Toggle label="Auto-play pronunciation" description="Speak each word when the card opens" checked={settings.autoPlay} onChange={(v) => onChange({ autoPlay: v })} />
      <div className="grid grid-cols-2 gap-3 pt-3">
        <Select label="Difficulty" value={settings.difficulty} onChange={(v) => onChange({ difficulty: v as Settings['difficulty'] })}>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </Select>
        <Select label="Words per lesson" value={String(settings.wordsPerLesson)} onChange={(v) => onChange({ wordsPerLesson: Number(v) })}>
          {[5, 8, 10, 12, 15, 20].map((n) => (
            <option key={n} value={n}>
              {n} words
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}

function WordCard({ word, settings, revealed, onReveal }: { word: Word; settings: Settings; revealed: boolean; onReveal: () => void }) {
  const advanced = settings.difficulty === 'advanced';
  const main = settings.difficulty === 'beginner' ? word.kana : word.kanji ?? word.kana;
  const showReading = main !== word.kana && (!advanced || revealed);
  return (
    <div className="text-center">
      <div className="mb-6 flex justify-center gap-2">
        <Badge tone="kin">{word.level}</Badge>
        {word.kind === 'kana' && <Badge tone="ai">{word.cat === 'katakana' ? 'Katakana' : 'Hiragana'}</Badge>}
      </div>
      <p className={cx('jp h-7 text-xl text-muted', !showReading && 'invisible')}>{word.kana}</p>
      <p className={cx('jp font-bold', [...main].length > 6 ? 'text-5xl sm:text-6xl' : 'text-7xl sm:text-8xl')}>{main}</p>
      {settings.difficulty === 'beginner' && word.kanji && <p className="jp mt-2 text-lg text-muted">{word.kanji}</p>}
      <div className="mt-6 min-h-16 space-y-1">
        {settings.showRomaji && (!advanced || revealed) && <p className="text-xl font-semibold text-ai">{word.romaji}</p>}
        {settings.showEnglish && (!advanced || revealed) && <p className="text-lg text-ink-2 capitalize">{word.meanings.join(' · ')}</p>}
        {advanced && !revealed && (
          <Button variant="ghost" size="sm" icon={<Eye className="size-4" />} onClick={onReveal}>
            Reveal reading & meaning
          </Button>
        )}
      </div>
    </div>
  );
}

export default function Learn() {
  const user = useUser();
  const { updateProfile, setTotals } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const taskRunId = params.get('task');
  const [level, setLevel] = useState<Level>(user.level);
  const [progress, setProgress] = useState<Map<string, WordProgress>>(new Map());
  const [lesson, setLesson] = useState<{ category: Category; level: Level; words: Word[]; review: boolean } | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [summary, setSummary] = useState<LessonSummary | null>(null);
  const [completing, setCompleting] = useState(false);
  const [startingTest, setStartingTest] = useState(false);
  const viewed = useRef(new Set<string>());
  const [viewedCount, setViewedCount] = useState(0);
  const settings = user.settings;

  const loadProgress = useCallback(() => {
    api<WordProgress[]>('/words/progress')
      .then((rows) => setProgress(new Map(rows.map((r) => [r.wordId, r]))))
      .catch(() => {});
  }, []);
  useEffect(loadProgress, [loadProgress]);

  const startLesson = useCallback(
    async (category: Category, lv: Level, size?: number) => {
      setLoading(true);
      setError('');
      try {
        const res = await api<{ words: Word[]; review: boolean }>(`/lessons/next?category=${category.id}&level=${lv}${size ? `&size=${size}` : ''}`);
        if (!res.words.length) throw new Error('No words in this category at this level yet.');
        viewed.current = new Set();
        setViewedCount(0);
        setIndex(0);
        setRevealed(false);
        setSummary(null);
        setLesson({ category, level: lv, words: res.words, review: res.review });
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Task mode: pick a category with at least 10 words, preferring unfinished ones at the current level.
  useEffect(() => {
    if (!taskRunId || lesson) return;
    const levels = [user.level, ...LEVELS.filter((l) => l !== user.level && levelIndex(l) <= levelIndex(user.unlockedLevel))];
    for (const lv of levels) {
      const candidates = CATEGORIES.map((c) => ({ c, words: WORDS.filter((w) => w.cat === c.id && w.level === lv) })).filter((x) => x.words.length >= 10);
      if (!candidates.length) continue;
      const fresh = candidates.find((x) => x.words.some((w) => !progress.get(w.id)));
      const pick = fresh ?? candidates[0];
      startLesson(pick.c, lv, 10);
      return;
    }
  }, [taskRunId, lesson, user.level, user.unlockedLevel, progress, startLesson]);

  const word = lesson?.words[index];

  // Record each card view once, and auto-play if enabled.
  useEffect(() => {
    if (!word) return;
    setRevealed(false);
    if (!viewed.current.has(word.id)) {
      viewed.current.add(word.id);
      setViewedCount(viewed.current.size);
      api('/lessons/view', { body: { wordId: word.id } }).catch(() => {});
    }
    if (settings.playAudio && settings.autoPlay) speak(word.kana, settings.speechRate);
  }, [word, settings.playAudio, settings.autoPlay, settings.speechRate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!lesson || summary || (e.target as HTMLElement).tagName === 'SELECT') return;
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(lesson.words.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lesson, summary]);

  async function mark(status: 'learned' | 'difficult') {
    if (!word) return;
    const current = progress.get(word.id)?.status;
    const next = current === status ? 'seen' : status;
    setProgress((m) => new Map(m).set(word.id, { wordId: word.id, views: 1, correct: 0, incorrect: 0, ...m.get(word.id), status: next }));
    api('/lessons/mark', { body: { wordId: word.id, status: next } }).catch((err) => setError(errorMessage(err)));
  }

  async function complete() {
    if (!lesson) return;
    setCompleting(true);
    setError('');
    try {
      const res = await api<LessonSummary>('/lessons/complete', { body: { wordIds: lesson.words.map((w) => w.id), taskRunId: taskRunId ?? undefined } });
      setSummary(res);
      setTotals(res.totals);
      loadProgress();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setCompleting(false);
    }
  }

  async function takeTest() {
    if (!lesson) return;
    setStartingTest(true);
    try {
      const t = await api<TestSession>('/tests', { body: { kind: 'lesson', wordIds: lesson.words.map((w) => w.id) } });
      navigate(`/tests/${t.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setStartingTest(false);
    }
  }

  function exitLesson() {
    setLesson(null);
    setSummary(null);
    if (taskRunId) {
      params.delete('task');
      setParams(params);
    }
  }

  const categoryStats = useMemo(
    () =>
      CATEGORIES.map((c) => {
        const words = WORDS.filter((w) => w.cat === c.id && w.level === level);
        const learned = words.filter((w) => progress.get(w.id)?.status === 'learned').length;
        const seen = words.filter((w) => progress.has(w.id)).length;
        return { c, total: words.length, learned, seen };
      }),
    [level, progress],
  );

  const saveSettings = (s: Partial<Settings>) => updateProfile({ settings: s }).catch((err) => setError(errorMessage(err)));

  // ---------- task summary ----------
  if (summary?.task) {
    return (
      <div>
        <PageHeader jp="学ぶ · Learn Japanese" title="Lesson complete" />
        <TaskSummary run={summary.task} />
      </div>
    );
  }

  // ---------- lesson view ----------
  if (lesson && word) {
    const last = index === lesson.words.length - 1;
    const allViewed = viewedCount >= lesson.words.length;
    const status = progress.get(word.id)?.status;
    return (
      <div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" size="sm" icon={<ChevronLeft className="size-4" />} onClick={exitLesson}>
            All categories
          </Button>
          <div className="flex items-center gap-2">
            <Badge tone="shu">
              <CategoryIcon name={lesson.category.icon} className="size-3.5" /> {lesson.category.name}
            </Badge>
            {lesson.review && <Badge tone="ai">Review</Badge>}
            <Button variant="secondary" size="sm" icon={<Settings2 className="size-4" />} onClick={() => setShowSettings(true)}>
              Preferences
            </Button>
          </div>
        </div>

        <div className="mx-auto max-w-2xl">
          <div className="mb-3 flex items-center gap-3">
            <ProgressBar value={index + 1} max={lesson.words.length} />
            <span className="shrink-0 text-sm font-bold tabular-nums text-ink-2">
              {index + 1} / {lesson.words.length}
            </span>
          </div>
          <Card className="relative overflow-hidden px-6 py-12 sm:px-12">
            <div className="bg-seigaiha pointer-events-none absolute inset-x-0 bottom-0 h-24 opacity-60" />
            <AnimatePresence mode="wait">
              <motion.div key={word.id} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.22 }} className="relative">
                <WordCard word={word} settings={settings} revealed={revealed} onReveal={() => setRevealed(true)} />
              </motion.div>
            </AnimatePresence>
            {settings.playAudio && (
              <div className="relative mt-6 flex justify-center">
                <button
                  onClick={() => speak(word.kana, settings.speechRate)}
                  className="flex items-center gap-2 rounded-full bg-shu-soft px-5 py-2.5 font-bold text-shu transition hover:brightness-95 active:scale-95"
                >
                  <Volume2 className="size-5" /> Listen
                </button>
              </div>
            )}
          </Card>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <Button variant={status === 'learned' ? 'success' : 'secondary'} icon={<Check className="size-4" />} onClick={() => mark('learned')}>
              {status === 'learned' ? 'Learned' : 'Mark as learned'}
            </Button>
            <Button variant={status === 'difficult' ? 'danger' : 'secondary'} icon={<Flag className="size-4" />} onClick={() => mark('difficult')}>
              {status === 'difficult' ? 'Difficult' : 'Mark as difficult'}
            </Button>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3">
            <Button variant="secondary" icon={<ArrowLeft className="size-4" />} disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
              Previous
            </Button>
            <div className="hidden gap-1.5 sm:flex">
              {lesson.words.map((w, i) => (
                <button
                  key={w.id}
                  onClick={() => setIndex(i)}
                  aria-label={`Card ${i + 1}`}
                  className={cx('h-2 rounded-full transition-all', i === index ? 'w-6 bg-shu' : viewed.current.has(w.id) ? 'w-2 bg-ink-2/40' : 'w-2 bg-line')}
                />
              ))}
            </div>
            {last ? (
              <Button variant="success" onClick={complete} loading={completing} disabled={!allViewed} icon={<Check className="size-4" />}>
                Finish lesson
              </Button>
            ) : (
              <Button icon={<ArrowRight className="size-4" />} className="flex-row-reverse" onClick={() => setIndex((i) => i + 1)}>
                Next
              </Button>
            )}
          </div>
          {last && !allViewed && <p className="mt-2 text-right text-xs text-muted">View every card to finish the lesson.</p>}
          {error && (
            <div className="mt-4">
              <ErrorNote message={error} />
            </div>
          )}
        </div>

        <Modal open={showSettings} onClose={() => setShowSettings(false)} title="Learning preferences">
          <LessonSettings settings={settings} onChange={saveSettings} />
        </Modal>

        <Modal open={!!summary && !summary.task} onClose={exitLesson} title={summary?.message}>
          {summary && (
            <div>
              <p className="text-ink-2">
                You studied {lesson.words.length} words ({summary.newWords} new).{' '}
                {summary.lessonPoints > 0 ? (
                  <b className="text-matcha">+{summary.lessonPoints} points!</b>
                ) : (
                  'Review lessons help memory but only lessons with mostly new words earn points.'
                )}
              </p>
              <div className="mt-5 rounded-2xl bg-surface-2 p-5 text-center">
                <p className="text-lg font-extrabold">Would you like to take a quick test?</p>
                <p className="mt-1 text-sm text-ink-2">A short timed quiz on the words from this lesson (+10 per correct answer).</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button onClick={takeTest} loading={startingTest}>
                    Take Test
                  </Button>
                  <Button variant="secondary" onClick={exitLesson}>
                    Skip for Now
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Modal>
      </div>
    );
  }

  // ---------- category browser ----------
  return (
    <div>
      <PageHeader
        jp="学ぶ · Learn Japanese"
        title="Learn Japanese"
        subtitle="Pick a category and study vocabulary card by card — Japanese, romaji and English."
        actions={
          <Button variant="secondary" icon={<Settings2 className="size-4" />} onClick={() => setShowSettings(true)}>
            Preferences
          </Button>
        }
      />
      <div className="mb-5 flex flex-wrap items-center gap-3">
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
        <p className="text-sm text-ink-2">
          <b>{LEVEL_INFO[level].name}</b> — {LEVEL_INFO[level].description}
        </p>
      </div>
      {taskRunId && loading && <Spinner label="Preparing your 10-word lesson…" />}
      {error && (
        <div className="mb-4">
          <ErrorNote message={error} />
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categoryStats.map(({ c, total, learned, seen }) => (
          <button
            key={c.id}
            disabled={!total || loading}
            onClick={() => startLesson(c, level)}
            className="group rounded-2xl border border-line bg-surface p-4 text-left shadow-card transition hover:-translate-y-0.5 hover:border-shu/40 disabled:pointer-events-none disabled:opacity-45"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-shu-soft text-shu transition group-hover:bg-shu group-hover:text-white">
                <CategoryIcon name={c.icon} className="size-5" />
              </span>
              <span className="jp text-lg font-bold text-ink/20">{c.jp}</span>
            </div>
            <p className="mt-3 font-extrabold">{c.name}</p>
            <p className="text-sm text-muted">{total ? c.description : `No ${level} words in this category`}</p>
            {total > 0 && (
              <div className="mt-3 flex items-center gap-2">
                <ProgressBar value={learned} max={total} tone="matcha" />
                <span className="shrink-0 text-xs font-bold text-muted tabular-nums">
                  {learned}/{total}
                </span>
              </div>
            )}
            {seen > 0 && <p className="mt-1 text-xs text-muted">{seen} studied</p>}
          </button>
        ))}
      </div>
      <Modal open={showSettings} onClose={() => setShowSettings(false)} title="Learning preferences">
        <LessonSettings settings={settings} onChange={saveSettings} />
      </Modal>
    </div>
  );
}
