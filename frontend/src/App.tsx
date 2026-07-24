import { Suspense, lazy, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { DetailPage } from '@/pages/DetailPage';
import { useAuth } from '@/hooks/useAuth';
import { useSubjects } from '@/hooks/useSubjects';
import type { TabKey } from '@/layouts/navigation';

// Code-split the tabs that carry heavy dependencies (recharts) or are
// admin-only — they load on first open, not with the shell.
const HistoryPage = lazy(() =>
  import('@/pages/HistoryPage').then((m) => ({ default: m.HistoryPage })),
);
const LogDataPage = lazy(() =>
  import('@/pages/LogDataPage').then((m) => ({ default: m.LogDataPage })),
);
const UsersPage = lazy(() =>
  import('@/pages/UsersPage').then((m) => ({ default: m.UsersPage })),
);

function TabFallback() {
  return (
    <div className="flex justify-center py-16">
      <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="Loading" />
    </div>
  );
}

export function App() {
  const { user, isAdmin, isChecking } = useAuth();
  const subjectsQuery = useSubjects();
  const [tab, setTab] = useState<TabKey>('dashboard');
  const [subjectId, setSubjectId] = useState<string | null>(null);

  const subjects = subjectsQuery.data ?? [];

  // Keep the selected subject valid: default to the first visible subject,
  // and fall back if the selected one was deleted.
  useEffect(() => {
    if (subjects.length === 0) {
      setSubjectId(null);
      return;
    }
    if (!subjectId || !subjects.some((s) => s.id === subjectId)) {
      setSubjectId(subjects[0]!.id);
    }
  }, [subjects, subjectId]);

  // Reset UI state across login/logout boundaries.
  useEffect(() => {
    setTab('dashboard');
    setSubjectId(null);
  }, [user?.username]);

  if (isChecking) {
    return (
      <div className="flex h-app items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading" />
      </div>
    );
  }

  if (!user) return <LoginPage />;

  // Admin-only tabs fall back to the dashboard for regular users.
  const effectiveTab: TabKey = (tab === 'log' || tab === 'users') && !isAdmin ? 'dashboard' : tab;

  return (
    <AppShell
      tab={effectiveTab}
      onTabChange={setTab}
      subjects={subjects}
      selectedSubjectId={subjectId}
      onSelectSubject={setSubjectId}
    >
      <Suspense fallback={<TabFallback />}>
        {effectiveTab === 'dashboard' && <DashboardPage subjectId={subjectId} onNavigate={setTab} />}
        {effectiveTab === 'detail' && <DetailPage subjectId={subjectId} />}
        {effectiveTab === 'history' && <HistoryPage subjectId={subjectId} />}
        {effectiveTab === 'log' && <LogDataPage subjectId={subjectId} onNavigate={setTab} />}
        {effectiveTab === 'users' && <UsersPage />}
      </Suspense>
    </AppShell>
  );
}
