import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Inbox, Minus, Plus } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { BandPill } from '@/components/BandPill';
import { DeltaBadge } from '@/components/DeltaBadge';
import { cn } from '@/lib/utils';
import { fmt } from '@/lib/format';
import { CATEGORIES, DESCRIPTIONS, decimalsFor, metricLabel, type Category } from '@/lib/domain/labels';
import { BANDS, classify, computeDelta, directionFor, getMetricValue } from '@/lib/domain/metrics';
import { somatoInterpretation } from '@/lib/domain/somatotype';
import { useDerivedSessions } from '@/hooks/useSessions';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Band, Tone } from '@/types';

const TONE_DOT: Record<Tone, string> = {
  good: 'bg-tone-good',
  ok: 'bg-tone-ok',
  warn: 'bg-tone-warn',
  bad: 'bg-tone-bad',
  neutral: 'bg-tone-neutral',
};

const TONE_ROW_BG: Record<Tone, string> = {
  good: 'bg-tone-good-bg',
  ok: 'bg-tone-ok-bg',
  warn: 'bg-tone-warn-bg',
  bad: 'bg-tone-bad-bg',
  neutral: 'bg-tone-neutral-bg',
};

/** Direction override map for the composition category (legacy behavior). */
function detailDirection(category: Category, key: string) {
  if (category.key === 'composicion') {
    if (key === 'musculoPct' || key === 'masaMagraKg') return 'up' as const;
    if (key === 'masaOseaPct') return 'neutral' as const;
    return 'down' as const;
  }
  if (category.key === 'basicas') return 'neutral' as const;
  return directionFor(key, category);
}

/** Rows of "≤ x / x–y / > y" ranges for a metric's classification bands. */
function bandRangeRows(bands: Band[], decimals: number, suffix: string) {
  return bands.map((band, i) => {
    const lower = i === 0 ? null : bands[i - 1]!.max;
    let text: string;
    if (i === 0) text = `≤ ${fmt(band.max, decimals)}${suffix}`;
    else if (band.max === Infinity) text = `> ${fmt(lower, decimals)}${suffix}`;
    else text = `${fmt(lower, decimals)}–${fmt(band.max, decimals)}${suffix}`;
    return { band, text };
  });
}

export function DetailPage({ subjectId }: { subjectId: string | null }) {
  const { t, lang } = useLanguage();
  const { latest, previous, isLoading, isError, refetch } = useDerivedSessions(subjectId);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const allRowIds = useMemo(
    () => CATEGORIES.flatMap((cat) => cat.metrics.map((key) => `${cat.key}-${key}`)),
    [],
  );
  const allOpen = allRowIds.every((id) => expanded[id]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
        <Skeleton className="h-52" />
      </div>
    );
  }
  if (isError) return <ErrorState onRetry={refetch} />;
  if (!latest) {
    return <EmptyState icon={Inbox} title={t.noSessionsTitle} body={t.noSessionsBody} />;
  }

  const toggleRow = (id: string) =>
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  const setAll = (open: boolean) =>
    setExpanded(open ? Object.fromEntries(allRowIds.map((id) => [id, true])) : {});

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <Button variant="secondary" size="sm" onClick={() => setAll(!allOpen)} className="rounded-full">
          {allOpen ? t.collapseAll : t.expandAll}
        </Button>
      </div>

      <div className="gap-5 lg:columns-2 [&>section]:break-inside-avoid">
        {CATEGORIES.map((category) => {
          const footerNote =
            category.group === 'somatotype'
              ? somatoInterpretation(
                  getMetricValue(latest, category, 'endomorfia'),
                  getMetricValue(latest, category, 'mesomorfia'),
                  getMetricValue(latest, category, 'ectomorfia'),
                  lang,
                )
              : null;

          return (
            <section key={category.key} className="mb-5">
              <h2 className="mb-2 text-[12.5px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                {category[lang]}
              </h2>
              <Card className="px-4 py-1">
                {category.metrics.map((key) => {
                  const rowId = `${category.key}-${key}`;
                  const value = getMetricValue(latest, category, key);
                  const prevValue = getMetricValue(previous, category, key);
                  const decimals = decimalsFor(key);
                  const delta = computeDelta(value, prevValue, detailDirection(category, key));
                  const bandDef = BANDS[key];
                  const band = bandDef ? classify(key, value) : null;
                  const isOpen = !!expanded[rowId];
                  const pctSuffix =
                    !category.group &&
                    ['grasaPct', 'musculoPct', 'masaVisceralPct', 'masaOseaPct'].includes(key)
                      ? '%'
                      : '';

                  return (
                    <div key={rowId} className="border-b border-border last:border-b-0">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleRow(rowId)}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
                      >
                        <span className="flex items-center gap-2 whitespace-nowrap text-[12.5px] font-semibold text-body">
                          <span
                            aria-hidden
                            className="flex size-4 items-center justify-center rounded-full border border-faint-foreground/60 text-faint-foreground"
                          >
                            {isOpen ? <Minus className="size-2.5" /> : <Plus className="size-2.5" />}
                          </span>
                          {metricLabel(key, lang)}
                        </span>
                        <span className="flex items-baseline gap-2.5">
                          <BandPill band={band} />
                          <DeltaBadge delta={delta} decimals={decimals} />
                          <span className="min-w-[52px] text-right font-display text-[15px] font-semibold tabular-nums text-foreground">
                            {fmt(value, decimals)}
                            {pctSuffix}
                          </span>
                        </span>
                      </button>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.18, ease: 'easeOut' }}
                            className="overflow-hidden"
                          >
                            <div className="pb-3.5 pl-6">
                              <p className="mb-2.5 text-[11.5px] leading-relaxed text-muted-foreground">
                                {DESCRIPTIONS[key]?.[lang] ?? ''}
                              </p>
                              {bandDef && (
                                <div className="flex flex-col gap-1.5" aria-label={t.bandScale}>
                                  {bandRangeRows(
                                    bandDef,
                                    key === 'imc' ? 1 : 0,
                                    key === 'imc' ? '' : '%',
                                  ).map(({ band: b, text }, i) => {
                                    const active = band?.bandIndex === i;
                                    return (
                                      <div
                                        key={text}
                                        className={cn(
                                          'flex items-center gap-2 rounded-lg px-2.5 py-1.5',
                                          active ? TONE_ROW_BG[b.tone] : 'bg-transparent',
                                        )}
                                      >
                                        <span
                                          aria-hidden
                                          className={cn('size-2 shrink-0 rounded-full', TONE_DOT[b.tone])}
                                        />
                                        <span className="flex-1 text-[11px] font-semibold text-body">
                                          {b[lang]}
                                          {active && (
                                            <span className="sr-only"> — {t.currentValue}</span>
                                          )}
                                        </span>
                                        <span className="text-[10.5px] font-semibold tabular-nums text-muted-foreground">
                                          {text}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
                {footerNote && (
                  <p className="border-t border-border py-3 text-[11.5px] leading-relaxed text-muted-foreground">
                    {footerNote}
                  </p>
                )}
              </Card>
            </section>
          );
        })}
      </div>
    </div>
  );
}
