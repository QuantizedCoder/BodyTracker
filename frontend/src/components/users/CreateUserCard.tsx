import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Segmented } from '@/components/ui/segmented';
import { SubjectFields } from './SubjectList';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import { ApiError } from '@/api/client';
import { adminApi } from '@/api/endpoints';
import { useQueryClient } from '@tanstack/react-query';
import { useUserMutations } from '@/hooks/useUsers';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Sex, Subject } from '@/types';

/**
 * Create-user form: always a 'user' login (the sole admin account is
 * bootstrapped from env vars, not created here), linked to either an
 * existing record or a brand-new one (legacy "new record" flow).
 */
export function CreateUserCard({ subjects }: { subjects: Subject[] }) {
  const { t } = useLanguage();
  const { create } = useUserMutations();
  const queryClient = useQueryClient();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [subjectMode, setSubjectMode] = useState<'existing' | 'new'>('existing');
  const [subjectId, setSubjectId] = useState('');
  const [newName, setNewName] = useState('');
  const [newSex, setNewSex] = useState<Sex>('F');
  const [newBirthDate, setNewBirthDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const clearError = () => setError(null);

  const onSubmit = async () => {
    if (!username.trim() || !password) return setError(t.fillAllFields);
    if (password.length < 12) return setError(t.passwordTooShort);
    if (subjectMode === 'existing' && !subjectId) return setError(t.pickSubject);
    if (subjectMode === 'new' && (!newName.trim() || !newBirthDate)) {
      return setError(t.fillSubjectFields);
    }

    setCreating(true);
    try {
      let linkedSubjectId = subjectId;
      if (subjectMode === 'new') {
        const subject = await adminApi.createSubject({
          name: newName.trim(),
          sex: newSex,
          birthDate: newBirthDate,
        });
        linkedSubjectId = subject.id;
        void queryClient.invalidateQueries({ queryKey: ['subjects'] });
      }
      await create.mutateAsync({
        username: username.trim(),
        password,
        role: 'user',
        subjectId: linkedSubjectId,
      });
      toast.success(t.userCreated, { description: username.trim() });
      setUsername(''); setPassword(''); setSubjectMode('existing');
      setSubjectId(''); setNewName(''); setNewSex('F'); setNewBirthDate(''); setError(null);
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 409 ? t.usernameTaken : e instanceof Error ? e.message : t.saveFailed,
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="uppercase tracking-[0.06em] text-muted-foreground">
          {t.createUser}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3.5">
        <div>
          <Label htmlFor="new-user-username">{t.username}</Label>
          <Input
            id="new-user-username"
            className="mt-1.5"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={username}
            onChange={(e) => { setUsername(e.target.value); clearError(); }}
          />
        </div>
        <div>
          <Label htmlFor="new-user-password">{t.password}</Label>
          <Input
            id="new-user-password"
            type="password"
            className="mt-1.5"
            placeholder={t.passwordHint}
            autoComplete="new-password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); clearError(); }}
          />
          <PasswordStrengthMeter password={password} />
        </div>

        <div>
          <Label>{t.linkedSubject}</Label>
          <Segmented
            className="mt-1.5"
            ariaLabel={t.linkedSubject}
            value={subjectMode}
            onChange={(next) => { setSubjectMode(next); clearError(); }}
            options={[
              { value: 'existing', label: t.existingPerson },
              { value: 'new', label: t.newPerson },
            ]}
          />
        </div>

        {subjectMode === 'existing' ? (
          <Select
            aria-label={t.linkedSubject}
            value={subjectId}
            onChange={(e) => { setSubjectId(e.target.value); clearError(); }}
          >
            <option value="">{t.pickSubjectPlaceholder}</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </Select>
        ) : (
          <SubjectFields
            idPrefix="new-user-subject"
            name={newName}
            sex={newSex}
            birthDate={newBirthDate}
            onName={(v) => { setNewName(v); clearError(); }}
            onSex={setNewSex}
            onBirthDate={(v) => { setNewBirthDate(v); clearError(); }}
          />
        )}

        {error && <p role="alert" className="text-xs font-semibold text-tone-bad-text">{error}</p>}

        <Button size="lg" className="mt-1 w-full" loading={creating} onClick={() => void onSubmit()}>
          {creating ? t.creatingUser : t.createUserBtn}
        </Button>
      </CardContent>
    </Card>
  );
}
