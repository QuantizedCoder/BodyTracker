import { useMemo, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/error-state';
import { useAudit } from '@/hooks/useAudit';
import { useLanguage } from '@/contexts/LanguageContext';
import type { AuditEntry, Tone } from '@/types';

const PAGE_SIZE = 25;

/** Known action prefixes, used as the action filter options. */
const ACTION_PREFIXES = ['user', 'subject', 'session', 'goal'] as const;

const ACTION_TONES: Record<string, Tone> = {
  create: 'good',
  upsert: 'ok',
  import: 'ok',
  update: 'ok',
  patch: 'ok',
  password_reset: 'warn',
  delete: 'bad',
};

function actionTone(action: string): Tone {
  return ACTION_TONES[action.split('.')[1] ?? ''] ?? 'neutral';
}

/**
 * Read-only viewer over the append-only audit_log table: filter by action
 * family, actor, and date range; newest first with load-more paging.
 */
export function AuditLogSection() {
  const { t, lang } = useLanguage();
  const [action, setAction] = useState('');
  const [actor, setActor] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const query = useAudit({
    action: action || undefined,
    actor: actor || undefined,
    from: from || undefined,
    to: to || undefined,
    limit,
  });

  const timeFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(lang === 'es' ? 'es-ES' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    [lang],
  );

  const resetPaging = () => setLimit(PAGE_SIZE);
  const entries = query.data?.entries ?? [];
  const total = query.data?.total ?? 0;

  return (
    <section>
      <h2 className="mb-2 flex items-center gap-1.5 text-[12.5px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
        <ScrollText className="size-3.5" aria-hidden />
        {t.auditTitle}
      </h2>
      <Card className="px-4 py-3.5">
        <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div>
            <Label htmlFor="audit-action">{t.auditAction}</Label>
            <Select
              id="audit-action"
              className="mt-1.5 h-9"
              value={action}
              onChange={(e) => { setAction(e.target.value); resetPaging(); }}
            >
              <option value="">{t.auditAll}</option>
              {ACTION_PREFIXES.map((prefix) => (
                <option key={prefix} value={prefix}>{prefix}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="audit-actor">{t.auditActor}</Label>
            <Input
              id="audit-actor"
              className="mt-1.5 h-9"
              value={actor}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(e) => { setActor(e.target.value); resetPaging(); }}
            />
          </div>
          <div>
            <Label htmlFor="audit-from">{t.auditFrom}</Label>
            <Input
              id="audit-from"
              className="mt-1.5 h-9"
              type="date"
              value={from}
              onChange={(e) => { setFrom(e.target.value); resetPaging(); }}
            />
          </div>
          <div>
            <Label htmlFor="audit-to">{t.auditTo}</Label>
            <Input
              id="audit-to"
              className="mt-1.5 h-9"
              type="date"
              value={to}
              onChange={(e) => { setTo(e.target.value); resetPaging(); }}
            />
          </div>
        </div>

        {query.isLoading ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
          </div>
        ) : query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : entries.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">{t.auditEmpty}</p>
        ) : (
          <>
            <ul className="divide-y divide-border">
              {entries.map((entry) => (
                <AuditRow key={entry.id} entry={entry} timeFormat={timeFormat} />
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[11px] font-medium tabular-nums text-faint-foreground">
                {t.auditShowing} {entries.length} {t.auditOf} {total}
              </span>
              {entries.length < total && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="rounded-full"
                  loading={query.isFetching}
                  onClick={() => setLimit((l) => Math.min(l + PAGE_SIZE, 200))}
                >
                  {t.auditLoadMore}
                </Button>
              )}
            </div>
          </>
        )}
      </Card>
    </section>
  );
}

function AuditRow({ entry, timeFormat }: { entry: AuditEntry; timeFormat: Intl.DateTimeFormat }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5">
      <span className="flex min-w-0 items-center gap-2">
        <Badge tone={actionTone(entry.action)}>{entry.action}</Badge>
        <span className="truncate text-[12px] font-semibold text-body">{entry.actor}</span>
        {entry.targetId && (
          <span className="truncate text-[11px] font-medium text-muted-foreground">
            {entry.targetId}
          </span>
        )}
      </span>
      <time
        dateTime={entry.at}
        className="text-[11px] font-medium tabular-nums text-faint-foreground"
      >
        {timeFormat.format(new Date(entry.at))}
      </time>
    </li>
  );
}
