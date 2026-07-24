import { useMemo, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Subject } from '@/types';

/**
 * Searchable person switcher — a dropdown (not pills) so it stays usable as
 * the list of people grows, with a text filter to jump straight to one.
 */
export function SubjectPicker({
  subjects,
  selectedId,
  onSelect,
}: {
  subjects: Subject[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = subjects.find((s) => s.id === selectedId);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? subjects.filter((s) => s.name.toLowerCase().includes(q)) : subjects;
  }, [subjects, query]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery('');
      }}
    >
      <PopoverTrigger
        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-input px-3 text-[13px] font-semibold text-body transition-colors hover:bg-track outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={t.searchPerson}
      >
        <span className="max-w-36 truncate">{selected ? selected.name.split(' ')[0] : '—'}</span>
        <ChevronDown className="size-3.5 text-faint-foreground" aria-hidden />
      </PopoverTrigger>
      <PopoverContent className="w-64">
        <div className="relative mb-1.5">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint-foreground"
            aria-hidden
          />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPerson}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="h-9 w-full rounded-lg border border-input-border bg-input pl-8 pr-3 text-[12.5px] font-semibold text-foreground placeholder:font-medium placeholder:text-faint-foreground outline-none focus-visible:border-ring"
          />
        </div>
        <div className="flex max-h-60 flex-col gap-0.5 overflow-y-auto scrollbar-none" role="listbox">
          {filtered.map((subject) => {
            const isSelected = subject.id === selectedId;
            return (
              <button
                key={subject.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onSelect(subject.id);
                  setOpen(false);
                  setQuery('');
                }}
                className={cn(
                  'flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-[12.5px] font-semibold transition-colors outline-none',
                  'focus-visible:ring-2 focus-visible:ring-ring',
                  isSelected
                    ? 'bg-primary-soft text-primary'
                    : 'text-body hover:bg-input',
                )}
              >
                <span className="truncate">{subject.name}</span>
                {isSelected && <Check className="size-3.5 shrink-0" aria-hidden />}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="px-2.5 py-4 text-center text-xs font-medium text-muted-foreground">
              {t.noMatch}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
