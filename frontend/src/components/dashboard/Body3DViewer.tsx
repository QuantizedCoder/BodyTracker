import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { CategoryTabBar } from '@/components/CategoryTabBar';
import { SessionTimeline } from '@/components/dashboard/SessionTimeline';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { CATEGORIES, decimalsFor, metricLabel, metricUnit } from '@/lib/domain/labels';
import { getMetricValue } from '@/lib/domain/metrics';
import { fmt } from '@/lib/format';
import type { DerivedSession, Sex } from '@/types';

declare global {
  interface Window {
    Body3D?: {
      update: (payload: unknown) => void;
      setView: (view: 'front' | 'side' | 'back') => void;
      setAutoRotate?: (on: boolean) => void;
    };
  }
}

/**
 * Only the categories whose metrics are physical body sites appear on the 3D
 * panel — every metric in them has a same-named anchor on the mannequin
 * (deriveShape()'s `anchors` object in public/body3d.js), so each chip points
 * at the spot the measurement is taken. Whole-body categories (basics,
 * composition, somatotype) live elsewhere on the dashboard.
 */
const VIEWER_CATEGORY_KEYS = ['circunferencias', 'pliegues', 'diametros'];
const VIEWER_CATEGORIES = CATEGORIES.filter((c) => VIEWER_CATEGORY_KEYS.includes(c.key));

// The viewer needs literal colors (THREE.Color can't resolve CSS variables),
// so these mirror the light/dark tokens in globals.css.
const VIEWER_THEME = {
  light: {
    isDark: false,
    textStrong: '#1a2027',
    subtext: '#68727d',
    line: '#98a1ab',
    chipBg: 'rgba(255, 255, 255, 0.62)',
    border: '#e5e8ec',
  },
  dark: {
    isDark: true,
    textStrong: '#f4f6f8',
    subtext: '#9aa4af',
    line: '#646d78',
    chipBg: 'rgba(29, 32, 37, 0.62)',
    border: '#3a3f46',
  },
} as const;

/**
 * Measurement-driven 3D mannequin (public/body3d.js) plus its panel: category
 * tabs choose which measurement sites show as floating chips, and the session
 * slider scrubs the body through history (the viewer's own GPU morph
 * crossfades between shapes whenever the measurements payload changes).
 */
export function Body3DViewer({ sex, sessions }: { sex: Sex; sessions: DerivedSession[] }) {
  const { lang, t } = useLanguage();
  const { isDark } = useTheme();
  const [categoryKey, setCategoryKey] = useState('circunferencias');
  const [autoRotate, setAutoRotate] = useState(true);
  // Null until the user scrubs the slider: the viewer follows the latest
  // session (so a freshly logged one shows up immediately). A pinned date
  // that disappears (subject switch, deletion) falls back to latest too.
  const [pinnedDate, setPinnedDate] = useState<string | null>(null);

  const foundIndex = pinnedDate ? sessions.findIndex((s) => s.date === pinnedDate) : -1;
  const selectedIndex = foundIndex === -1 ? sessions.length - 1 : foundIndex;
  const selectedSession = sessions[selectedIndex]!;

  const activeCategory = VIEWER_CATEGORIES.find((c) => c.key === categoryKey) ?? VIEWER_CATEGORIES[0]!;

  useEffect(() => {
    // Chips show the current reading only — no vs.-previous delta, so users
    // unfamiliar with the metrics aren't reading two numbers per chip.
    const labels = activeCategory.metrics.flatMap((metricKey) => {
      const value = getMetricValue(selectedSession, activeCategory, metricKey);
      if (value == null) return [];
      return [
        {
          key: metricKey,
          text: metricLabel(metricKey, lang),
          valueText: `${fmt(value, decimalsFor(metricKey))} ${metricUnit(metricKey)}`.trim(),
        },
      ];
    });

    window.Body3D?.update({
      sex,
      measurements: {
        estaturaCm: selectedSession.estaturaCm,
        pesoKg: selectedSession.pesoKg,
        grasaPct: selectedSession.grasaPct,
        musculoPct: selectedSession.musculoPct,
        circ: selectedSession.circ,
        diametros: { bioestiloideo: selectedSession.diametros.bioestiloideo },
      },
      labels,
      ui: VIEWER_THEME[isDark ? 'dark' : 'light'],
    });
  });

  useEffect(() => {
    window.Body3D?.setAutoRotate?.(autoRotate);
  }, [autoRotate]);

  return (
    <Card className="flex h-full flex-col gap-3 overflow-hidden py-3">
      <div className="flex items-center gap-3 px-4">
        <CategoryTabBar
          categories={VIEWER_CATEGORIES}
          activeKey={activeCategory.key}
          onSelect={setCategoryKey}
          ariaLabel={t.dashboard}
          className="min-w-0 flex-1"
        />
        <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <input
            type="checkbox"
            checked={autoRotate}
            onChange={(e) => setAutoRotate(e.target.checked)}
            className="size-3.5 cursor-pointer accent-primary"
          />
          {t.autoRotate}
        </label>
      </div>

      {/* Full-bleed (no card padding): a narrower box here would shrink the
          camera's aspect ratio and crop the body further. */}
      <div id="body3dMount" className="relative min-h-[420px] w-full flex-1 lg:min-h-[520px]" />

      <div className="px-4">
        <SessionTimeline sessions={sessions} selectedIndex={selectedIndex} onSelect={setPinnedDate} />
      </div>
    </Card>
  );
}
