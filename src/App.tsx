/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AddSheet } from './components/AddSheet';
import { BottomTabs } from './components/BottomTabs';
import { DesktopSidebar } from './components/DesktopSidebar';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { useNativeBackGuard } from './hooks/useNativeBackGuard';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { MoreHub } from './pages/MoreHub';
import { Welcome } from './pages/Welcome';
import { Reading } from './types';
import { initPwaNativeTouchGuards } from './utils/pwaNativeGuards';

// Code-split heavy secondary routes for instant mobile PWA boot
const AddReading = lazy(() =>
  import('./pages/AddReading').then((m) => ({ default: m.AddReading }))
);
const DoctorConsult = lazy(() =>
  import('./pages/DoctorConsult').then((m) => ({ default: m.DoctorConsult }))
);
const FoodGuide = lazy(() =>
  import('./pages/FoodGuide').then((m) => ({ default: m.FoodGuide }))
);
const ForgotPassword = lazy(() =>
  import('./pages/ForgotPassword').then((m) => ({ default: m.ForgotPassword }))
);
const History = lazy(() =>
  import('./pages/History').then((m) => ({ default: m.History }))
);
const Insights = lazy(() =>
  import('./pages/Insights').then((m) => ({ default: m.Insights }))
);
const JoinFamily = lazy(() =>
  import('./pages/JoinFamily').then((m) => ({ default: m.JoinFamily }))
);
const ManageFamily = lazy(() =>
  import('./pages/ManageFamily').then((m) => ({ default: m.ManageFamily }))
);
const MedicinesSavings = lazy(() =>
  import('./pages/MedicinesSavings').then((m) => ({ default: m.MedicinesSavings }))
);
const MemberProfile = lazy(() =>
  import('./pages/MemberProfile').then((m) => ({ default: m.MemberProfile }))
);
const PehleAI = lazy(() =>
  import('./pages/PehleAI').then((m) => ({ default: m.PehleAI }))
);
const ReadingResult = lazy(() =>
  import('./pages/ReadingResult').then((m) => ({ default: m.ReadingResult }))
);
const RegisterManager = lazy(() =>
  import('./pages/RegisterManager').then((m) => ({ default: m.RegisterManager }))
);
const Reports = lazy(() =>
  import('./pages/Reports').then((m) => ({ default: m.Reports }))
);
const Settings = lazy(() =>
  import('./pages/Settings').then((m) => ({ default: m.Settings }))
);

const RouteSkeleton: React.FC = () => (
  <div className="min-h-screen w-full bg-[#F2F2F7] dark:bg-black px-4 sm:px-6 lg:px-8 pt-6 pb-24">
    <div className="max-w-5xl mx-auto space-y-4 animate-pulse">
      <div className="h-7 w-44 rounded-xl bg-slate-200/80 dark:bg-[#18181B]" />
      <div className="h-24 w-full rounded-[20px] bg-white dark:bg-[#0D0D0D] border border-slate-200/70 dark:border-neutral-800" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="h-36 rounded-[20px] bg-white dark:bg-[#0D0D0D] border border-slate-200/70 dark:border-neutral-800" />
        <div className="h-36 rounded-[20px] bg-white dark:bg-[#0D0D0D] border border-slate-200/70 dark:border-neutral-800" />
      </div>
    </div>
  </div>
);

