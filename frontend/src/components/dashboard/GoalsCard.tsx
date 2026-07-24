import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import { Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { fmt, formatDateDisplay } from '@/lib/format';
import { CATEGORIES } from '@/lib/domain/labels';
import {
  GOAL_METRIC_GROUPS,
  goalMetricDecimals,
  goalMetricLabel,
  goalMetricUnit,
  goalMetricValue,
  goalProgress,
} from '@/lib/domain/goals';
import { useGoals, useGoalMutations } from '@/hooks/useGoals';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import type { DerivedSession, Goal } from '@/types';

/**
 * Dashboard progress-to-goal panel. Progress runs from the subject's first
 * logged value of a metric (0%) to the admin-set target (100%), so it works
 * for decreasing (fat, waist) and increasing (muscle) targets alike.
 */
export function GoalsCard({
  subjectId,
  sessions,
  latest,
}: {
  subjectId: string | null;
  sessions: DerivedSession[];
  latest: DerivedSession;
}) {
  const { t, lang } = useLanguage();
  const { isAdmin } = useAuth();
  const goalsQuery = useGoals(subjectId);
  const [dialog, setDialog] = useState<{ goal: Goal | null } | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const goals = useMemo(
    () => (goalsQuery.data ?? []).filter((g) => g.targetValue != null),
    [goalsQuery.data],
  );

  // First logged value per metric = the progress baseline.
  const baselineFor = (metricKey: string): number | null => {
    for (const session of sessions) {
      const value = goalMetricValue(session, metricKey);
      if (value != null) return value;
    }
    return null;
  };

  if (goalsQuery.isLoading || goalsQuery.isError) return null;
  if (goals.length === 0 && !isAdmin) return null;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 uppercase tracking-[0.06em] text-muted-foreground">
          <Target className="size-4" aria-hidden />
          {t.goalsTitle}
        </CardTitle>
        {isAdmin && (
          <Button
            variant="secondary"
            size="sm"
            className="rounded-full"
            onClick={() => setDialog({ goal: null })}
          >
            <Plus aria-hidden />
            {t.addGoal}
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {goals.length === 0 ? (
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t.noGoalsTitle} — {t.noGoalsAdminHint}
          </p>
        ) : (
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {goals.map((goal) => {
              const target = goal.targetValue!;
              const decimals = goalMetricDecimals(goal.metricKey);
              const unit = goalMetricUnit(goal.metricKey);
              const current = goalMetricValue(latest, goal.metricKey);
              const progress = goalProgress(baselineFor(goal.metricKey), current, target);
              const reached =
                progress === 1 || (progress == null && current != null && current === target);
              return (
                <div key={goal.metricKey}>
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-body">
                      {goalMetricLabel(goal.metricKey, lang)}
                    </span>
                    <span className="flex items-center gap-1.5">
                      {goal.dueDate && (
                        <span className="text-[10.5px] font-medium text-faint-foreground">
                          {formatDateDisplay(goal.dueDate)}
                        </span>
                      )}
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`${t.editGoal}: ${goalMetricLabel(goal.metricKey, lang)}`}
                          onClick={() => setDialog({ goal })}
                        >
                          <Pencil aria-hidden />
                        </Button>
                      )}
                    </span>
                  </div>
                  <div
                    className="relative h-2.5 overflow-hidden rounded-full bg-track"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress == null ? undefined : Math.round(progress * 100)}
                  >
                    <div
                      className={cn(
                        'h-full rounded-full transition-[width,background-color] duration-500 ease-out',
                        reached ? 'bg-tone-good' : 'bg-primary',
                      )}
                      style={{ width: `${(progress ?? 0) * 100}%` }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between text-[10.5px] font-semibold tabular-nums text-muted-foreground">
                    <span>
                      {t.goalCurrent}: {fmt(current, decimals)}
                      {unit && ` ${unit}`}
                    </span>
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={reached ? 'reached' : 'pending'}
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        className="inline-block"
                      >
                        {reached
                          ? t.goalReached
                          : `${t.goalTarget}: ${fmt(target, decimals)}${unit ? ` ${unit}` : ''}`}
                      </motion.span>
                    </AnimatePresence>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      {dialog && (
        <GoalDialog
          subjectId={subjectId}
          goal={dialog.goal}
          existingKeys={goals.map((g) => g.metricKey)}
          onClose={() => setDialog(null)}
        />
      )}
    </Card>
  );
}

function GoalDialog({
  subjectId,
  goal,
  existingKeys,
  onClose,
}: {
  subjectId: string | null;
  goal: Goal | null;
  existingKeys: string[];
  onClose: () => void;
}) {
  const { t, lang } = useLanguage();
  const { upsert, remove } = useGoalMutations(subjectId);
  const [metricKey, setMetricKey] = useState(goal?.metricKey ?? '');
  const [target, setTarget] = useState(goal?.targetValue != null ? String(goal.targetValue) : '');
  const [dueDate, setDueDate] = useState(goal?.dueDate ?? '');
  const [error, setError] = useState<string | null>(null);

  const categoryLabel = (categoryKey: string) =>
    CATEGORIES.find((c) => c.key === categoryKey)?.[lang] ?? categoryKey;

  const onSave = async () => {
    const targetValue = Number(target);
    if (!metricKey || target.trim() === '' || !Number.isFinite(targetValue)) {
      return setError(t.goalFillFields);
    }
    try {
      await upsert.mutateAsync({
        metricKey,
        input: { targetValue, dueDate: dueDate || null },
      });
      toast.success(t.goalSaved);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t.saveFailed);
    }
  };

  const onDelete = async () => {
    try {
      await remove.mutateAsync(goal!.metricKey);
      toast.success(t.goalDeleted);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t.deleteFailed);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{goal ? t.editGoal : t.addGoal}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3.5">
          <div>
            <Label htmlFor="goal-metric">{t.goalMetric}</Label>
            <Select
              id="goal-metric"
              className="mt-1.5"
              value={metricKey}
              disabled={!!goal}
              onChange={(e) => { setMetricKey(e.target.value); setError(null); }}
            >
              <option value="">…</option>
              {GOAL_METRIC_GROUPS.map((group) => (
                <optgroup key={group.categoryKey} label={categoryLabel(group.categoryKey)}>
                  {group.keys.map((key) => (
                    <option key={key} value={key} disabled={!goal && existingKeys.includes(key)}>
                      {goalMetricLabel(key, lang)}
                      {goalMetricUnit(key) ? ` (${goalMetricUnit(key)})` : ''}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="goal-target">{t.goalTarget}</Label>
            <Input
              id="goal-target"
              className="mt-1.5"
              type="number"
              inputMode="decimal"
              step="any"
              value={target}
              onChange={(e) => { setTarget(e.target.value); setError(null); }}
            />
          </div>
          <div>
            <Label htmlFor="goal-due">{t.goalDueDate}</Label>
            <Input
              id="goal-due"
              className="mt-1.5"
              type="date"
              value={dueDate}
              onChange={(e) => { setDueDate(e.target.value); setError(null); }}
            />
          </div>
          {error && <p role="alert" className="text-xs font-semibold text-tone-bad-text">{error}</p>}
        </div>
        <DialogFooter>
          {goal && (
            <Button
              variant="destructive-outline"
              className="sm:mr-auto"
              loading={remove.isPending}
              onClick={() => void onDelete()}
            >
              <Trash2 aria-hidden />
              {t.deleteGoal}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>{t.cancel}</Button>
          <Button loading={upsert.isPending} onClick={() => void onSave()}>
            {upsert.isPending ? t.savingLabel : t.saveChanges}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
