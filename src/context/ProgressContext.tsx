/**
 * Learning progress as React state: scores, streak and statistics for the logged-in user.
 * Recomputed from LocalStorage whenever an engine records progress (CHANGE_EVENT).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Stats } from '../types';
import { useAuth } from './AuthContext';
import { getStats } from '../utils/scoring';
import { CHANGE_EVENT } from '../utils/storage';
import { resetProgress as resetAll } from '../utils/auth';

interface ProgressState {
  stats: Stats | null;
  totals: { today: number; total: number };
  streak: number;
  refresh(): void;
  /** Wipe scores, lessons, tasks, tests and streaks for the current user. */
  resetProgress(): void;
}

const Ctx = createContext<ProgressState | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const { user, refreshUser } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);

  const refresh = useCallback(() => {
    try {
      setStats(user ? getStats() : null);
    } catch {
      setStats(null);
    }
  }, [user]);

  useEffect(() => {
    refresh();
    window.addEventListener(CHANGE_EVENT, refresh);
    // A new day can start while the app is open; recheck "today" when the tab regains focus.
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener(CHANGE_EVENT, refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  const value = useMemo<ProgressState>(
    () => ({
      stats,
      totals: { today: stats?.todayPoints ?? 0, total: stats?.totalPoints ?? 0 },
      streak: stats?.streak ?? 0,
      refresh,
      resetProgress() {
        resetAll();
        refreshUser();
        refresh();
      },
    }),
    [stats, refresh, refreshUser],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProgress(): ProgressState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useProgress must be used inside ProgressProvider');
  return v;
}
