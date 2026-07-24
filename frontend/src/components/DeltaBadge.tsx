import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fmt } from '@/lib/format';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Delta } from '@/types';

const TONE_TEXT: Record<string, string> = {
  good: 'text-tone-good-text',
  bad: 'text-tone-bad-text',
  neutral: 'text-tone-neutral-text',
  ok: 'text-tone-ok-text',
  warn: 'text-tone-warn-text',
};

/** Signed change vs. the previous session, colored by whether it's an improvement. */
export function DeltaBadge({
  delta,
  decimals,
  className,
}: {
  delta: Delta | null;
  decimals: number;
  className?: string;
}) {
  const { t } = useLanguage();
  if (!delta) return null;
  const Icon = delta.arrow === 'up' ? ArrowUpRight : delta.arrow === 'down' ? ArrowDownRight : Minus;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 text-[11px] font-bold tabular-nums',
        TONE_TEXT[delta.tone],
        className,
      )}
      title={t.vsPrevious}
      aria-label={`${delta.diff >= 0 ? '+' : '−'}${fmt(Math.abs(delta.diff), decimals)} ${t.vsPrevious}`}
    >
      <Icon className="size-3" aria-hidden />
      {delta.arrow === 'flat' ? '–' : fmt(Math.abs(delta.diff), decimals)}
    </span>
  );
}
