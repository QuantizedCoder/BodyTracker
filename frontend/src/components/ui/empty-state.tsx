import { type ReactNode } from 'react';
import { type LucideIcon } from 'lucide-react';

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-input-border px-6 py-14 text-center transition-[opacity,transform] duration-200 ease-out starting:opacity-0 starting:translate-y-1 motion-reduce:starting:translate-y-0">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft">
        <Icon className="size-6 text-primary" aria-hidden />
      </div>
      <div>
        <div className="text-sm font-bold text-foreground">{title}</div>
        <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">{body}</p>
      </div>
      {action}
    </div>
  );
}
