import { type HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import type { Tone } from '@/types';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold leading-4 whitespace-nowrap',
  {
    variants: {
      tone: {
        good: 'bg-tone-good-bg text-tone-good-text',
        ok: 'bg-tone-ok-bg text-tone-ok-text',
        warn: 'bg-tone-warn-bg text-tone-warn-text',
        bad: 'bg-tone-bad-bg text-tone-bad-text',
        neutral: 'bg-tone-neutral-bg text-tone-neutral-text',
        accent: 'bg-primary-soft text-primary',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

/** Maps a domain Tone to the badge variant (they share names on purpose). */
export function toneToBadge(tone: Tone): NonNullable<BadgeProps['tone']> {
  return tone;
}
