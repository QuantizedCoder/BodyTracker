import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Inbox } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { TrendChart, type TrendPoint } from '@/components/history/TrendChart';
import { CategoryTabBar } from '@/components/CategoryTabBar';
import { CATEGORIES, decimalsFor, metricLabel, metricUnit } from '@/lib/domain/labels';
import { computeDelta, directionFor, getMetricValue } from '@/lib/domain/metrics';
import { useDerivedSessions } from '@/hooks/useSessions';
import { useGoals } from '@/hooks/useGoals';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Category } from '@/lib/domain/labels';

// Somatotype is visualized on the dashboard's somatochart instead — its
// three components don't read well as separate line charts.
const HISTORY_CATEGORIES = CATEGORIES.filter((cat) => cat.key !== 'somatotipo');

/** Direction for history deltas — legacy behavior per category. */
function historyDirection(categoryKey: string, metricKey: string) {
  if (categoryKey === 'composicion') {
    if (metricKey === 'musculoPct' || metricKey === 'masaMagraKg') return 'up' as const;
    if (metricKey === 'masaOseaPct') return 'neutral' as const;
    return 'down' as const;
  }
  const category = HISTORY_CATEGORIES.find((c) => c.key === categoryKey);
  return directionFor(metricKey, category);
}

/** The goal-table key for a chart metric (grouped keys carry their prefix). */
function goalKeyFor(category: Category, metricKey: string): string {
  return category.group && category.group !== 'somatotype'
    ? `${category.group}.${metricKey}`
    : metricKey;
}

export function HistoryPage({ subjectId }: { subjectId: string | null }) {
  const { t, lang } = useLanguage();
  const { sessions, isLoading, isError, refetch } = useDerivedSessions(subjectId);
  const goalsQuery = useGoals(subjectId);
  const [categoryKey, setCategoryKey] = useState('composicion');

  const goalByKey = useMemo(() => {
    const map = new Map<string, number>();
    for (const goal of goalsQuery.data ?? []) {
      if (goal.targetValue != null) map.set(goal.metricKey, goal.targetValue);
    }
    return map;
  }, [goalsQuery.data]);

  const activeCategory =
    HISTORY_CATEGORIES.find((c) => c.key === categoryKey) ?? HISTORY_CATEGORIES[1]!;

  const charts = useMemo(() => {
    return activeCategory.metrics
      .map((key) => {
        const points: TrendPoint[] = sessions
          .map((s) => ({ date: s.date, value: getMetricValue(s, activeCategory, key) }))
          .filter((p): p is TrendPoint => p.value != null && !Number.isNaN(p.value));
        if (points.length < 2) return null;
        const last = points[points.length - 1]!.value;
        const prev = points[points.length - 2]!.value;
        return {
          key,
          points,
          delta: computeDelta(last, prev, historyDirection(activeCategory.key, key)),
        };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);
  }, [sessions, activeCategory]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-3/4 rounded-full" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-52" />
          <Skeleton className="h-52" />
          <Skeleton className="h-52" />
        </div>
      </div>
    );
  }
  if (isError) return <ErrorState onRetry={refetch} />;
  if (sessions.length === 0) {
    return <EmptyState icon={Inbox} title={t.noSessionsTitle} body={t.noSessionsBody} />;
  }

  return (
    <div>
      <CategoryTabBar
        categories={HISTORY_CATEGORIES}
        activeKey={activeCategory.key}
        onSelect={setCategoryKey}
        ariaLabel={t.history}
        className="mb-4"
      />

      {charts.length === 0 ? (
        <EmptyState icon={Inbox} title={t.notAvailable} body={t.metricNoHistory} />
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeCategory.key}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="grid gap-4 lg:grid-cols-2"
          >
            {charts.map((chart) => (
              <TrendChart
                key={`${activeCategory.key}-${chart.key}`}
                label={metricLabel(chart.key, lang)}
                unit={metricUnit(chart.key)}
                decimals={decimalsFor(chart.key)}
                points={chart.points}
                delta={chart.delta}
                goal={goalByKey.get(goalKeyFor(activeCategory, chart.key)) ?? null}
              />
            ))}
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}
