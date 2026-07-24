import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/contexts/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';

/** Theme + language toggles, shared by the login screen and the app header. */
export function ThemeLangControls() {
  const { isDark, toggleTheme } = useTheme();
  const { lang, toggleLang, t } = useLanguage();
  return (
    <div className="flex items-center gap-1.5">
      <Button
        variant="secondary"
        size="icon-sm"
        onClick={toggleTheme}
        aria-label={t.toggleTheme}
        className="rounded-full"
      >
        {isDark ? <Moon aria-hidden /> : <Sun aria-hidden />}
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onClick={toggleLang}
        aria-label={t.language}
        className="rounded-full px-3"
      >
        {lang.toUpperCase()}
      </Button>
    </div>
  );
}
