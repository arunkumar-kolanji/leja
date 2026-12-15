import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Send, TrendingDown, TrendingUp, Trophy, Unlock, XCircle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { TestResult, TestSession } from '../../shared/types';
import { AnswerInput, QuestionPrompt, modeName } from '../components/QuestionView';
import { Badge, Button, Card, ErrorNote, Modal, ProgressBar, ProgressRing, Spinner, cx } from '../components/ui';
import { api, errorMessage } from '../lib/api';
import { useAuth, useUser } from '../lib/auth';
import { fmtTime } from './Tests';

const KIND_TITLE: Record<string, string> = { level: 'Level Test', lesson: 'Lesson Test', quiz: 'Vocabulary Quiz', placement: 'Placement Check' };

export function ResultView({ result, onRetake, retaking }: { result: TestResult; onRetake?: () => void; retaking?: boolean }) {
  const diff = result.previous ? result.score - result.previous.score : null;
  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <div className={cx('grid gap-6 p-6 sm:p-8 md:grid-cols-[auto_1fr] md:items-center', result.passed ? 'bg-matcha-soft/50' : 'bg-kin-soft/50')}>
          <div className="mx-auto">
            <ProgressRing value={result.score} max={100} size={150} stroke={12} tone={result.passed ? 'matcha' : 'shu'}>
              <div>
                <p className="text-4xl font-extrabold tabular-nums">{result.score}</p>
                <p className="text-xs font-bold text-muted">/ 100</p>
              </div>
            </ProgressRing>
          </div>
          <div className="text-center md:text-left">
            <Badge tone={result.passed ? 'matcha' : 'err'}>{result.passed ? 'Passed' : 'Not passed'}</Badge>
            <h1 className="mt-2 text-3xl font-extrabold">
              {result.kind === 'placement' ? 'Placement complete!' : result.passed ? 'Result: Passed! Great Job!' : 'Keep Practicing!'}
            </h1>
            <p className="mt-1 text-ink-2">
              {KIND_TITLE[result.kind]} · {result.level}
              {result.points > 0 && <b className="ml-2 text-matcha">+{result.points} points</b>}
              {result.bonus > 0 && <span className="ml-1 text-sm">(incl. {result.bonus} pass bonus)</span>}
            </p>
            {result.levelUnlocked && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-xl bg-matcha px-4 py-2 font-bold text-white dark:text-paper">
                <Unlock className="size-4" /> {result.kind === 'placement' ? `You'll start at ${result.levelUnlocked}!` : `${result.levelUnlocked} unlocked!`}
              </p>
            )}
            {result.kind === 'placement' && !result.levelUnlocked && (
              <p className="mt-3 text-ink-2">Suggested level: <b>{result.suggestedLevel}</b> — N5 is the perfect place to start.</p>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-6">
          {[
            ['Total questions', result.total],
            ['Correct', result.correct],
            ['Incorrect', result.incorrect],
            ['Final score', `${result.score}/100`],
            ['Accuracy', `${result.accuracy}%`],
            ['Time taken', fmtTime(result.timeTakenSec)],
          ].map(([k, v]) => (
            <div key={k as string} className="bg-surface px-3 py-4 text-center">
              <p className="text-xl font-extrabold tabular-nums">{v}</p>
              <p className="text-[11px] font-bold tracking-wide text-muted uppercase">{k}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <p className="font-extrabold">Areas that need improvement</p>
          {result.weakAreas.length === 0 ? (
            <p className="mt-2 text-sm text-ink-2">No weak areas — Excellent Progress!</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {result.weakAreas.map((w) => (
                <li key={w.label}>
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold">{w.label}</span>
                    <span className="tabular-nums text-ink-2">
                      {w.accuracy}% of {w.count}
                    </span>
                  </div>
                  <ProgressBar className="mt-1" value={w.accuracy} tone="kin" />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <p className="font-extrabold">Compared with your previous test</p>
          {result.previous && diff !== null ? (
            <div className="mt-3 flex items-center gap-4">
              <span className={cx('grid size-12 place-items-center rounded-2xl', diff >= 0 ? 'bg-matcha-soft text-matcha' : 'bg-err-soft text-err')}>
                {diff >= 0 ? <TrendingUp className="size-6" /> : <TrendingDown className="size-6" />}
              </span>
              <div>
                <p className="text-2xl font-extrabold">
                  {diff >= 0 ? '+' : ''}
                  {diff} points
                </p>
                <p className="text-sm text-ink-2">
                  Previous: {result.previous.score}/100 on {new Date(result.previous.submittedAt).toLocaleDateString()}
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-sm text-ink-2">This is your first {KIND_TITLE[result.kind].toLowerCase()} at {result.level}.</p>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <p className="mb-3 font-extrabold">Answers & correct solutions</p>
        <ul className="divide-y divide-line">
          {result.details.map((d, i) => (
            <li key={d.question.id} className="flex gap-3 py-3">
              {d.correct ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-matcha" /> : <XCircle className="mt-0.5 size-5 shrink-0 text-err" />}
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">
                  {i + 1}. <span className="text-muted">{modeName(d.question.mode)}:</span>{' '}
                  <span className="jp">{d.question.ja ?? d.question.masked ?? d.question.romaji ?? d.question.en}</span>
                </p>
                <p className="mt-0.5 text-ink-2">
                  Your answer: <span className={cx('jp font-semibold', d.correct ? 'text-matcha' : 'text-err')}>{d.answer || '— (no answer)'}</span>
                  {!d.correct && (
                    <>
                      {' '}
                      · Correct: <span className="jp font-bold text-matcha">{d.solution.expected}</span>
                    </>
                  )}
                </p>
                <p className="text-xs text-muted">
                  <span className="jp">{d.solution.ja}</span> · {d.solution.romaji} · {d.solution.en}
                </p>
                {d.explanation && !d.correct && <p className="mt-1 text-xs text-ink-2">{d.explanation}</p>}
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {result.kind !== 'placement' && (
        <div className="flex flex-wrap justify-center gap-3">
          {onRetake && (
            <Button onClick={onRetake} loading={retaking}>
              Retake Test
            </Button>
          )}
          <Link to="/tests">
            <Button variant="secondary">All tests</Button>
          </Link>
          <Link to="/dashboard">
            <Button variant="ghost">Dashboard</Button>
          </Link>
        </div>
      )}
    </div>
  );
}

export function TestRunner({ session, onDone }: { session: TestSession; onDone: (r: TestResult) => void }) {
  const user = useUser();
  const [answers, setAnswers] = useState<Record<string, string>>(session.answers ?? {});
  const [idx, setIdx] = useState(() => Math.max(0, session.questions.findIndex((q) => !session.answers?.[q.id])));
  const [confirm, setConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const offset = useRef(new Date(session.serverNow).getTime() - Date.now());
  const deadline = new Date(session.startedAt).getTime() + session.durationSec * 1000;
  const remainingNow = () => Math.max(0, Math.round((deadline - (Date.now() + offset.current)) / 1000));
  const [remaining, setRemaining] = useState(remainingNow);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const submittedRef = useRef(false);

  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    try {
      const r = await api<TestResult>(`/tests/${session.id}/submit`, { body: { answers: answersRef.current } });
      onDone(r);
    } catch (err) {
      submittedRef.current = false;
      setError(errorMessage(err));
      setSubmitting(false);
    }
  }, [session.id, onDone]);

  // Countdown; auto-submit at zero.
  useEffect(() => {
    const t = setInterval(() => {
      const r = remainingNow();
      setRemaining(r);
      if (r <= 0) {
        clearInterval(t);
        submit();
      }
    }, 500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submit]);

  // Autosave answers so a reload doesn't lose progress.
  useEffect(() => {
    const t = setTimeout(() => {
      if (!submittedRef.current) api(`/tests/${session.id}/answers`, { method: 'PUT', body: { answers } }).catch(() => {});
    }, 700);
    return () => clearTimeout(t);
  }, [answers, session.id]);

  const q = session.questions[idx];
  const answered = session.questions.filter((x) => (answers[x.id] ?? '').trim()).length;
  const total = session.questions.length;
  const low = remaining <= 60;

  function setAnswer(v: string) {
    setAnswers((a) => ({ ...a, [q.id]: v }));
  }

  return (
    <div>
      <div className="sticky top-16 z-10 -mx-4 mb-5 border-b border-line bg-paper/90 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-wide text-muted uppercase">
              {KIND_TITLE[session.kind]} · {session.level}
            </p>
            <p className="text-sm font-semibold">
              Completed {answered} · Remaining {total - answered}
            </p>
          </div>
          <div className={cx('flex items-center gap-2 rounded-xl px-3 py-1.5 text-xl font-extrabold tabular-nums', low ? 'animate-pulse bg-err-soft text-err' : 'bg-surface-2')}>
            <Clock className="size-5" /> {fmtTime(remaining)}
          </div>
        </div>
        <ProgressBar className="mt-2" value={answered} max={total} tone="ai" />
      </div>

      <Card className="p-6 sm:p-10">
        <p className="mb-4 text-center text-sm font-bold text-muted">
          Question {idx + 1} of {total}
        </p>
        <AnimatePresence mode="wait">
          <motion.div key={q.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.18 }}>
            <QuestionPrompt q={q} rate={user.settings.speechRate} playAudio={false} />
            <div className="mx-auto mt-8 max-w-xl">
              <AnswerInput
                q={q}
                value={answers[q.id] ?? ''}
                onChange={setAnswer}
                onSubmit={(v) => {
                  setAnswers((a) => ({ ...a, [q.id]: v }));
                  if (q.mode !== 'mc' && q.mode !== 'missing' && idx < total - 1) setIdx(idx + 1);
                }}
                romajiInput={user.settings.romajiInput}
                hideSubmit
              />
            </div>
          </motion.div>
        </AnimatePresence>
        <div className="mt-8 flex items-center justify-between gap-3">
          <Button variant="secondary" icon={<ArrowLeft className="size-4" />} disabled={idx === 0} onClick={() => setIdx(idx - 1)}>
            Previous
          </Button>
          {idx < total - 1 ? (
            <Button icon={<ArrowRight className="size-4" />} className="flex-row-reverse" onClick={() => setIdx(idx + 1)}>
              Next
            </Button>
          ) : (
            <Button variant="success" icon={<Send className="size-4" />} onClick={() => setConfirm(true)}>
              Submit test
            </Button>
          )}
        </div>
      </Card>

      <div className="mt-5 flex flex-wrap justify-center gap-1.5">
        {session.questions.map((x, i) => (
          <button
            key={x.id}
            onClick={() => setIdx(i)}
            className={cx(
              'size-9 rounded-lg text-sm font-bold transition',
              i === idx ? 'bg-shu text-white' : (answers[x.id] ?? '').trim() ? 'bg-ai-soft text-ai' : 'border border-line bg-surface text-muted',
            )}
            aria-label={`Go to question ${i + 1}`}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="mt-4 text-center">
        <Button variant="ghost" size="sm" onClick={() => setConfirm(true)}>
          Submit now
        </Button>
      </div>
      {error && (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      )}

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Submit your test?">
        <p className="text-ink-2">
          {total - answered > 0 ? `You have ${total - answered} unanswered question${total - answered > 1 ? 's' : ''}. Unanswered questions are marked incorrect.` : 'All questions answered. Good luck!'}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Keep working
          </Button>
          <Button variant="success" loading={submitting} onClick={submit}>
            Submit test
          </Button>
        </div>
      </Modal>
    </div>
  );
}

export default function TestTake() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { refreshStats, refreshUser } = useAuth();
  const [session, setSession] = useState<TestSession | null>(null);
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState('');
  const [retaking, setRetaking] = useState(false);

  useEffect(() => {
    setSession(null);
    setResult(null);
    api<TestSession | { result: TestResult }>(`/tests/${id}`)
      .then((d) => ('result' in d ? setResult(d.result) : setSession(d)))
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  const onDone = useCallback(
    (r: TestResult) => {
      setResult(r);
      window.scrollTo(0, 0);
      refreshStats();
      if (r.levelUnlocked) refreshUser();
    },
    [refreshStats, refreshUser],
  );

  async function retake() {
    if (!result) return;
    if (result.kind === 'quiz') return navigate('/tasks');
    setRetaking(true);
    try {
      const t = await api<TestSession>('/tests', {
        body: { kind: result.retake.kind, level: result.retake.level, questions: result.retake.questions, wordIds: result.retake.wordIds },
      });
      navigate(`/tests/${t.id}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setRetaking(false);
    }
  }

  if (error) return <ErrorNote message={error} />;
  if (result)
    return (
      <div>
        <div className="mb-4 flex items-center gap-2 text-sm text-muted">
          <Trophy className="size-4" /> Test results
        </div>
        <ResultView result={result} onRetake={retake} retaking={retaking} />
      </div>
    );
  if (!session) return <Spinner label="Preparing your test…" />;
  return <TestRunner session={session} onDone={onDone} />;
}
