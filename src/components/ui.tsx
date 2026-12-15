import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, Loader2, ShieldAlert, X } from 'lucide-react';
import { forwardRef, useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ');
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'indigo';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-shu text-white hover:brightness-110 shadow-sm shadow-shu/30',
  indigo: 'bg-ai text-white dark:text-paper hover:brightness-110',
  secondary: 'bg-surface text-ink border border-line hover:bg-surface-2',
  ghost: 'text-ink-2 hover:bg-surface-2 hover:text-ink',
  danger: 'bg-err text-white hover:brightness-110',
  success: 'bg-matcha text-white dark:text-paper hover:brightness-110',
};
const SIZES = { sm: 'h-9 px-3 text-sm gap-1.5', md: 'h-11 px-5 text-[15px] gap-2', lg: 'h-13 px-7 text-base gap-2.5' };

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: keyof typeof SIZES;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        'inline-flex select-none items-center justify-center rounded-xl font-semibold transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  );
});

export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx('rounded-2xl border border-line bg-surface shadow-card', className)} {...rest}>
      {children}
    </div>
  );
}

export function Badge({ tone = 'neutral', children, className }: { tone?: 'neutral' | 'shu' | 'ai' | 'matcha' | 'kin' | 'err'; children: ReactNode; className?: string }) {
  const tones = {
    neutral: 'bg-surface-2 text-ink-2 border-line',
    shu: 'bg-shu-soft text-shu border-transparent',
    ai: 'bg-ai-soft text-ai border-transparent',
    matcha: 'bg-matcha-soft text-matcha border-transparent',
    kin: 'bg-kin-soft text-kin border-transparent',
    err: 'bg-err-soft text-err border-transparent',
  };
  return <span className={cx('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)}>{children}</span>;
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: ReactNode; error?: string; trailing?: ReactNode };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ label, hint, error, trailing, className, id, ...rest }, ref) {
  const inputId = id ?? rest.name;
  const msgId = inputId ? `${inputId}-msg` : undefined;
  return (
    <div>
      <label className="block" htmlFor={inputId}>
        {label && <span className="mb-1.5 block text-sm font-semibold text-ink-2">{label}</span>}
        <span className="relative block">
          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error || hint ? msgId : undefined}
            className={cx(
              'h-12 w-full rounded-xl border bg-surface px-4 text-[15px] text-ink outline-none transition placeholder:text-muted focus:ring-4',
              error ? 'border-err focus:border-err focus:ring-err/15' : 'border-line focus:border-ai focus:ring-ai/15',
              trailing ? 'pr-12' : '',
              className,
            )}
            {...rest}
          />
          {trailing && <span className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</span>}
        </span>
      </label>
      {error ? (
        <span id={msgId} role="alert" className="mt-1 block text-xs font-semibold text-err">
          {error}
        </span>
      ) : (
        hint && (
          <span id={msgId} className="mt-1 block text-xs text-muted">
            {hint}
          </span>
        )
      )}
    </div>
  );
});

/** Password field with a show / hide toggle. */
export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputProps, 'type' | 'trailing'>>(function PasswordInput(props, ref) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      ref={ref}
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="grid size-9 place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-ink"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
        >
          {visible ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
        </button>
      }
    />
  );
});

