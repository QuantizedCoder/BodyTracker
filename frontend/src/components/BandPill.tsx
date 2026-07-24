import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Classification } from '@/types';

/** Classification-band label (e.g. "Athletic", "Overweight") in the band's tone. */
export function BandPill({ band, className }: { band: Classification | null; className?: string }) {
  const { lang } = useLanguage();
  if (!band) return null;
  return (
    <Badge tone={band.tone} className={className}>
      {band[lang]}
    </Badge>
  );
}
