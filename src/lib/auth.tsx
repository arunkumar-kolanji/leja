import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import type { Settings, Stats, User } from '../../shared/types';

interface Totals {
  today: number;
  total: number;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  totals: Totals;
  streak: number;
  login(email: string, password: string): Promise<User>;
  register(name: string, email: string, password: string): Promise<User>;
  logout(): Promise<void>;
  updateProfile(patch: Partial<Pick<User, 'name' | 'level' | 'onboarded'>> & { settings?: Partial<Settings> }): Promise<User>;
  refreshUser(): Promise<void>;
  refreshStats(): Promise<Stats | null>;
  setTotals(t: Totals): void;
}

const Ctx = createContext<AuthState | null>(null);
const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [totals, setTotals] = useState<Totals>({ today: 0, total: 0 });
  const [streak, setStreak] = useState(0);

  const refreshStats = useCallback(async () => {
    try {
      const s = await api<Stats>('/stats');
      setTotals({ today: s.todayPoints, total: s.totalPoints });
      setStreak(s.streak);
      return s;
    } catch {
      return null;
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const { user } = await api<{ user: User | null }>('/auth/me');
    setUser(user);
    if (user) {
      if (user.timezone !== timezone()) api('/me', { method: 'PATCH', body: { timezone: timezone() } }).catch(() => {});
      refreshStats();
    }
  }, [refreshStats]);

  useEffect(() => {
    refreshUser()
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
    const onUnauthorized = () => setUser(null);
    window.addEventListener('leja:unauthorized', onUnauthorized);
    return () => window.removeEventListener('leja:unauthorized', onUnauthorized);
  }, [refreshUser]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      totals,
      streak,
      async login(email, password) {
        const { user } = await api<{ user: User }>('/auth/login', { body: { email, password, timezone: timezone() } });
        setUser(user);
        refreshStats();
        return user;
      },
      async register(name, email, password) {
        const { user } = await api<{ user: User }>('/auth/register', { body: { name, email, password, timezone: timezone() } });
        setUser(user);
        setTotals({ today: 0, total: 0 });
        return user;
      },
      async logout() {
        await api('/auth/logout', { method: 'POST', body: {} });
        setUser(null);
      },
      async updateProfile(patch) {
        const { user } = await api<{ user: User }>('/me', { method: 'PATCH', body: patch });
        setUser(user);
        return user;
      },
      refreshUser,
      refreshStats,
      setTotals,
    }),
    [user, loading, totals, streak, refreshUser, refreshStats],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}

/** For pages behind RequireAuth, where the user is guaranteed. */
export function useUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('No user');
  return user;
}
