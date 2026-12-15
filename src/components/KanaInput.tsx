import { toKana, toKatakana } from 'wanakana';
import { forwardRef, useState } from 'react';
import { cx } from './ui';

export type KanaMode = 'off' | 'hiragana' | 'katakana';

/**
 * Text input that converts romaji to kana while typing (like an IME), so learners
 * without a Japanese keyboard can still answer in Japanese. Native IME input also works.
 */
export const KanaInput = forwardRef<
  HTMLInputElement,
  {
    value: string;
    onChange: (v: string) => void;
    onSubmit?: (finalValue: string) => void;
    defaultMode?: KanaMode;
    placeholder?: string;
    disabled?: boolean;
    autoFocus?: boolean;
    className?: string;
  }
>(function KanaInput({ value, onChange, onSubmit, defaultMode = 'hiragana', placeholder, disabled, autoFocus, className }, ref) {
  const [mode, setMode] = useState<KanaMode>(defaultMode);
  const [composing, setComposing] = useState(false);

  function convert(v: string, m = mode) {
    if (m === 'off') return v;
    return m === 'katakana' ? toKatakana(v, { IMEMode: true }) : toKana(v, { IMEMode: true });
  }

  return (
    <div className={cx('w-full', className)}>
      <div className="flex items-stretch gap-2">
        <input
          ref={ref}
          lang="ja"
          value={value}
          disabled={disabled}
          autoFocus={autoFocus}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={placeholder ?? (mode === 'off' ? 'Type in Japanese…' : mode === 'katakana' ? 'Type romaji → カタカナ' : 'Type romaji → ひらがな')}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={(e) => {
            setComposing(false);
            onChange((e.target as HTMLInputElement).value);
          }}
          onChange={(e) => onChange(composing ? e.target.value : convert(e.target.value))}
          onBlur={() => {
            if (composing || mode === 'off') return;
            const final = mode === 'katakana' ? toKatakana(value) : toKana(value);
            if (final !== value) onChange(final);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !composing) {
              e.preventDefault();
              // Finish a trailing "n" → ん before submitting.
              const final = mode === 'off' ? value : mode === 'katakana' ? toKatakana(value) : toKana(value);
              if (final !== value) onChange(final);
              onSubmit?.(final);
            }
          }}
          className="jp h-14 min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 text-xl text-ink outline-none transition placeholder:font-sans placeholder:text-base placeholder:text-muted focus:border-ai focus:ring-4 focus:ring-ai/15 disabled:opacity-60"
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="font-semibold text-muted">Romaji typing:</span>
        {(
          [
            ['hiragana', 'あ ひらがな'],
            ['katakana', 'ア カタカナ'],
            ['off', 'Off (IME)'],
          ] as [KanaMode, string][]
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              if (m !== 'off') onChange(convert(value, m));
            }}
            className={cx('jp rounded-full border px-2.5 py-1 font-semibold transition', mode === m ? 'border-ai bg-ai-soft text-ai' : 'border-line text-ink-2 hover:border-ink-2')}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
});
