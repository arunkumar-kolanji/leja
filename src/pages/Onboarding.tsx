import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Compass, Sprout } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { TestResult, TestSession } from '../../shared/types';
import { ThemeButton } from '../components/Layout';
import { AnswerInput, QuestionPrompt } from '../components/QuestionView';
import { Button, Card, ErrorNote, Logo, ProgressBar, cx } from '../components/ui';
import { api, errorMessage } from '../lib/api';
import { useAuth, useUser } from '../lib/auth';

function Choice({ selected, onClick, icon, title, text }: { selected: boolean; onClick: () => void; icon: React.ReactNode; title: string; text: string }) {
  return (
    <button
      onClick={onClick}
      className={cx('flex w-full items-start gap-4 rounded-2xl border-2 p-4 text-left transition', selected ? 'border-shu bg-shu-soft' : 'border-line bg-surface hover:border-ink-2')}
    >
      <span className={cx('grid size-11 shrink-0 place-items-center rounded-xl', selected ? 'bg-shu text-white' : 'bg-surface-2 text-ink-2')}>{icon}</span>
      <span>
        <span className="block font-extrabold">{title}</span>
        <span className="block text-sm text-ink-2">{text}</span>
      </span>
    </button>
  );
}

function Placement({ onDone }: { onDone: (r: TestResult) => void }) {
  const user = useUser();
  const [session, setSession] = useState<TestSession | null>(null);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    try {
      setSession(await api<TestSession>('/tests', { body: { kind: 'placement' } }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function choose(v: string) {
    if (!session) return;
    const q = session.questions[idx];
    const next = { ...answers, [q.id]: v };
    setAnswers(next);
    if (idx < session.questions.length - 1) {
      setTimeout(() => setIdx(idx + 1), 250);
      return;
    }
    setBusy(true);
    try {
      onDone(await api<TestResult>(`/tests/${session.id}/submit`, { body: { answers: next } }));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  if (!session)
    return (
      <div className="text-center">
        <p className="text-ink-2">12 quick multiple-choice questions from N5, N4 and N3. Choose “I don't know” rather than guessing.</p>
        <Button className="mt-5" onClick={start} loading={busy}>
          Start placement check
        </Button>
        {error && <div className="mt-4"><ErrorNote message={error} /></div>}
      </div>
    );
  const q = session.questions[idx];
  return (
    <div>
      <ProgressBar value={idx} max={session.questions.length} tone="ai" />
      <p className="mt-2 text-center text-sm font-bold text-muted">
        {idx + 1} / {session.questions.length}
      </p>
      <div className="mt-4">
        <QuestionPrompt q={q} rate={user.settings.speechRate} playAudio={false} />
        <div className="mt-6">
          <AnswerInput q={q} value={answers[q.id] ?? ''} onChange={() => {}} onSubmit={choose} locked={busy} romajiInput />
          <button onClick={() => choose('')} disabled={busy} className="mt-3 w-full text-sm font-semibold text-muted hover:text-ink">
            I don't know
          </button>
        </div>
      </div>
      {error && <div className="mt-4"><ErrorNote message={error} /></div>}
    </div>
  );
}

export default function Onboarding() {
  const user = useUser();
  const { updateProfile, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [path, setPath] = useState<'new' | 'placement'>('new');
  const [placement, setPlacement] = useState<TestResult | null>(null);
  const [romaji, setRomaji] = useState(true);
  const [target, setTarget] = useState(100);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const steps = ['Level', 'Romaji', 'Daily goal'];

  async function finish() {
    setBusy(true);
    setError('');
    try {
      await updateProfile({ onboarded: true, settings: { showRomaji: romaji, dailyTarget: target, difficulty: romaji ? 'beginner' : 'intermediate' } });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="bg-seigaiha min-h-dvh bg-paper">
      <header className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
        <Logo />
        <ThemeButton />
      </header>
      <div className="mx-auto max-w-xl px-4 pb-16">
        <div className="mb-6 flex items-center gap-2">
          {steps.map((s, i) => (
            <div key={s} className="flex flex-1 flex-col gap-1.5">
              <div className={cx('h-1.5 rounded-full transition', i <= step ? 'bg-shu' : 'bg-line')} />
              <span className={cx('text-xs font-bold', i <= step ? 'text-ink' : 'text-muted')}>{s}</span>
            </div>
          ))}
        </div>
        <Card className="p-6 sm:p-8">
          <AnimatePresence mode="wait">
            <motion.div key={step + (placement ? 'p' : '')} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              {step === 0 && (
                <div>
                  <p className="jp text-sm font-bold text-shu">ようこそ、{user.name}さん</p>
                  <h1 className="mt-1 text-2xl font-extrabold">What's your Japanese level?</h1>
                  <p className="mt-1 text-ink-2">LeJa follows the JLPT levels, from N5 (beginner) to N1 (advanced).</p>
                  <div className="mt-6 space-y-3">
                    <Choice selected={path === 'new'} onClick={() => setPath('new')} icon={<Sprout className="size-5" />} title="I'm a complete beginner" text="Start at N5 with hiragana, greetings and everyday words." />
                    <Choice
                      selected={path === 'placement'}
                      onClick={() => setPath('placement')}
                      icon={<Compass className="size-5" />}
                      title="I already know some Japanese"
                      text="Take a 2-minute placement check to start at the right level."
                    />
                  </div>
                  {path === 'placement' && (
                    <div className="mt-6 rounded-2xl bg-surface-2 p-5">
                      {placement ? (
                        <div className="text-center">
                          <p className="text-lg font-extrabold">
                            You scored {placement.correct}/{placement.total}
                          </p>
                          <p className="mt-1 text-ink-2">
                            {placement.levelUnlocked ? `You'll start at ${placement.levelUnlocked}. Lower levels stay available for review.` : "N5 is the best place to start — you'll move fast!"}
                          </p>
                        </div>
                      ) : (
                        <Placement
                          onDone={(r) => {
                            setPlacement(r);
                            refreshUser();
                          }}
                        />
                      )}
                    </div>
                  )}
                </div>
              )}
              {step === 1 && (
                <div>
                  <h1 className="text-2xl font-extrabold">Do you want to learn with Romaji?</h1>
                  <p className="mt-1 text-ink-2">Romaji writes Japanese sounds in Latin letters (ありがとう → arigatou). You can change this any time.</p>
                  <div className="mt-6 space-y-3">
                    <Choice selected={romaji} onClick={() => setRomaji(true)} icon={<span className="font-bold">Aa</span>} title="Yes, show romaji" text="Easiest way to start — great for complete beginners." />
                    <Choice selected={!romaji} onClick={() => setRomaji(false)} icon={<span className="jp font-bold">あ</span>} title="No, Japanese characters only" text="Learn to read kana directly from the start." />
                  </div>
                </div>
              )}
              {step === 2 && (
                <div>
                  <h1 className="text-2xl font-extrabold">Pick a daily goal</h1>
                  <p className="mt-1 text-ink-2">Points come from lessons, exercises, tasks and tests. A little every day beats a lot once a week.</p>
                  <div className="mt-6 grid grid-cols-3 gap-3">
                    {[
                      [50, 'Casual', '~10 min'],
                      [100, 'Regular', '~20 min'],
                      [200, 'Serious', '~40 min'],
                    ].map(([v, l, t]) => (
                      <button
                        key={v}
                        onClick={() => setTarget(v as number)}
                        className={cx('rounded-2xl border-2 p-4 text-center transition', target === v ? 'border-shu bg-shu-soft' : 'border-line hover:border-ink-2')}
                      >
                        <p className="text-2xl font-extrabold">{v}</p>
                        <p className="text-sm font-bold">{l}</p>
                        <p className="text-xs text-muted">{t}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          {error && <div className="mt-4"><ErrorNote message={error} /></div>}
          <div className="mt-8 flex justify-between gap-3">
            <Button variant="ghost" icon={<ArrowLeft className="size-4" />} disabled={step === 0} onClick={() => setStep(step - 1)}>
              Back
            </Button>
            {step < 2 ? (
              <Button
                icon={<ArrowRight className="size-4" />}
                className="flex-row-reverse"
                disabled={step === 0 && path === 'placement' && !placement}
                onClick={() => setStep(step + 1)}
              >
                Continue
              </Button>
            ) : (
              <Button icon={<Check className="size-4" />} onClick={finish} loading={busy}>
                Start learning
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
