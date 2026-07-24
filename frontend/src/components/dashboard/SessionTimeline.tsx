import { formatDateDisplay, formatDateShort } from '@/lib/format';
import { useLanguage } from '@/contexts/LanguageContext';
import type { DerivedSession } from '@/types';

/**
 * Time slider over the measurement history. Dragging it scrubs the 3D
 * mannequin (and its chips) through past sessions.
 */
export function SessionTimeline({
  sessions,
  selectedIndex,
  onSelect,
}: {
  sessions: DerivedSession[];
  selectedIndex: number;
  onSelect: (date: string) => void;
}) {
  const { t } = useLanguage();
  const first = sessions[0]!;
  const last = sessions[sessions.length - 1]!;
  const selected = sessions[selectedIndex] ?? last;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-3">
        <span className="text-[10.5px] font-semibold tabular-nums text-muted-foreground">
          {formatDateShort(first.date)}
        </span>
        <input
          type="range"
          min={0}
          max={sessions.length - 1}
          step={1}
          value={selectedIndex}
          disabled={sessions.length < 2}
          aria-label={t.history}
          aria-valuetext={formatDateDisplay(selected.date)}
          onChange={(e) => onSelect(sessions[Number(e.target.value)]!.date)}
          className="h-1.5 flex-1 cursor-pointer accent-primary disabled:cursor-default"
        />
        <span className="text-[10.5px] font-semibold tabular-nums text-muted-foreground">
          {formatDateShort(last.date)}
        </span>
      </div>
      <span className="text-center text-xs font-bold tabular-nums text-body">
        {formatDateDisplay(selected.date)}
      </span>
    </div>
  );
}
