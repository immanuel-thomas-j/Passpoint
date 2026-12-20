import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AppShellSkeleton } from './components/Skeleton';
import { PassPointProvider, usePassPoint } from './lib/store';
import { CheckInPage } from './pages/CheckInPage';
import { DashboardPage } from './pages/DashboardPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { PassesPage } from './pages/PassesPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsAuthPage } from './pages/SettingsAuthPage';
import { StudentPassesPage } from './pages/StudentPassesPage';
import { SyncConflictsPage } from './pages/SyncConflictsPage';
import { WorkshopsPage } from './pages/WorkshopsPage';
import type { UserRole } from './types/passpoint';

const ROLE_DEFAULT_PATH: Record<UserRole, string> = {
  admin: '/dashboard',
  volunteer: '/check-in',
  student: '/my-passes',
};

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    const pane = document.getElementById('passpoint-scroll-pane');
    if (pane) {
      pane.scrollTo({ top: 0, behavior: 'instant' });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [pathname]);
  return null;
};

const PublicHomeGate: React.FC = () => {
  const { isAuthenticated, user } = usePassPoint();
  if (isAuthenticated) {
    return <Navigate to={ROLE_DEFAULT_PATH[user.role]} replace />;
  }
  return <HomePage />;
};

const RequireRole: React.FC<{ allow: UserRole[]; children: React.ReactElement }> = ({
  allow,
  children,
}) => {
  const { isAuthenticated, user } = usePassPoint();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (!allow.includes(user.role)) {
    return <Navigate to={ROLE_DEFAULT_PATH[user.role]} replace />;
  }
  return children;
};

const AppRoutes: React.FC = () => {
  const { ready } = usePassPoint();

  if (!ready) {
    return <AppShellSkeleton />;
  }

  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<PublicHomeGate />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/dashboard"
            element={
              <RequireRole allow={['admin']}>
                <DashboardPage />
              </RequireRole>
            }
          />
          <Route
            path="/passes"
            element={
              <RequireRole allow={['admin', 'volunteer']}>
                <PassesPage />
              </RequireRole>
            }
          />
          <Route
            path="/check-in"
            element={
              <RequireRole allow={['admin', 'volunteer']}>
                <CheckInPage />
              </RequireRole>
            }
          />
          <Route
            path="/sync"
            element={
              <RequireRole allow={['admin', 'volunteer']}>
                <SyncConflictsPage />
              </RequireRole>
            }
          />
          <Route
            path="/my-passes"
            element={
              <RequireRole allow={['student']}>
                <StudentPassesPage />
              </RequireRole>
            }
          />
          <Route
            path="/workshops"
            element={
              <RequireRole allow={['admin', 'volunteer', 'student']}>
                <WorkshopsPage />
              </RequireRole>
            }
          />
          <Route
            path="/profile"
            element={
              <RequireRole allow={['admin', 'volunteer', 'student']}>
                <ProfilePage />
              </RequireRole>
            }
          />
          <Route
            path="/settings"
            element={
              <RequireRole allow={['admin', 'volunteer', 'student']}>
                <SettingsAuthPage />
              </RequireRole>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  );
};

export function App() {
  return (
    <PassPointProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </PassPointProvider>
  );
}

export default App;
