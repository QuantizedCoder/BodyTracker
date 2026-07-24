import { cn } from '@/lib/utils';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Small pill-style segmented control (role/sex/mode pickers). Radio-group
 * semantics for keyboard and screen-reader users.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn('flex gap-1.5', className)}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex-1 rounded-xl px-3 py-2 text-[12.5px] font-semibold transition-colors outline-none cursor-pointer',
              'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card',
              selected
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'bg-input text-muted-foreground hover:bg-track hover:text-body',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
