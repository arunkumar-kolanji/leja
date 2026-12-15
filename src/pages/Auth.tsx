import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Circle, KeyRound, LogIn, UserPlus } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ThemeButton } from '../layouts/AppLayout';
import { Button, Card, DemoNotice, ErrorNote, Input, Logo, PasswordInput, cx } from '../components/ui';
import { errorMessage } from '../utils/errors';
import { useAuth } from '../context/AuthContext';
import { DEMO_EMAIL, DEMO_PASSWORD, login, register } from '../utils/auth';
import { PASSWORD_RULES, validateEmail, validateName, validatePassword } from '../utils/validation';
import { storageAvailable } from '../utils/storage';

type Field = 'name' | 'email' | 'password' | 'confirm';

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isLogin = mode === 'login';
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [remember, setRemember] = useState(true);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const redirect = useRef<number>(undefined);

  useEffect(() => () => clearTimeout(redirect.current), []);
  useEffect(() => {
    setTouched({});
    setError('');
    setSuccess('');
  }, [mode]);

  const errors: Record<Field, string> = {
    name: isLogin ? '' : validateName(form.name),
    email: validateEmail(form.email),
    password: isLogin ? (form.password ? '' : 'Password is required.') : validatePassword(form.password),
    confirm: isLogin ? '' : !form.confirm ? 'Please confirm your password.' : form.confirm !== form.password ? 'Passwords do not match.' : '',
  };
  const shown = (f: Field) => (touched[f] ? errors[f] : '');
  const set = (f: Field) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((s) => ({ ...s, [f]: e.target.value }));
    setError('');
  };
  const blur = (f: Field) => () => setTouched((t) => ({ ...t, [f]: true }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    const fields: Field[] = isLogin ? ['email', 'password'] : ['name', 'email', 'password', 'confirm'];
    setTouched(Object.fromEntries(fields.map((f) => [f, true])));
    const firstBad = fields.find((f) => errors[f]);
    if (firstBad) {
      document.getElementById(firstBad)?.focus();
      return;
    }
    setBusy(true);
    try {
      const user = isLogin ? await login(form.email, form.password, remember) : await register(form.name, form.email, form.password, remember);
      setSuccess(isLogin ? `Login successful — welcome back, ${user.name.split(' ')[0]}!` : `Account created — welcome to LeJa, ${user.name.split(' ')[0]}!`);
      const from = (location.state as { from?: string } | null)?.from;
      // Show the success message briefly, then enter the app.
      redirect.current = window.setTimeout(() => {
        refreshUser();
        navigate(!user.onboarded ? '/onboarding' : from ?? '/dashboard', { replace: true });
      }, 900);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  function useDemo() {
    setForm((s) => ({ ...s, email: DEMO_EMAIL, password: DEMO_PASSWORD }));
    setTouched({});
    setError('');
  }

  return (
    <div className="bg-seigaiha flex min-h-dvh flex-col bg-paper">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/">
          <Logo />
        </Link>
        <ThemeButton />
      </header>
      <div className="flex flex-1 items-center justify-center px-4 py-8">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
          <Card className="p-6 sm:p-9">
            <p className="jp text-sm font-bold tracking-[0.2em] text-shu">{isLogin ? 'おかえりなさい' : 'はじめまして'}</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{isLogin ? 'Welcome back' : 'Create your account'}</h1>
            <p className="mt-1 text-ink-2">{isLogin ? 'Log in to continue your Japanese journey.' : 'Start learning Japanese in under a minute.'}</p>

            <DemoNotice className="mt-5" />

            {isLogin && (
              <div className="mt-4 rounded-xl border border-dashed border-line bg-surface-2/60 p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 text-sm">
                    <p className="flex items-center gap-1.5 font-bold">
                      <KeyRound className="size-4 text-ai" /> Demo account
                    </p>
                    <p className="mt-1 text-ink-2">
                      Email: <code className="font-semibold text-ink">{DEMO_EMAIL}</code>
                      <br />
                      Password: <code className="font-semibold text-ink">{DEMO_PASSWORD}</code>
                    </p>
                  </div>
                  <Button type="button" size="sm" variant="secondary" onClick={useDemo}>
                    Use demo
                  </Button>
                </div>
              </div>
            )}

            <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
              {!isLogin && (
                <Input label="Your name" id="name" name="name" autoComplete="name" maxLength={60} value={form.name} onChange={set('name')} onBlur={blur('name')} error={shown('name')} />
              )}
              <Input
                label="Email"
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={form.email}
                onChange={set('email')}
                onBlur={blur('email')}
                error={shown('email')}
              />
              <PasswordInput
                label="Password"
                id="password"
                name="password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                maxLength={100}
                value={form.password}
                onChange={set('password')}
                onBlur={blur('password')}
                error={isLogin ? shown('password') : touched.password && !form.password ? errors.password : ''}
              />
              {!isLogin && (
                <ul className="grid gap-1 text-xs" aria-label="Password requirements">
                  {PASSWORD_RULES.map((r) => {
                    const ok = r.test(form.password);
                    return (
                      <li key={r.label} className={cx('flex items-center gap-1.5', ok ? 'text-matcha' : touched.password ? 'text-err' : 'text-muted')}>
                        {ok ? <CheckCircle2 className="size-3.5" /> : <Circle className="size-3.5" />} {r.label}
                      </li>
                    );
                  })}
                </ul>
              )}
              {!isLogin && (
                <PasswordInput
                  label="Confirm password"
                  id="confirm"
                  name="confirm"
                  autoComplete="new-password"
                  maxLength={100}
                  value={form.confirm}
                  onChange={set('confirm')}
                  onBlur={blur('confirm')}
                  error={shown('confirm')}
                />
              )}

              <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-2">
                <input type="checkbox" className="size-4 accent-[var(--color-shu)]" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                Keep me logged in on this browser
              </label>

              <AnimatePresence mode="wait">
                {error && (
                  <motion.div key="err" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    <ErrorNote message={error} />
                  </motion.div>
                )}
                {success && (
                  <motion.p
                    key="ok"
                    role="status"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 rounded-xl bg-matcha-soft px-3.5 py-2.5 text-sm font-semibold text-matcha"
                  >
                    <CheckCircle2 className="size-4" /> {success}
                  </motion.p>
                )}
              </AnimatePresence>

              {!storageAvailable && (
                <p className="text-xs text-err">Your browser is blocking storage, so your account and progress will be lost when you close this tab.</p>
              )}

              <Button type="submit" loading={busy} disabled={!!success} className="w-full" size="lg" icon={isLogin ? <LogIn className="size-4" /> : <UserPlus className="size-4" />}>
                {isLogin ? 'Log in' : 'Create account'}
              </Button>
            </form>
            <p className="mt-6 text-center text-sm text-ink-2">
              {isLogin ? "Don't have an account? " : 'Already have an account? '}
              <Link to={isLogin ? '/register' : '/login'} state={location.state} className="font-bold text-shu hover:underline">
                {isLogin ? 'Sign up' : 'Log in'}
              </Link>
            </p>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
