import { motion } from 'framer-motion';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ThemeButton } from '../components/Layout';
import { Button, Card, ErrorNote, Input, Logo } from '../components/ui';
import { errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isLogin = mode === 'login';

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!isLogin && password.length < 8) return setError('Password must be at least 8 characters.');
    setBusy(true);
    try {
      const user = isLogin ? await login(email, password) : await register(name, email, password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(!user.onboarded ? '/onboarding' : from ?? '/dashboard', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-seigaiha flex min-h-dvh flex-col bg-paper">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/">
          <Logo />
        </Link>
        <ThemeButton />
      </header>
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
          <Card className="p-7 sm:p-9">
            <p className="jp text-sm font-bold tracking-[0.2em] text-shu">{isLogin ? 'おかえりなさい' : 'はじめまして'}</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{isLogin ? 'Welcome back' : 'Create your account'}</h1>
            <p className="mt-1 text-ink-2">{isLogin ? 'Log in to continue your Japanese journey.' : 'Start learning Japanese in under a minute.'}</p>
            <form onSubmit={onSubmit} className="mt-7 space-y-4">
              {!isLogin && <Input label="Your name" name="name" autoComplete="name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />}
              <Input label="Email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              <Input
                label="Password"
                name="password"
                type="password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                required
                minLength={isLogin ? undefined : 8}
                hint={isLogin ? undefined : 'At least 8 characters.'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {error && <ErrorNote message={error} />}
              <Button type="submit" loading={busy} className="w-full" size="lg">
                {isLogin ? 'Log in' : 'Sign up'}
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
