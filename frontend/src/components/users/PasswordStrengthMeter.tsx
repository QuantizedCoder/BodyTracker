import { cn } from '@/lib/utils';
import { passwordStrength, type PasswordStrength } from '@/lib/password-strength';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Translations } from '@/i18n/translations';

const LEVELS: Record<PasswordStrength, { filled: number; barClass: string; labelKey: keyof Translations }> = {
  'too-short': { filled: 1, barClass: 'bg-tone-bad', labelKey: 'pwTooShort' },
  common: { filled: 1, barClass: 'bg-tone-bad', labelKey: 'pwCommon' },
  weak: { filled: 2, barClass: 'bg-tone-warn', labelKey: 'pwWeak' },
  good: { filled: 3, barClass: 'bg-tone-ok', labelKey: 'pwGood' },
  strong: { filled: 4, barClass: 'bg-tone-good', labelKey: 'pwStrong' },
};

/**
 * Four-segment strength meter shown under password inputs. Only rendered
 * once the user starts typing; the hard policy floor (≥ 12 chars, deny
 * list) is still enforced server-side.
 */
export function PasswordStrengthMeter({ password }: { password: string }) {
  const { t } = useLanguage();
  if (!password) return null;

  const level = LEVELS[passwordStrength(password)];
  return (
    <div className="mt-2" role="status" aria-label={t.pwStrengthLabel}>
      <div className="flex gap-1" aria-hidden>
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={cn(
              'h-1 flex-1 rounded-full transition-colors',
              segment <= level.filled ? level.barClass : 'bg-track',
            )}
          />
        ))}
      </div>
      <p className="mt-1 text-[11px] font-semibold text-muted-foreground">{t[level.labelKey]}</p>
    </div>
  );
}
