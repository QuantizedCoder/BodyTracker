import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { fmt, formatDateDisplay, clamp } from '@/lib/format';
import { somatoPoint } from '@/lib/domain/somatotype';
import { useLanguage } from '@/contexts/LanguageContext';
import type { DerivedSession } from '@/types';

// Somatochart plane bounds (legacy geometry, preserved exactly).
const X_MIN = -9, X_MAX = 9, Y_MIN = -12, Y_MAX = 12;
// top is offset down from the SVG edge (vs. the legacy 10) to leave room for
// the MESO label above the apex without overlapping it.
const PLOT = { left: 26, right: 234, top: 24, bottom: 166, midY: 100, midX: 130 };

/**
 * Somatochart: the endo/meso/ecto triplet projected onto the standard 2D
 * somatotype plane. A domain-specific plot, intentionally custom SVG.
 */
export function SomatotypeCard({ session }: { session: DerivedSession }) {
  const { t } = useLanguage();
  const point = somatoPoint(session);
  if (!point || !session.somatotype) return null;

  const px = clamp(
    PLOT.midX + clamp(point.x, X_MIN, X_MAX) * ((PLOT.right - PLOT.left) / (X_MAX - X_MIN)),
    PLOT.left,
    PLOT.right,
  );
  const py = clamp(
    PLOT.midY - clamp(point.y, Y_MIN, Y_MAX) * ((PLOT.bottom - PLOT.top) / (Y_MAX - Y_MIN)),
    PLOT.top,
    PLOT.bottom,
  );

  const { endomorfia, mesomorfia, ectomorfia } = session.somatotype;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>{t.somatoTitle}</CardTitle>
        <span className="text-[11px] font-semibold text-muted-foreground">
          {formatDateDisplay(session.date)}
        </span>
      </CardHeader>
      <CardContent>
        <div className="relative">
          <svg
            width="100%"
            height="182"
            viewBox="0 0 260 182"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label={`${t.somatoTitle}: ${t.endoLabel} ${fmt(endomorfia, 1)}, ${t.mesoLabel} ${fmt(mesomorfia, 1)}, ${t.ectoLabel} ${fmt(ectomorfia, 1)}`}
          >
            <defs>
              <linearGradient id="soma-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent-gradient-from)" stopOpacity=".18" />
                <stop offset="100%" stopColor="var(--accent-gradient-to)" stopOpacity=".03" />
              </linearGradient>
            </defs>
            <path
              d="M130 24 C158 24 218 126 234 166 L26 166 C42 126 102 24 130 24 Z"
              fill="url(#soma-fill)"
              stroke="var(--border)"
              strokeWidth="1.5"
            />
            <line x1="130" y1="24" x2="130" y2="166" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 4" />
            <line x1="26" y1="100" x2="234" y2="100" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 4" />
            <motion.circle
              cx={px}
              cy={py}
              r="7"
              fill="var(--primary)"
              stroke="var(--card)"
              strokeWidth="2.5"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.15 }}
            />
          </svg>
          <div className="pointer-events-none absolute inset-x-0 -top-0.5 text-center text-[9.5px] font-semibold uppercase tracking-[0.06em] text-faint-foreground">
            {t.mesoLabel}
          </div>
          <div className="pointer-events-none absolute bottom-0 left-1.5 text-[9.5px] font-semibold uppercase tracking-[0.06em] text-faint-foreground">
            {t.endoLabel}
          </div>
          <div className="pointer-events-none absolute bottom-0 right-1.5 text-[9.5px] font-semibold uppercase tracking-[0.06em] text-faint-foreground">
            {t.ectoLabel}
          </div>
        </div>
        <div className="mt-2 flex justify-center gap-4 text-[11px] font-semibold text-muted-foreground">
          <span>
            {t.endoLabel} <b className="text-foreground">{fmt(endomorfia, 1)}</b>
          </span>
          <span>
            {t.mesoLabel} <b className="text-foreground">{fmt(mesomorfia, 1)}</b>
          </span>
          <span>
            {t.ectoLabel} <b className="text-foreground">{fmt(ectomorfia, 1)}</b>
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