/** Banner that marks the login as a browser-only demo. */
export function DemoNotice({ className }: { className?: string }) {
  return (
    <div role="note" className={cx('flex gap-2.5 rounded-xl border border-kin/30 bg-kin-soft px-3.5 py-2.5 text-[13px] leading-snug text-ink-2', className)}>
      <ShieldAlert className="mt-0.5 size-4 shrink-0 text-kin" />
      <span>
        <b className="text-ink">Demo authentication.</b> Accounts and progress are stored only in this browser (LocalStorage). This is not secure — don't use a real password.
      </span>
    </div>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2.5">
      <span>
        <span className="block text-[15px] font-semibold text-ink">{label}</span>
        {description && <span className="block text-sm text-muted">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cx('relative h-7 w-12 shrink-0 rounded-full transition', checked ? 'bg-matcha' : 'bg-line')}
      >
        <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 32 }} className={cx('absolute top-1 size-5 rounded-full bg-white shadow', checked ? 'right-1' : 'left-1')} />
      </button>
    </label>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  size = 'md',
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; disabled?: boolean }[];
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div className={cx('inline-flex flex-wrap gap-1 rounded-xl border border-line bg-surface-2 p-1', className)} role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={cx(
            'relative rounded-lg font-semibold transition disabled:cursor-not-allowed disabled:opacity-40',
            size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm',
            value === o.value ? 'text-ink' : 'text-muted hover:text-ink',
          )}
        >
          {value === o.value && <motion.span layoutId={undefined} className="absolute inset-0 rounded-lg bg-surface shadow-sm" />}
          <span className="relative inline-flex items-center gap-1.5">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Select({ label, value, onChange, children, className }: { label?: string; value: string; onChange: (v: string) => void; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      {label && <span className="mb-1.5 block text-xs font-bold tracking-wide text-muted uppercase">{label}</span>}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm font-semibold text-ink outline-none focus:border-ai"
      >
        {children}
      </select>
    </label>
  );
}

export function ProgressBar({ value, max = 100, tone = 'shu', className }: { value: number; max?: number; tone?: 'shu' | 'matcha' | 'ai' | 'kin'; className?: string }) {
  const pct = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0));
  const colors = { shu: 'bg-shu', matcha: 'bg-matcha', ai: 'bg-ai', kin: 'bg-kin' };
  return (
    <div className={cx('h-2.5 w-full overflow-hidden rounded-full bg-surface-2', className)} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className={cx('h-full rounded-full', colors[tone])} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6, ease: 'easeOut' }} />
    </div>
  );
}

export function ProgressRing({ value, max, size = 120, stroke = 10, children, tone = 'shu' }: { value: number; max: number; size?: number; stroke?: number; children?: ReactNode; tone?: 'shu' | 'matcha' | 'ai' }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, max ? value / max : 0));
  const color = { shu: 'var(--shu)', matcha: 'var(--matcha)', ai: 'var(--ai)' }[tone];
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted">
      <Loader2 className="size-7 animate-spin text-shu" />
      {label && <p className="text-sm">{label}</p>}
    </div>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-err/30 bg-err-soft px-4 py-3 text-sm text-err" role="alert">
      <span>{message}</span>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-end p-0 sm:place-items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            className={cx('relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-line bg-surface p-6 shadow-2xl sm:rounded-3xl', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          >
            <button onClick={onClose} className="absolute top-4 right-4 rounded-full p-1.5 text-muted hover:bg-surface-2 hover:text-ink" aria-label="Close">
              <X className="size-5" />
            </button>
            {title && <h2 className="mb-4 pr-8 text-xl font-extrabold">{title}</h2>}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function PageHeader({ jp, title, subtitle, actions }: { jp: string; title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="jp mb-1 text-sm font-bold tracking-[0.2em] text-shu">{jp}</p>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatTile({ label, value, sub, icon, tone = 'neutral' }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; tone?: 'neutral' | 'shu' | 'matcha' | 'ai' | 'kin' | 'err' }) {
  const iconTone = { neutral: 'bg-surface-2 text-ink-2', shu: 'bg-shu-soft text-shu', matcha: 'bg-matcha-soft text-matcha', ai: 'bg-ai-soft text-ai', kin: 'bg-kin-soft text-kin', err: 'bg-err-soft text-err' }[tone];
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2.5">
        {icon && <span className={cx('grid size-8 place-items-center rounded-lg', iconTone)}>{icon}</span>}
        <span className="text-xs font-bold tracking-wide text-muted uppercase">{label}</span>
      </div>
      <div className="mt-2 text-2xl font-extrabold tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </Card>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      <span className="jp grid size-9 place-items-center rounded-xl bg-shu font-mincho text-lg font-extrabold text-white shadow-sm shadow-shu/40">レ</span>
      <span className="text-xl font-extrabold tracking-tight">
        Le<span className="text-shu">Ja</span>
      </span>
    </span>
  );
}
