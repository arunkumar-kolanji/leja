import { AnimatePresence, motion } from 'framer-motion';
import { Ear, Keyboard, Mic, MicOff, Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Difficulty, Mode } from '../types';
import type { CategoryId } from '../data/vocabulary';
import { Feedback, SessionStats } from '../components/Feedback';
import { PracticeControls } from '../components/PracticeControls';
import { AnswerInput, AudioButton, QuestionPrompt, decodeAudio } from '../components/QuestionView';
import { TaskProgress, TaskSummary } from '../components/TaskPanel';
import { Badge, Button, Card, ErrorNote, PageHeader, ProgressBar, Segmented, Spinner, cx } from '../components/ui';
import { useUser } from '../context/AuthContext';
import { recognitionSupported, speak, useJapaneseVoice, useSpeechRecognition } from '../utils/speech';
import { usePractice } from '../hooks/usePractice';

type Tab = 'say' | 'type' | 'listen';

export default function Speak() {
  const user = useUser();
  const [params] = useSearchParams();
  const taskRunId = params.get('task');
  const [tab, setTab] = useState<Tab>(recognitionSupported ? 'say' : 'type');
  const [direction, setDirection] = useState<'en2ja' | 'ja2en'>('en2ja');
  const [difficulty, setDifficulty] = useState<Difficulty>(user.settings.difficulty);
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [answer, setAnswer] = useState('');
  const voice = useJapaneseVoice();
  const rec = useSpeechRecognition();
  const rate = user.settings.speechRate;

  const effectiveTab: Tab = taskRunId ? (recognitionSupported ? 'say' : 'listen') : tab;
  const mode: Mode = effectiveTab === 'say' ? 'say' : effectiveTab === 'listen' ? 'listen' : direction;
  const p = usePractice('speak', { mode, difficulty, categories: category === 'all' ? [] : [category], taskRunId });
  const { question: q, result } = p;

  useEffect(() => {
    setAnswer('');
  }, [q?.id]);
  // Auto-play: listening questions always play; others follow the user's auto-play setting.
  useEffect(() => {
    if (!q) return;
    if (q.mode === 'listen') speak(decodeAudio(q), rate);
    else if (q.mode === 'say' && user.settings.autoPlay && user.settings.playAudio) speak(q.kana ?? q.ja ?? '', rate);
  }, [q, rate, user.settings.autoPlay, user.settings.playAudio]);

  async function record() {
    p.setError('');
    try {
      const transcripts = await rec.listen();
      await p.submit({ transcripts });
    } catch (err) {
      p.setError((err as Error).message);
    }
  }

  const tabs = [
    { value: 'say' as Tab, label: <><Mic className="size-4" /> Say it</>, disabled: !recognitionSupported },
    { value: 'type' as Tab, label: <><Keyboard className="size-4" /> Type it</> },
    { value: 'listen' as Tab, label: <><Ear className="size-4" /> Listen</> },
  ];

  return (
    <div>
      <PageHeader
        jp="話す · Speak Japanese"
        title="Speak Japanese"
        subtitle="Recognise Japanese words, hear their pronunciation and practise saying them aloud."
      />
      {taskRunId && <TaskProgress run={p.run} onFinish={p.finishTask} />}
      {!voice.hasVoice && voice.supported && (
        <p className="mb-4 rounded-xl bg-kin-soft px-4 py-3 text-sm text-kin">
          No Japanese voice was found on this device, so pronunciation may sound off. Install a Japanese voice in your OS speech settings, or use Chrome/Edge which include one.
        </p>
      )}
      {p.finished ? (
        <TaskSummary run={p.finished} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-5">
            {!taskRunId && (
              <div className="flex flex-wrap items-center gap-3">
                <Segmented value={tab} onChange={setTab} options={tabs} />
                {tab === 'type' && (
                  <Segmented
                    size="sm"
                    value={direction}
                    onChange={setDirection}
                    options={[
                      { value: 'en2ja', label: 'English → Japanese' },
                      { value: 'ja2en', label: 'Japanese → English' },
                    ]}
                  />
                )}
              </div>
            )}
            {!recognitionSupported && (
              <p className="flex items-center gap-2 text-sm text-muted">
                <MicOff className="size-4" /> Speech recognition isn't available in this browser — use Chrome, Edge or Safari for the speaking exercise.
              </p>
            )}
            <Card className="p-6 sm:p-10">
              {p.loading && !q ? (
                <Spinner />
              ) : p.taskComplete && !q ? (
                <div className="py-10 text-center">
                  <p className="text-xl font-extrabold">All exercises done!</p>
                  <Button className="mt-5" variant="indigo" onClick={p.finishTask}>
                    Finish task
                  </Button>
                </div>
              ) : q ? (
                <AnimatePresence mode="wait">
                  <motion.div key={q.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                    {q.mode === 'say' ? (
                      <div className="text-center">
                        <div className="mb-5 flex justify-center gap-2">
                          <Badge tone="ai">Pronunciation</Badge>
                          <Badge tone="kin">{q.level}</Badge>
                        </div>
                        {q.ja !== q.kana && <p className="jp text-lg text-muted">{q.kana}</p>}
                        <p className="jp text-6xl font-bold sm:text-7xl">{q.ja}</p>
                        {q.romaji && <p className="mt-3 text-lg font-semibold text-ai">{q.romaji}</p>}
                        <p className="mt-1 text-ink-2 capitalize">{q.en}</p>
                        <div className="mt-6 flex flex-col items-center gap-5">
                          <AudioButton text={q.kana ?? ''} rate={rate} label="Hear it first" />
                          <button
                            onClick={rec.listening ? rec.stop : record}
                            disabled={p.submitting || !!result}
                            className={cx(
                              'relative grid size-24 place-items-center rounded-full text-white shadow-lg transition active:scale-95 disabled:opacity-50',
                              rec.listening ? 'bg-err' : 'bg-shu',
                            )}
                            aria-label={rec.listening ? 'Stop recording' : 'Start recording'}
                          >
                            {rec.listening && <span className="absolute inset-0 animate-ping rounded-full bg-err/40" />}
                            {rec.listening ? <Square className="relative size-8" /> : <Mic className="relative size-10" />}
                          </button>
                          <p className="text-sm font-semibold text-muted">
                            {rec.listening ? 'Listening… say the word now' : p.submitting ? 'Checking your pronunciation…' : 'Tap the microphone and say the word'}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <>
                        <QuestionPrompt q={q} rate={rate} playAudio={user.settings.playAudio} />
                        <div className="mx-auto mt-8 max-w-xl">
                          <AnswerInput
                            q={q}
                            value={answer}
                            onChange={setAnswer}
                            onSubmit={(v) => v.trim() && p.submit({ answer: v })}
                            locked={!!result || p.submitting}
                            solution={result?.solution}
                            romajiInput={user.settings.romajiInput}
                          />
                        </div>
                      </>
                    )}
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
                extra={
                  result.pronunciation && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-sm font-semibold">
                        <span>
                          We heard: <span className="jp font-bold">{result.pronunciation.heard || '—'}</span>
                        </span>
                        <span className="tabular-nums">{result.pronunciation.score}% match</span>
                      </div>
                      <ProgressBar className="mt-1.5" value={result.pronunciation.score} tone={result.pronunciation.score >= 75 ? 'matcha' : 'kin'} />
                    </div>
                  )
                }
                onRetry={() => {
                  setAnswer('');
                  p.retry();
                }}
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
            <Card className="space-y-2 p-4 text-sm text-ink-2">
              <p className="font-bold text-ink">Speaking vs. spelling</p>
              <p>
                <b>Say it</b> uses your microphone and speech recognition to check your pronunciation (+20 points).
              </p>
              <p>
                <b>Type it</b> checks that you recognise words in both directions (+10 points). <b>Listen</b> trains your ear (+10 points).
              </p>
              <p className="text-xs text-muted">Speech recognition is provided by your browser and may send audio to its vendor's servers.</p>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
