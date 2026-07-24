import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from './button';
import { useLanguage } from '@/contexts/LanguageContext';

export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  const { t } = useLanguage();
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-2xl border border-tone-bad/25 bg-tone-bad-bg/40 px-6 py-10 text-center transition-[opacity,transform] duration-200 ease-out starting:opacity-0 starting:translate-y-1 motion-reduce:starting:translate-y-0"
    >
      <AlertTriangle className="size-6 text-tone-bad" aria-hidden />
      <p className="text-sm font-semibold text-tone-bad-text">{t.loadError}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RotateCw aria-hidden />
          {t.retry}
        </Button>
      )}
    </div>
  );
}
