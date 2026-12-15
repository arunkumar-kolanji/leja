/**
 * Demo authentication state. Accounts and the session live in browser storage only —
 * see utils/auth.ts. This is NOT secure production authentication.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from '../types';
import * as auth from '../utils/auth';
import { CHANGE_EVENT } from '../utils/storage';

interface AuthState {
  user: User | null;
  loading: boolean;
  logout(): void;
  updateProfile(patch: auth.ProfilePatch): Promise<User>;
  changePassword(current: string, next: string): Promise<void>;
  deleteAccount(): void;
  /** Re-read the logged-in user from storage (after login, registration or progress changes). */
  refreshUser(): void;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Keep the same object when nothing changed, so effects that depend on `user` don't re-run on every save.
  const refreshUser = useCallback(() => {
    const next = auth.getCurrentUser();
    setUser((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, []);

  useEffect(() => {
    auth.ensureDemoUser();
    refreshUser();
    setLoading(false);
    // Stay in sync with changes made by the engines (e.g. a level unlocked by a test) and by other tabs.
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith('leja:')) refreshUser();
    };
    window.addEventListener(CHANGE_EVENT, refreshUser);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CHANGE_EVENT, refreshUser);
      window.removeEventListener('storage', onStorage);
    };
  }, [refreshUser]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      logout() {
        auth.logout();
        setUser(null);
      },
      async updateProfile(patch) {
        const u = auth.updateProfile(patch);
        setUser(u);
        return u;
      },
      changePassword: auth.changePassword,
      deleteAccount() {
        auth.deleteAccount();
        setUser(null);
      },
      refreshUser,
    }),
    [user, loading, refreshUser],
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
