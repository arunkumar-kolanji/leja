import { Volume2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { PublicQuestion, Solution } from '../../shared/types';
import { categoryOf } from '../../shared/vocab';
import { speak } from '../lib/speech';
import { KanaInput } from './KanaInput';
import { Badge, Button, cx } from './ui';

const MODE_NAMES: Record<string, string> = {
  en2ja: 'English → Japanese',
  ja2en: 'Japanese → English',
  ja2romaji: 'Japanese → Romaji',
  romaji2ja: 'Romaji → Japanese',
  missing: 'Missing character',
  mc: 'Multiple choice',
  blanks: 'Fill in the blanks',
  listen: 'Listen & type',
  say: 'Say it',
  write: 'Handwriting',
};

export function modeName(m: string) {
  return MODE_NAMES[m] ?? m;
}

export function decodeAudio(q: PublicQuestion): string {
  if (q.mode !== 'listen' || !q.kana) return q.kana ?? q.ja ?? '';
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(q.kana), (c) => c.charCodeAt(0)));
  } catch {
    return '';
  }
}

export function AudioButton({ text, rate, size = 'md', label }: { text: string; rate: number; size?: 'md' | 'lg'; label?: string }) {
  return (
    <button
      type="button"
      onClick={() => speak(text, rate)}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-full bg-shu-soft font-bold text-shu transition hover:brightness-95 active:scale-95',
        size === 'lg' ? 'size-24' : 'h-10 px-4 text-sm',
      )}
      aria-label={label ?? 'Play pronunciation'}
    >
      <Volume2 className={size === 'lg' ? 'size-10' : 'size-4'} />
      {size === 'md' && (label ?? 'Listen')}
    </button>
  );
}

function Masked({ text }: { text: string }) {
  return (
    <p className="jp text-5xl font-bold tracking-wider sm:text-6xl">
      {[...text].map((c, i) =>
        c === '＿' ? (
          <span key={i} className="mx-0.5 inline-block w-[1em] border-b-4 border-shu text-center text-transparent">
            ＿
          </span>
        ) : (
          <span key={i}>{c}</span>
        ),
      )}
    </p>
  );
}

export function QuestionPrompt({ q, rate, playAudio }: { q: PublicQuestion; rate: number; playAudio: boolean }) {
  const jp = q.ja ?? '';
  return (
    <div className="text-center">
      <div className="mb-5 flex flex-wrap justify-center gap-2">
        <Badge tone="ai">{modeName(q.mode)}</Badge>
        <Badge>{categoryOf(q.category).name}</Badge>
        <Badge tone="kin">{q.level}</Badge>
      </div>
      {(q.mode === 'en2ja' || q.mode === 'write') && (
        <>
          <p className="text-xs font-bold tracking-[0.2em] text-muted uppercase">{q.kind === 'kana' ? 'Sound' : 'English'}</p>
          <p className="mt-2 text-4xl font-extrabold capitalize sm:text-5xl">{q.en}</p>
          {q.romaji && <p className="mt-2 text-ai">Hint: {q.romaji}</p>}
        </>
      )}
      {(q.mode === 'ja2en' || q.mode === 'mc' || q.mode === 'ja2romaji') && (
        <>
          {q.kana && <p className="jp text-lg text-muted">{q.kana}</p>}
          <p className="jp text-6xl font-bold sm:text-7xl">{jp}</p>
          {q.romaji && <p className="mt-3 text-lg font-semibold text-ai">{q.romaji}</p>}
          {q.mode === 'ja2romaji' && q.en && <p className="mt-2 text-ink-2">“{q.en}”</p>}
          {playAudio && q.mode !== 'ja2romaji' && (
            <div className="mt-4">
              <AudioButton text={q.kana ?? jp} rate={rate} />
            </div>
          )}
        </>
      )}
      {q.mode === 'romaji2ja' && (
        <>
          <p className="text-xs font-bold tracking-[0.2em] text-muted uppercase">Romaji</p>
          <p className="mt-2 text-5xl font-extrabold text-ai">{q.romaji}</p>
          {q.en && <p className="mt-2 text-ink-2">“{q.en}”</p>}
        </>
      )}
      {(q.mode === 'missing' || q.mode === 'blanks') && q.masked && (
        <>
          <Masked text={q.masked} />
          <p className="mt-4 text-ink-2">
            “{q.en}”{q.romaji && <span className="ml-2 text-ai">({q.romaji})</span>}
          </p>
        </>
      )}
      {q.mode === 'listen' && (
        <>
          <AudioButton text={decodeAudio(q)} rate={rate} size="lg" label="Play the word" />
          <p className="mt-3 text-sm text-muted">Tap to listen again</p>
          {q.en && <p className="mt-2 text-ink-2">Hint: “{q.en}”</p>}
        </>
      )}
      <p className="mt-5 font-semibold text-ink-2">{q.instruction}</p>
    </div>
  );
}

