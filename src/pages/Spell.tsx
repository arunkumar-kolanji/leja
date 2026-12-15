import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Difficulty, Mode } from '../types';
import type { CategoryId } from '../data/vocabulary';
import { Feedback, SessionStats } from '../components/Feedback';
import { PracticeControls } from '../components/PracticeControls';
import { AnswerInput, QuestionPrompt } from '../components/QuestionView';
import { TaskProgress, TaskSummary } from '../components/TaskPanel';
import { Button, Card, ErrorNote, PageHeader, Spinner, cx } from '../components/ui';
import { useUser } from '../context/AuthContext';
import { speak } from '../utils/speech';
import { usePractice } from '../hooks/usePractice';

const MODES: { value: Mode | 'mixed'; label: string; jp: string; desc: string }[] = [
  { value: 'mixed', label: 'Mixed', jp: '混合', desc: 'A bit of everything' },
  { value: 'en2ja', label: 'English → Japanese', jp: '英→日', desc: 'Type the Japanese word' },
  { value: 'ja2romaji', label: 'Japanese → Romaji', jp: '日→ロ', desc: 'Read and romanize' },
  { value: 'romaji2ja', label: 'Romaji → Japanese', jp: 'ロ→日', desc: 'Spell from the sound' },
  { value: 'missing', label: 'Missing Character', jp: '欠字', desc: 'Pick the missing kana' },
  { value: 'mc', label: 'Multiple Choice', jp: '選択', desc: 'Choose the meaning' },
  { value: 'blanks', label: 'Fill in the Blanks', jp: '穴埋め', desc: 'Type the missing kana' },
];

export default function Spell() {
  const user = useUser();
  const [params] = useSearchParams();
  const taskRunId = params.get('task');
  const [mode, setMode] = useState<Mode | 'mixed'>('mixed');
  const [difficulty, setDifficulty] = useState<Difficulty>(user.settings.difficulty);
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [answer, setAnswer] = useState('');
  const p = usePractice('spell', { mode: taskRunId ? 'mixed' : mode, difficulty, categories: category === 'all' ? [] : [category], taskRunId });
  const { question: q, result } = p;
  const rate = user.settings.speechRate;

  useEffect(() => {
    setAnswer('');
  }, [q?.id]);
  useEffect(() => {
    if (result?.correct && user.settings.playAudio && user.settings.autoPlay) speak(result.solution.kana, rate);
  }, [result, user.settings.playAudio, user.settings.autoPlay, rate]);

  async function submit(v: string) {
    if (!v.trim() || p.submitting) return;
    await p.submit({ answer: v });
  }

  return (
    <div>
      <PageHeader jp="綴る · Spell Japanese" title="Spell Japanese" subtitle="Strengthen your spelling and character recognition with six game modes." />
      {taskRunId && <TaskProgress run={p.run} onFinish={p.finishTask} />}
      {p.finished ? (
        <TaskSummary run={p.finished} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-5">
            {!taskRunId && (
              <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
                {MODES.map((m) => (
                  <button
                    key={m.value}
                    onClick={() => setMode(m.value)}
                    className={cx(
                      'shrink-0 rounded-2xl border-2 px-4 py-2.5 text-left transition',
                      mode === m.value ? 'border-shu bg-shu-soft' : 'border-line bg-surface hover:border-ink-2',
                    )}
                  >
                    <span className="block text-sm font-extrabold">{m.label}</span>
                    <span className="block text-xs text-muted">{m.desc}</span>
                  </button>
                ))}
              </div>
            )}
            <Card className="p-6 sm:p-10">
              {p.loading && !q ? (
                <Spinner />
              ) : p.taskComplete && !q ? (
                <div className="py-10 text-center">
                  <p className="text-xl font-extrabold">All questions answered!</p>
                  <p className="mt-1 text-ink-2">Finish the task to see your results.</p>
                  <Button className="mt-5" variant="indigo" onClick={p.finishTask}>
                    Finish task
                  </Button>
                </div>
              ) : q ? (
                <AnimatePresence mode="wait">
                  <motion.div key={q.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                    <QuestionPrompt q={q} rate={rate} playAudio={user.settings.playAudio} />
                    <div className="mx-auto mt-8 max-w-xl">
                      <AnswerInput
                        q={q}
                        value={answer}
                        onChange={setAnswer}
                        onSubmit={submit}
                        locked={!!result || p.submitting}
                        solution={result?.solution}
                        romajiInput={user.settings.romajiInput}
                      />
                    </div>
                  </motion.div>
                </AnimatePresence>
              ) : null}
              {p.error && (
                <div className="mt-6">
                  <ErrorNote message={p.error} onRetry={q ? undefined : p.next} />
                </div>
              )}
            </Card>
            {result && (
              <Feedback
                {...result}
                rate={rate}
                onRetry={
                  q?.mode === 'mc' || q?.mode === 'missing'
                    ? undefined
                    : () => {
                        setAnswer('');
                        p.retry();
                      }
                }
                onNext={p.taskComplete ? undefined : p.next}
              />
            )}
          </div>
          <aside className="space-y-4">
            <SessionStats {...p.stats} />
            {!taskRunId && (
              <Card className="p-4">
                <PracticeControls difficulty={difficulty} onDifficulty={setDifficulty} category={category} onCategory={setCategory} />
              </Card>
            )}
            <Card className="p-4 text-sm text-ink-2">
              <p className="font-bold text-ink">How scoring works</p>
              <p className="mt-1">+10 points for each correct answer on your first try. Retries are for practice and don't earn points.</p>
              <p className="mt-2">No Japanese keyboard? Type romaji and it turns into kana automatically.</p>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
