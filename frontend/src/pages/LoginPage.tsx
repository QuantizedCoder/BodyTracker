import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ThemeLangControls } from '@/components/layout/ThemeLangControls';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import { ApiError } from '@/api/client';

interface LoginFormValues {
  username: string;
  password: string;
}

export function LoginPage() {
  const { login, isLoggingIn } = useAuth();
  const { t } = useLanguage();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<LoginFormValues>({
    defaultValues: { username: '', password: '' },
  });

  const onSubmit = form.handleSubmit(async ({ username, password }) => {
    // Dismiss the iOS keyboard before the app shell mounts — in standalone
    // (home-screen) mode the layout viewport stays panned up while the
    // keyboard is open, which would mount the shell shifted upward.
    (document.activeElement as HTMLElement | null)?.blur?.();
    setServerError(null);
    if (!username || !password) {
      setServerError(t.fillAllFields);
      return;
    }
    try {
      await login(username, password);
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) setServerError(t.tooManyAttempts);
      else setServerError(t.invalidLogin);
    }
  });

  return (
    <div className="flex h-app flex-col safe-top safe-bottom">
      <div className="flex justify-end px-5 pt-4">
        <ThemeLangControls />
      </div>
      <div className="flex flex-1 items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="w-full max-w-sm rounded-3xl border border-border bg-card p-7 shadow-card"
        >
          <div className="mb-6 flex flex-col items-center">
            <img src="/icon.png" width={56} height={56} alt="" className="mb-3 size-14 rounded-2xl shadow-sm" />
            <h1 className="text-center font-display text-[19px] font-extrabold text-foreground">
              {t.appTitle}
            </h1>
            <p className="mt-1 text-center text-[12.5px] font-medium text-muted-foreground">
              {t.loginSubtitle}
            </p>
          </div>

          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <div>
              <Label htmlFor="login-username">{t.username}</Label>
              <Input
                id="login-username"
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="username"
                className="mt-1.5"
                {...form.register('username')}
              />
            </div>
            <div>
              <Label htmlFor="login-password">{t.password}</Label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                className="mt-1.5"
                {...form.register('password')}
              />
            </div>

            {serverError && (
              <p role="alert" className="text-xs font-semibold text-tone-bad-text">
                {serverError}
              </p>
            )}

            <Button type="submit" size="lg" loading={isLoggingIn} className="mt-1 w-full">
              {isLoggingIn ? t.loggingIn : t.logIn}
            </Button>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
