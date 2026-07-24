import { type ReactNode } from 'react';
import { LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { SubjectPicker } from '@/components/SubjectPicker';
import { ThemeLangControls } from '@/components/layout/ThemeLangControls';
import { TABS, type TabKey } from './navigation';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Subject } from '@/types';

/**
 * Application chrome: header (person switcher, theme/lang/logout), animated
 * content area, and navigation — a bottom tab bar on phones, a fixed sidebar
 * from lg upward.
 */
export function AppShell({
  tab,
  onTabChange,
  subjects,
  selectedSubjectId,
  onSelectSubject,
  children,
}: {
  tab: TabKey;
  onTabChange: (tab: TabKey) => void;
  subjects: Subject[];
  selectedSubjectId: string | null;
  onSelectSubject: (id: string) => void;
  children: ReactNode;
}) {
  const { isAdmin, logout } = useAuth();
  const { t } = useLanguage();

  const visibleTabs = TABS.filter((def) => !def.adminOnly || isAdmin);

  // The header shows the tracked person's name, never the login username.
  const currentSubjectName =
    subjects.length === 1 ? subjects[0]?.name : subjects.find((s) => s.id === selectedSubjectId)?.name;

  const nav = (orientation: 'bottom' | 'side') => (
    <nav
      aria-label="Main"
      className={
        orientation === 'bottom'
          ? 'flex border-t border-border bg-card-translucent backdrop-blur-xl safe-bottom lg:hidden'
          : 'hidden lg:flex lg:w-56 lg:shrink-0 lg:flex-col lg:gap-1 lg:border-r lg:border-border lg:bg-card lg:px-3 lg:py-6'
      }
    >
      {orientation === 'side' && (
        <div className="mb-5 flex items-center gap-2.5 px-3">
          <img src="/icon.png" width={36} height={36} alt="" className="size-9 rounded-xl shadow-sm" />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-extrabold leading-tight text-foreground">
              {t.appTitle.split(' ').slice(0, 2).join(' ')}
            </div>
            <div className="text-[11px] font-medium text-faint-foreground">Tracker</div>
          </div>
        </div>
      )}
      {visibleTabs.map((def) => {
        const selected = def.key === tab;
        const Icon = def.icon;
        return (
          <button
            key={def.key}
            type="button"
            aria-current={selected ? 'page' : undefined}
            onClick={() => onTabChange(def.key)}
            className={cn(
              'cursor-pointer outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
              orientation === 'bottom'
                ? 'flex flex-1 flex-col items-center gap-1 px-1 pb-2.5 pt-2.5 text-[10px] font-semibold'
                : 'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-semibold',
              selected
                ? orientation === 'bottom'
                  ? 'text-primary'
                  : 'bg-primary-soft text-primary'
                : 'text-muted-foreground hover:text-body',
              orientation === 'side' && !selected && 'hover:bg-input',
            )}
          >
            <Icon className={orientation === 'bottom' ? 'size-5' : 'size-[18px]'} aria-hidden />
            <span>{t[def.labelKey]}</span>
          </button>
        );
      })}
      {orientation === 'side' && (
        <div className="mt-auto border-t border-border px-3 pt-4">
          <div className="mb-2 flex items-center gap-2 text-[11.5px] font-medium text-muted-foreground">
            <span className="truncate">{currentSubjectName}</span>
            {isAdmin && <Badge tone="accent">{t.adminBadge}</Badge>}
          </div>
          <Button variant="ghost" size="sm" onClick={() => void logout()} className="w-full justify-start gap-2 px-2">
            <LogOut aria-hidden />
            {t.logout}
          </Button>
        </div>
      )}
    </nav>
  );

  return (
    <div className="flex h-app flex-col lg:flex-row">
      {nav('side')}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="safe-top flex-none">
          <div className="flex items-center justify-between gap-2 px-4 pb-1 pt-3 lg:px-8 lg:pt-5">
            {subjects.length > 1 ? (
              <SubjectPicker
                subjects={subjects}
                selectedId={selectedSubjectId}
                onSelect={onSelectSubject}
              />
            ) : (
              <div className="text-[13px] font-semibold text-muted-foreground">
                {currentSubjectName}
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <ThemeLangControls />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void logout()}
                className="rounded-full px-3 lg:hidden"
              >
                {t.logout}
              </Button>
            </div>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto overscroll-none scrollbar-none">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="mx-auto w-full max-w-5xl px-4 pb-8 pt-1 lg:px-8"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {nav('bottom')}
      </div>
    </div>
  );
}
