import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Category } from '@/lib/domain/labels';

/** Horizontally scrollable category pill tabs (History page + 3D viewer panel). */
export function CategoryTabBar({
  categories,
  activeKey,
  onSelect,
  ariaLabel,
  className,
}: {
  categories: Category[];
  activeKey: string;
  onSelect: (key: string) => void;
  ariaLabel: string;
  className?: string;
}) {
  const { lang } = useLanguage();
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn('flex gap-2 overflow-x-auto pb-1 scrollbar-none', className)}
    >
      {categories.map((category) => {
        const selected = category.key === activeKey;
        return (
          <button
            key={category.key}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onSelect(category.key)}
            className={cn(
              'cursor-pointer whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition-colors outline-none',
              'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              selected
                ? 'bg-foreground text-background shadow-sm'
                : 'bg-input text-muted-foreground hover:bg-track hover:text-body',
            )}
          >
            {category[lang]}
          </button>
        );
      })}
    </div>
  );
}
