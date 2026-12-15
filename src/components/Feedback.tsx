import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import type { Solution } from '../../shared/types';
import { AudioButton } from './QuestionView';
import { Button, Card, cx } from './ui';

const PRAISE = ['Great Job!', 'Excellent!', 'Correct!', 'Well done!', 'Perfect!', 'すごい! Amazing!'];

export function Feedback({
  correct,
  points,
  firstAttempt,
  solution,
  explanation,
  note,
  extra,
  rate,
  onRetry,
  onNext,
  nextLabel = 'Next question',
}: {
  correct: boolean;
  points: number;
  firstAttempt: boolean;
  solution: Solution;
  explanation?: string;
  note?: string;
  extra?: React.ReactNode;
  rate: number;
  onRetry?: () => void;
  onNext?: () => void;
  nextLabel?: string;
}) {
  const praise = PRAISE[(solution.kana.length + points) % PRAISE.length];
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 30 }}>
      <Card className={cx('overflow-hidden border-2', correct ? 'border-matcha/40' : 'border-err/35')}>
        <div className={cx('flex items-center justify-between gap-3 px-5 py-3', correct ? 'bg-matcha-soft text-matcha' : 'bg-err-soft text-err')}>
          <span className="flex items-center gap-2 text-lg font-extrabold">
            {correct ? <CheckCircle2 className="size-6" /> : <XCircle className="size-6" />}
            {correct ? praise : firstAttempt ? 'Not quite — keep practicing!' : 'Not quite yet'}
          </span>
          {points > 0 ? (
            <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="rounded-full bg-matcha px-3 py-1 text-sm font-extrabold text-white dark:text-paper">
              +{points} pts
            </motion.span>
          ) : (
            !firstAttempt && <span className="text-xs font-semibold opacity-80">Practice attempt · no points</span>
          )}
        </div>
        <div className="grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <p className="text-xs font-bold tracking-[0.15em] text-muted uppercase">Correct answer</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
              <span className="jp text-3xl font-bold">{solution.ja}</span>
              {solution.kanji && <span className="jp text-lg text-ink-2">{solution.kana}</span>}
            </div>
            <p className="mt-1 text-sm">
              <span className="font-semibold text-ai">Romaji: {solution.romaji}</span>
              <span className="mx-2 text-line">|</span>
              <span className="text-ink-2 capitalize">{solution.en}</span>
            </p>
            {solution.expected && solution.expected !== solution.kana && solution.expected !== solution.ja && !/[a-z]/i.test(solution.expected) && (
              <p className="mt-1 text-sm text-ink-2">
                Expected: <span className="jp font-bold">{solution.expected}</span>
              </p>
            )}
            {note && <p className="mt-3 rounded-lg bg-kin-soft px-3 py-2 text-sm text-kin">{note}</p>}
            {!correct && explanation && <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-sm text-ink-2">{explanation}</p>}
            {extra}
          </div>
          <AudioButton text={solution.kana} rate={rate} />
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">
          {!correct && onRetry && (
            <Button variant="secondary" icon={<RotateCcw className="size-4" />} onClick={onRetry}>
              Try again
            </Button>
          )}
          {onNext && (
            <Button onClick={onNext} icon={<ArrowRight className="size-4" />} className="flex-row-reverse" autoFocus>
              {nextLabel}
            </Button>
          )}
        </div>
      </Card>
    </motion.div>
  );
}

export function SessionStats({ score, correct, incorrect }: { score: number; correct: number; incorrect: number }) {
  const answered = correct + incorrect;
  const accuracy = answered ? Math.round((correct / answered) * 100) : 0;
  const items = [
    { label: 'Score', value: score, tone: 'text-shu' },
    { label: 'Correct', value: correct, tone: 'text-matcha' },
    { label: 'Incorrect', value: incorrect, tone: 'text-err' },
    { label: 'Accuracy', value: `${accuracy}%`, tone: 'text-ai' },
  ];
  return (
    <div className="grid grid-cols-4 divide-x divide-line rounded-2xl border border-line bg-surface">
      {items.map((i) => (
        <div key={i.label} className="px-2 py-3 text-center">
          <p className={cx('text-xl font-extrabold tabular-nums sm:text-2xl', i.tone)}>{i.value}</p>
          <p className="text-[11px] font-bold tracking-wide text-muted uppercase">{i.label}</p>
        </div>
      ))}
    </div>
  );
}
