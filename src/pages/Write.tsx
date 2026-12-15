import { motion } from 'framer-motion';
import { ArrowRight, Eraser, Info, RotateCcw, Send, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Difficulty, HandwritingResult } from '../types';
import type { CategoryId } from '../data/vocabulary';
import { SessionStats } from '../components/Feedback';
import { HandwritingCanvas, INK_SIZE, type HandwritingHandle } from '../components/HandwritingCanvas';
import { PracticeControls } from '../components/PracticeControls';
import { AudioButton, QuestionPrompt } from '../components/QuestionView';
import { TaskProgress, TaskSummary } from '../components/TaskPanel';
import { Badge, Button, Card, ErrorNote, PageHeader, ProgressBar, Spinner, cx } from '../components/ui';
import { useUser } from '../context/AuthContext';
import { usePractice } from '../hooks/usePractice';

function ResultPanel({ r, rate, onRetry, onNext }: { r: HandwritingResult; rate: number; onRetry: () => void; onNext?: () => void }) {
  const wrong = r.cells.filter((c) => c.status === 'incorrect' || c.status === 'missing');
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <Card className={cx('overflow-hidden border-2', r.status === 'uncertain' ? 'border-kin/50' : r.correct ? 'border-matcha/40' : 'border-err/35')}>
        <div className={cx('flex flex-wrap items-center justify-between gap-2 px-5 py-3 font-extrabold', r.status === 'uncertain' ? 'bg-kin-soft text-kin' : r.correct ? 'bg-matcha-soft text-matcha' : 'bg-err-soft text-err')}>
          <span>{r.status === 'uncertain' ? 'Please rewrite' : r.correct ? 'Excellent handwriting!' : 'Keep Practicing!'}</span>
          {r.status === 'graded' && (
            <span className="text-sm">
              Score {r.score}/{r.maxScore}
              {r.points > 0 && <span className="ml-2 rounded-full bg-matcha px-2.5 py-0.5 text-white dark:text-paper">+{r.points} pts</span>}
              {!r.firstAttempt && <span className="ml-2 font-semibold opacity-80">practice attempt</span>}
            </span>
          )}
        </div>
        <div className="grid gap-5 p-5 sm:grid-cols-3">
          <div>
            <p className="text-xs font-bold tracking-[0.15em] text-muted uppercase">Recognised</p>
            <p className="jp mt-1 text-3xl font-bold tracking-wider">{r.recognized}</p>
          </div>
          <div>
            <p className="text-xs font-bold tracking-[0.15em] text-muted uppercase">Correct answer</p>
            <p className="jp mt-1 text-3xl font-bold tracking-wider text-matcha">{r.solution.expected}</p>
            <p className="text-sm text-ai">
              {r.solution.romaji} · <span className="text-ink-2 capitalize">{r.solution.en}</span>
            </p>
          </div>
          <div>
            <p className="text-xs font-bold tracking-[0.15em] text-muted uppercase">Character accuracy</p>
            <p className="mt-1 text-3xl font-extrabold tabular-nums">{r.accuracy}%</p>
            <p className="text-sm text-ink-2">
              Correct characters: {r.cells.filter((c) => c.status === 'correct').length}/{r.cells.length}
            </p>
            <ProgressBar className="mt-2" value={r.accuracy} tone={r.accuracy === 100 ? 'matcha' : 'kin'} />
          </div>
        </div>
        <div className="space-y-2 px-5 pb-5 text-sm text-ink-2">
          <p>{r.message}</p>
          {wrong.length > 0 && (
            <ul className="space-y-1">
              {wrong.map((c) => (
                <li key={c.index} className="rounded-lg bg-surface-2 px-3 py-2">
                  Box {c.index + 1}:{' '}
                  {c.status === 'missing' ? (
                    <>
                      missing — should be <b className="jp text-base">{c.expected}</b>
                    </>
                  ) : (
                    <>
                      looks like <b className="jp text-base">{c.recognized}</b>, should be <b className="jp text-base text-matcha">{c.expected}</b>
                      {c.candidates.length > 1 && <span className="text-muted"> (other guesses: {c.candidates.slice(1, 4).join(' ')})</span>}
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!r.correct && r.status === 'graded' && (
            <p className="flex items-start gap-2 text-xs text-muted">
              <Info className="mt-0.5 size-3.5 shrink-0" /> Tip: write each character large and centred in its own box, following the usual stroke order (top-to-bottom, left-to-right).
            </p>
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">
          <AudioButton text={r.solution.kana} rate={rate} />
          <Button variant="secondary" icon={<RotateCcw className="size-4" />} onClick={onRetry}>
            {r.status === 'uncertain' ? 'Rewrite' : 'Try again'}
          </Button>
          {onNext && r.status === 'graded' && (
            <Button icon={<ArrowRight className="size-4" />} className="flex-row-reverse" onClick={onNext}>
              Next word
            </Button>
          )}
        </div>
      </Card>
    </motion.div>
  );
}

export default function Write() {
  const user = useUser();
  const [params] = useSearchParams();
  const taskRunId = params.get('task');
  const [difficulty, setDifficulty] = useState<Difficulty>(user.settings.difficulty);
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [empty, setEmpty] = useState(true);
  const canvas = useRef<HandwritingHandle>(null);
  const p = usePractice<HandwritingResult>('write', { mode: 'write', difficulty, categories: category === 'all' ? [] : [category], taskRunId });
  const { question: q, result } = p;

  useEffect(() => {
    canvas.current?.clear();
    setEmpty(true);
  }, [q?.id]);

  async function submit() {
    if (!canvas.current || canvas.current.isEmpty()) return p.setError('Write your answer in the boxes first.');
    const res = await p.submitWrite({ cells: canvas.current.cells(), cellWidth: INK_SIZE, cellHeight: INK_SIZE });
    if (res?.status === 'uncertain') {
      // keep the readable characters, clear the unclear ones
      canvas.current.clearCells(res.cells.filter((c) => c.status === 'uncertain').map((c) => c.index));
    }
  }

  function retry() {
    canvas.current?.clear();
    setEmpty(true);
    p.retry();
  }

  return (
    <div>
      <PageHeader jp="書く · Write Japanese" title="Write Japanese" subtitle="Write with your finger, mouse or stylus. Your handwriting is recognised character by character." />
      {taskRunId && <TaskProgress run={p.run} onFinish={p.finishTask} />}
      {p.finished ? (
        <TaskSummary run={p.finished} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-5">
            <Card className="p-5 sm:p-8">
              {p.loading && !q ? (
                <Spinner />
              ) : p.taskComplete && !q ? (
                <div className="py-10 text-center">
                  <p className="text-xl font-extrabold">All words written!</p>
                  <Button className="mt-5" variant="indigo" onClick={p.finishTask}>
                    Finish task
                  </Button>
                </div>
              ) : q ? (
                <>
                  <QuestionPrompt q={q} rate={user.settings.speechRate} playAudio={false} />
                  <div className="mt-2 flex justify-center gap-2">
                    <Badge>{q.cells} character{q.cells === 1 ? '' : 's'}</Badge>
                    <Badge tone="ai" className="capitalize">{q.script}</Badge>
                  </div>
                  <div className="mt-6">
                    <HandwritingCanvas
                      ref={canvas}
                      count={q.cells ?? 1}
                      results={result?.cells}
                      disabled={p.submitting || (result?.status === 'graded')}
                      onInk={() => setEmpty(false)}
                    />
                  </div>
                  {!(result?.status === 'graded') && (
                    <div className="mt-6 flex flex-wrap justify-center gap-2">
                      <Button variant="secondary" icon={<Undo2 className="size-4" />} onClick={() => canvas.current?.undo()}>
                        Undo
                      </Button>
                      <Button
                        variant="secondary"
                        icon={<Eraser className="size-4" />}
                        onClick={() => {
                          canvas.current?.clear();
                          setEmpty(true);
                        }}
                      >
                        Clear
                      </Button>
                      <Button icon={<Send className="size-4" />} onClick={submit} loading={p.submitting} disabled={empty}>
                        Submit
                      </Button>
                    </div>
                  )}
                </>
              ) : null}
              {p.error && (
                <div className="mt-6">
                  <ErrorNote message={p.error} onRetry={q ? undefined : p.next} />
                </div>
              )}
            </Card>
            {result && (
              <ResultPanel
                r={result}
                rate={user.settings.speechRate}
                onRetry={result.status === 'uncertain' ? p.retry : retry}
                onNext={p.taskComplete ? undefined : p.next}
              />
            )}
          </div>
          <aside className="space-y-4">
            <SessionStats {...p.stats} />
            {!taskRunId && (
              <Card className="p-4">
                <PracticeControls difficulty={difficulty} onDifficulty={setDifficulty} category={category} onCategory={setCategory} />
                <p className="mt-3 text-xs text-muted">Advanced difficulty asks for kanji where a word has one.</p>
              </Card>
            )}
            <Card className="space-y-2 p-4 text-sm text-ink-2">
              <p className="font-bold text-ink">How it works</p>
              <p>Write one character per box. When you submit, each box is sent to a Japanese handwriting recogniser (hiragana, katakana and kanji).</p>
              <p>A correct word earns up to +20 points, scored by how many characters were recognised correctly. If a character can't be read, you'll be asked to rewrite it — it won't be marked wrong.</p>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