function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  const [globalAddOpen, setGlobalAddOpen] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  // Smart Back-Button Navigation Guard (modal-first dismiss, return to Summary, double-back exit)
  const { backToast } = useNativeBackGuard(Boolean(user));

  // Native PWA touch guards (disable app-wide pinch/double-tap zoom except inside ReportViewerModal)
  useEffect(() => {
    return initPwaNativeTouchGuards();
  }, []);

  const hideBottomNavPaths = [
    '/welcome',
    '/login',
    '/forgot-password',
    '/register',
    '/join',
    '/add-reading',
    '/result',
  ];

  const shouldShowBottomNav = user && !hideBottomNavPaths.includes(location.pathname);

  const handleGlobalReadingSaved = (reading: Reading, memberName: string) => {
    setGlobalAddOpen(false);
    window.dispatchEvent(
      new CustomEvent('pehle-reading-saved', { detail: { reading, memberName } })
    );
    setSavedToast(`Reading saved for ${memberName}`);
    window.setTimeout(() => setSavedToast(null), 2600);
  };

  return (
    <div className="mobile-scroll-shell min-h-screen w-full bg-[#F2F2F7] dark:bg-black flex flex-col selection:bg-[#0D9488] selection:text-white transition-colors overflow-x-clip">
      {savedToast && (
        <div className="lg:hidden fixed top-[calc(env(safe-area-inset-top)+62px)] left-1/2 -translate-x-1/2 z-70 px-4 py-2 rounded-full bg-[#0D9488] text-white text-xs font-bold shadow-lg animate-in fade-in slide-in-from-top-1 duration-200 pointer-events-none whitespace-nowrap">
          {savedToast}
        </div>
      )}

      {backToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+82px)] lg:bottom-6 left-1/2 -translate-x-1/2 z-70 px-4 py-2.5 rounded-full bg-[#0E1B2C]/95 dark:bg-[#1C1C1E]/95 text-white text-xs font-semibold shadow-xl border border-white/10 backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-150 pointer-events-none whitespace-nowrap"
        >
          {backToast}
        </div>
      )}

      <div className="flex-1 w-full lg:flex lg:items-stretch">
        {shouldShowBottomNav && <DesktopSidebar />}
        <div className={`flex-1 min-w-0 w-full ${shouldShowBottomNav ? 'pb-24 lg:pb-0' : ''}`}>
          {children}
        </div>
      </div>
      {shouldShowBottomNav && (
        <BottomTabs onOpenAddSheet={() => setGlobalAddOpen(true)} />
      )}
      {shouldShowBottomNav && (
        <AddSheet
          isOpen={globalAddOpen}
          onClose={() => setGlobalAddOpen(false)}
          onSuccess={handleGlobalReadingSaved}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <PreferencesProvider>
      <AuthProvider>
        <HashRouter>
          <AppLayout>
            <Suspense fallback={<RouteSkeleton />}>
              <Routes>
                {/* Public Auth Routes (Locked when authenticated -> redirect to Summary) */}
                <Route
                  path="/welcome"
                  element={
                    <PublicOnlyRoute>
                      <Welcome />
                    </PublicOnlyRoute>
                  }
                />
                <Route
                  path="/login"
                  element={
                    <PublicOnlyRoute>
                      <Login />
                    </PublicOnlyRoute>
                  }
                />
                <Route
                  path="/forgot-password"
                  element={
                    <PublicOnlyRoute>
                      <ForgotPassword />
                    </PublicOnlyRoute>
                  }
                />
                <Route
                  path="/register"
                  element={
                    <PublicOnlyRoute>
                      <RegisterManager />
                    </PublicOnlyRoute>
                  }
                />
                <Route
                  path="/join"
                  element={
                    <PublicOnlyRoute>
                      <JoinFamily />
                    </PublicOnlyRoute>
                  }
                />

                {/* Protected Routes */}
                <Route
                  path="/"
                  element={
                    <ProtectedRoute>
                      <Home />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/add-reading"
                  element={
                    <ProtectedRoute>
                      <AddReading />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/result"
                  element={
                    <ProtectedRoute>
                      <ReadingResult />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/history"
                  element={
                    <ProtectedRoute>
                      <History />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/track"
                  element={
                    <ProtectedRoute>
                      <History />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/reports"
                  element={
                    <ProtectedRoute>
                      <Reports />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/insights"
                  element={
                    <ProtectedRoute>
                      <Insights />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/me"
                  element={
                    <ProtectedRoute>
                      <MemberProfile />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/member/:id"
                  element={
                    <ProtectedRoute>
                      <MemberProfile />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/family"
                  element={
                    <ProtectedRoute>
                      <ManageFamily />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/medicines"
                  element={
                    <ProtectedRoute>
                      <MedicinesSavings />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/food-guide"
                  element={
                    <ProtectedRoute>
                      <FoodGuide />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/consult"
                  element={
                    <ProtectedRoute>
                      <DoctorConsult />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/more"
                  element={
                    <ProtectedRoute>
                      <MoreHub />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <ProtectedRoute>
                      <Settings />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/pehle-ai"
                  element={
                    <ProtectedRoute>
                      <PehleAI />
                    </ProtectedRoute>
                  }
                />

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </AppLayout>
        </HashRouter>
      </AuthProvider>
    </PreferencesProvider>
  );
}
