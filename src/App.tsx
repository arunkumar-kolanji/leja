import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { Spinner } from './components/ui';
import Welcome from './pages/Welcome';
import AuthPage from './pages/Auth';
const Onboarding = lazy(() => import('./pages/Onboarding'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Speak = lazy(() => import('./pages/Speak'));
const Write = lazy(() => import('./pages/Write'));
const Learn = lazy(() => import('./pages/Learn'));
const Spell = lazy(() => import('./pages/Spell'));
const Tasks = lazy(() => import('./pages/Tasks'));
const Tests = lazy(() => import('./pages/Tests'));
const TestTake = lazy(() => import('./pages/TestTake'));
const Progress = lazy(() => import('./pages/Progress'));
const Profile = lazy(() => import('./pages/Profile'));
import NotFound from './pages/NotFound';

function RequireAuth({ children, allowOnboarding }: { children: ReactNode; allowOnboarding?: boolean }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner label="Loading LeJa…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (!user.onboarded && !allowOnboarding) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner label="Loading LeJa…" />;
  if (user) return <Navigate to={user.onboarded ? '/dashboard' : '/onboarding'} replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
    <Routes>
      <Route path="/" element={<PublicOnly><Welcome /></PublicOnly>} />
      <Route path="/login" element={<PublicOnly><AuthPage mode="login" /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><AuthPage mode="register" /></PublicOnly>} />
      <Route path="/onboarding" element={<RequireAuth allowOnboarding><Onboarding /></RequireAuth>} />
      <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/speak" element={<Speak />} />
        <Route path="/write" element={<Write />} />
        <Route path="/learn" element={<Learn />} />
        <Route path="/spell" element={<Spell />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/tests" element={<Tests />} />
        <Route path="/tests/:id" element={<TestTake />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/profile" element={<Profile />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
    </Suspense>
  );
}
