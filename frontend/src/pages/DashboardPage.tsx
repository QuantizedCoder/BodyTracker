import { ClipboardPlus, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Body3DViewer } from '@/components/dashboard/Body3DViewer';
import { SomatotypeCard } from '@/components/dashboard/SomatotypeCard';
import { GoalsCard } from '@/components/dashboard/GoalsCard';
import { useDerivedSessions } from '@/hooks/useSessions';
import { useSubjects } from '@/hooks/useSubjects';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import type { TabKey } from '@/layouts/navigation';

export function DashboardPage({
  subjectId,
  onNavigate,
}: {
  subjectId: string | null;
  onNavigate: (tab: TabKey) => void;
}) {
  const { t } = useLanguage();
  const { isAdmin } = useAuth();
  const { sessions, latest, isLoading, isError, refetch } = useDerivedSessions(subjectId);
  const subjects = useSubjects().data ?? [];

  if (isLoading) return <DashboardSkeleton />;
  if (isError) return <ErrorState onRetry={refetch} />;
  if (!latest) {
    return (
      <EmptyState
        icon={Inbox}
        title={t.noSessionsTitle}
        body={isAdmin ? t.noSessionsBodyAdmin : t.noSessionsBody}
        action={
          isAdmin ? (
            <Button size="sm" onClick={() => onNavigate('log')}>
              <ClipboardPlus aria-hidden />
              {t.goToLog}
            </Button>
          ) : undefined
        }
      />
    );
  }

  const sex = subjects.find((s) => s.id === subjectId)?.sex ?? 'M';
  // Most recent session that actually has somatotype data (it's optional).
  const somaSource = sessions.slice().reverse().find((s) => s.somatotype) ?? null;

  // minmax(0,…) + min-w-0: grid items default to min-width:auto, so the 3D
  // card's tab row (whose min-content is wider than a phone) would otherwise
  // stretch the track past the viewport on mobile.
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(320px,5fr)_minmax(0,6fr)] lg:items-start lg:gap-x-10">
      <div className="min-w-0 lg:row-span-2 lg:self-stretch">
        <Body3DViewer sex={sex} sessions={sessions} />
      </div>

      {somaSource && <SomatotypeCard session={somaSource} />}

      <GoalsCard subjectId={subjectId} sessions={sessions} latest={latest} />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(320px,5fr)_6fr] lg:gap-x-10">
      <Skeleton className="min-h-[420px] lg:row-span-2 lg:min-h-[640px]" />
      <Skeleton className="h-60" />
      <Skeleton className="h-60" />
    </div>
  );
}