/** Answer controls for every typed / choice question mode. */
export function AnswerInput({
  q,
  value,
  onChange,
  onSubmit,
  locked,
  solution,
  romajiInput,
  submitLabel = 'Check answer',
  hideSubmit,
}: {
  q: PublicQuestion;
  value: string;
  onChange: (v: string) => void;
  onSubmit?: (v: string) => void;
  locked?: boolean;
  solution?: Solution | null;
  romajiInput: boolean;
  submitLabel?: string;
  hideSubmit?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!locked) ref.current?.focus({ preventScroll: true });
  }, [q.id, locked]);

  if (q.mode === 'mc' || q.mode === 'missing') {
    return (
      <div className={cx('grid gap-3', q.mode === 'missing' ? 'grid-cols-4' : 'sm:grid-cols-2')}>
        {q.options?.map((o) => {
          const isAnswer = solution && o === solution.expected;
          const isPicked = value === o;
          return (
            <button
              key={o}
              type="button"
              disabled={locked}
              onClick={() => {
                onChange(o);
                onSubmit?.(o);
              }}
              className={cx(
                'rounded-2xl border-2 px-4 py-4 font-bold transition active:scale-[0.98] disabled:cursor-default',
                q.mode === 'missing' ? 'jp text-3xl' : 'text-[15px] capitalize',
                isAnswer
                  ? 'border-matcha bg-matcha-soft text-matcha'
                  : solution && isPicked
                    ? 'border-err bg-err-soft text-err'
                    : isPicked
                      ? 'border-ai bg-ai-soft text-ai'
                      : 'border-line bg-surface hover:border-ink-2',
              )}
            >
              {o}
            </button>
          );
        })}
      </div>
    );
  }

  const kana = q.mode === 'en2ja' || q.mode === 'romaji2ja' || q.mode === 'listen' || q.mode === 'blanks';
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
      {kana ? (
        <KanaInput
          ref={ref}
          key={q.id}
          value={value}
          onChange={onChange}
          onSubmit={(v) => !locked && onSubmit?.(v)}
          disabled={locked}
          defaultMode={romajiInput ? (q.category === 'katakana' ? 'katakana' : 'hiragana') : 'off'}
          placeholder={q.mode === 'blanks' ? `Type the ${q.blanks} missing character${(q.blanks ?? 1) > 1 ? 's' : ''}…` : undefined}
        />
      ) : (
        <input
          ref={ref}
          value={value}
          disabled={locked}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !locked) {
              e.preventDefault();
              onSubmit?.(value);
            }
          }}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={q.mode === 'ja2romaji' ? 'e.g. mizu' : q.kind === 'kana' ? 'e.g. ka' : 'Type the English meaning…'}
          className="h-14 w-full rounded-xl border border-line bg-surface px-4 text-xl text-ink outline-none transition placeholder:text-base placeholder:text-muted focus:border-ai focus:ring-4 focus:ring-ai/15 disabled:opacity-60"
        />
      )}
      {!hideSubmit && (
        <Button size="lg" className="h-14 shrink-0" disabled={locked || !value.trim()} onClick={() => onSubmit?.(value)}>
          {submitLabel}
        </Button>
      )}
    </div>
  );
}
