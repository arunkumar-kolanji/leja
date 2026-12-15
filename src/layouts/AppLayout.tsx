import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3, BookOpen, ClipboardCheck, Flame, Home, ListChecks, LogOut, Mic, Moon, PenTool, Spline, Star, Sun, User as UserIcon,
} from 'lucide-react';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';
import { useTheme } from '../hooks/useTheme';
import { Logo, Spinner, cx } from '../components/ui';

export const SECTIONS = [
  { to: '/speak', label: 'Speak', full: 'Speak Japanese', jp: '話す', icon: Mic },
  { to: '/write', label: 'Write', full: 'Write Japanese', jp: '書く', icon: PenTool },
  { to: '/learn', label: 'Learn', full: 'Learn Japanese', jp: '学ぶ', icon: BookOpen },
  { to: '/spell', label: 'Spell', full: 'Spell Japanese', jp: '綴る', icon: Spline },
  { to: '/tasks', label: 'Tasks', full: 'Tasks', jp: '課題', icon: ListChecks },
  { to: '/tests', label: 'Tests', full: 'Tests', jp: '試験', icon: ClipboardCheck },
];

function SideLink({ to, icon: Icon, label, jp }: { to: string; icon: typeof Home; label: string; jp?: string }) {
  return (
    <NavLink
      to={to}
      end={to === '/dashboard'}
      className={({ isActive }) =>
        cx(
          'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition',
          isActive ? 'bg-shu-soft text-shu' : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
        )
      }
    >
      <Icon className="size-5" />
      <span className="flex-1">{label}</span>
      {jp && <span className="jp text-xs text-muted group-hover:text-ink-2">{jp}</span>}
    </NavLink>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  if (!user) return null;
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="grid size-10 place-items-center rounded-full bg-ai text-sm font-extrabold text-white dark:text-paper"
        aria-label="Account menu"
        aria-expanded={open}
      >
        {user.name.slice(0, 1).toUpperCase()}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-xl"
          >
            <div className="px-3 py-2">
              <p className="truncate font-bold">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            {[
              { to: '/progress', label: 'My progress', icon: BarChart3 },
              { to: '/profile', label: 'Profile & settings', icon: UserIcon },
            ].map((i) => (
              <Link key={i.to} to={i.to} onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-surface-2">
                <i.icon className="size-4" /> {i.label}
              </Link>
            ))}
            <button
              onClick={async () => {
                logout();
                navigate('/');
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold text-err hover:bg-err-soft"
            >
              <LogOut className="size-4" /> Log out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ThemeButton() {
  const [theme, toggle] = useTheme();
  return (
    <button onClick={toggle} className="grid size-10 place-items-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
      {theme === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
    </button>
  );
}

function PointsPill() {
  const { user } = useAuth();
  const { totals, streak } = useProgress();
  const target = user?.settings.dailyTarget ?? 100;
  return (
    <Link to="/progress" className="flex items-center gap-3 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-bold">
      <span className="flex items-center gap-1 text-kin" title="Daily streak">
        <Flame className="size-4" /> {streak}
      </span>
      <span className="h-4 w-px bg-line" />
      <span className="flex items-center gap-1" title="Today's points / daily target">
        <Star className="size-4 text-shu" />
        <motion.span key={totals.today} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className="tabular-nums">
          {totals.today}
        </motion.span>
        <span className="hidden font-semibold text-muted sm:inline">/ {target}</span>
      </span>
    </Link>
  );
}

export function AppLayout({ children }: { children?: ReactNode }) {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  return (
    <div className="min-h-dvh bg-paper">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-surface/80 px-4 py-5 backdrop-blur lg:flex">
        <Link to="/dashboard" className="px-2">
          <Logo />
        </Link>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          <SideLink to="/dashboard" icon={Home} label="Dashboard" />
          <p className="mt-5 mb-1 px-3 text-[11px] font-bold tracking-[0.15em] text-muted uppercase">Learning</p>
          {SECTIONS.map((s) => (
            <SideLink key={s.to} to={s.to} icon={s.icon} label={s.full} jp={s.jp} />
          ))}
          <p className="mt-5 mb-1 px-3 text-[11px] font-bold tracking-[0.15em] text-muted uppercase">You</p>
          <SideLink to="/progress" icon={BarChart3} label="Progress" />
          <SideLink to="/profile" icon={UserIcon} label="Profile" />
        </nav>
        <p className="px-3 text-xs text-muted">Learn Japanese the Easy Way.</p>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-line bg-paper/85 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <Link to="/dashboard" className="lg:hidden" aria-label="Dashboard">
              <Logo />
            </Link>
            <div className="hidden lg:block" />
            <div className="flex items-center gap-1.5 sm:gap-2">
              <PointsPill />
              <ThemeButton />
              <UserMenu />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 lg:pb-12">
          <motion.div key={location.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            <Suspense fallback={<Spinner />}>{children ?? <Outlet />}</Suspense>
          </motion.div>
        </main>
      </div>

      {/* Mobile bottom navigation with the six learning sections */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Sections">
        <div className="mx-auto grid max-w-lg grid-cols-6">
          {SECTIONS.map((s) => (
            <NavLink
              key={s.to}
              to={s.to}
              className={({ isActive }) => cx('flex flex-col items-center gap-0.5 py-2 text-[11px] font-bold', isActive ? 'text-shu' : 'text-muted')}
            >
              <s.icon className="size-5" />
              {s.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
