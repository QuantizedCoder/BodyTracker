import { useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from 'recharts';
import { Card } from '@/components/ui/card';
import { DeltaBadge } from '@/components/DeltaBadge';
import { fmt, formatDateDisplay, formatDateShort } from '@/lib/format';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Delta } from '@/types';

export interface TrendPoint {
  date: string; // YYYY-MM-DD
  value: number;
}

function TrendTooltip({
  active,
  payload,
  decimals,
  unit,
}: TooltipProps<number, string> & { decimals: number; unit: string }) {
  if (!active || !payload?.length) return null;
  const point = payload[0]!.payload as TrendPoint;
  return (
    <div className="rounded-xl border border-border bg-popover px-3 py-2 shadow-pop">
      <div className="font-display text-sm font-bold tabular-nums text-foreground">
        {fmt(point.value, decimals)}
        {unit && <span className="ml-0.5 text-[10px] font-semibold text-muted-foreground">{unit}</span>}
      </div>
      <div className="text-[10.5px] font-medium text-muted-foreground">
        {formatDateDisplay(point.date)}
      </div>
    </div>
  );
}

/**
 * Single-metric trend line. One series per chart, so identity lives in the
 * card title (no legend); the crosshair cursor + tooltip carry exact values,
 * and min/max/latest get direct labels.
 */
export function TrendChart({
  label,
  unit,
  decimals,
  points,
  delta,
  goal,
}: {
  label: string;
  unit: string;
  decimals: number;
  points: TrendPoint[];
  delta: Delta | null;
  /** Optional target value — drawn as a dashed reference line. */
  goal?: number | null;
}) {
  const { lang, t } = useLanguage();

  // Label selectively: lowest, highest, and the most recent point.
  const labeledIndexes = useMemo(() => {
    if (points.length <= 5) return new Set(points.map((_, i) => i));
    let min = 0;
    let max = 0;
    points.forEach((p, i) => {
      if (p.value < points[min]!.value) min = i;
      if (p.value > points[max]!.value) max = i;
    });
    return new Set([min, max, points.length - 1]);
  }, [points]);

  const yDomain = useMemo(() => {
    // Include the goal line in the visible range when one is set.
    const values = points.map((p) => p.value).concat(goal != null ? [goal] : []);
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    const pad = (hi - lo || Math.abs(hi) * 0.05 || 1) * 0.18;
    return [lo - pad, hi + pad] as [number, number];
  }, [points, goal]);

  return (
    <Card className="p-4">
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-xs font-semibold text-muted-foreground">
          {label}
          {unit ? ` (${unit})` : ''}
        </span>
        <DeltaBadge delta={delta} decimals={decimals} />
      </div>
      <div className="h-36" aria-label={`${label} — ${points.length} ${lang === 'es' ? 'sesiones' : 'sessions'}`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 18, right: 12, bottom: 0, left: 4 }}>
            <CartesianGrid vertical={false} strokeWidth={1} />
            <XAxis
              dataKey="date"
              tickFormatter={formatDateShort}
              axisLine={{ stroke: 'var(--chart-axis)', strokeWidth: 1 }}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={28}
            />
            <YAxis
              domain={yDomain}
              width={46}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => fmt(v, decimals > 2 ? 1 : decimals)}
              tickCount={4}
            />
            <Tooltip
              content={<TrendTooltip decimals={decimals} unit={unit} />}
              cursor={{ stroke: 'var(--chart-axis)', strokeWidth: 1 }}
            />
            {goal != null && (
              <ReferenceLine
                y={goal}
                stroke="var(--chart-goal, var(--chart-axis))"
                strokeDasharray="6 4"
                strokeWidth={1.5}
                ifOverflow="extendDomain"
                label={{
                  value: `${t.goalLineLabel} ${fmt(goal, decimals)}`,
                  position: 'insideBottomRight',
                  className: 'fill-[var(--muted-foreground)] text-[10px] font-bold',
                }}
              />
            )}
            <Line
              type="monotone"
              dataKey="value"
              stroke="var(--chart-line)"
              strokeWidth={2}
              strokeLinecap="round"
              dot={{ r: 4, fill: 'var(--chart-line)', stroke: 'var(--card)', strokeWidth: 2 }}
              activeDot={{ r: 5, fill: 'var(--chart-line)', stroke: 'var(--card)', strokeWidth: 2 }}
              isAnimationActive
              animationDuration={500}
              label={(props: { x?: number; y?: number; index?: number; value?: number }) => {
                const { x, y, index, value } = props;
                if (index == null || !labeledIndexes.has(index) || x == null || y == null) {
                  return <g key={`label-${index}`} />;
                }
                return (
                  <text
                    key={`label-${index}`}
                    x={x}
                    y={y - 9}
                    textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}
                    className="fill-[var(--body)] text-[10.5px] font-bold tabular-nums"
                  >
                    {fmt(value ?? null, decimals)}
                  </text>
                );
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
