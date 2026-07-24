import { useState } from 'react';
import { toast } from 'sonner';
import { KeyRound, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { ApiError } from '@/api/client';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import { useUserMutations } from '@/hooks/useUsers';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import type { AdminUser, Subject } from '@/types';

type DialogState =
  | { kind: 'edit'; user: AdminUser }
  | { kind: 'reset'; user: AdminUser }
  | { kind: 'delete'; user: AdminUser }
  | null;

export function UserList({ users, subjects }: { users: AdminUser[]; subjects: Subject[] }) {
  const { t } = useLanguage();
  const [dialog, setDialog] = useState<DialogState>(null);

  return (
    <Card className="divide-y divide-border px-4">
      {users.map((user) => (
        <div key={user.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
          <span className="flex items-center gap-2 text-[13px] font-semibold text-body">
            {user.username}
            <Badge tone={user.role === 'admin' ? 'ok' : 'neutral'}>
              {user.role === 'admin' ? t.roleAdmin : t.roleUser}
            </Badge>
          </span>
          <span className="flex items-center gap-2">
            <span className="text-[11.5px] font-medium text-muted-foreground">
              {user.subjectName ?? '—'}
            </span>
            <Button variant="secondary" size="icon-sm" aria-label={`${t.edit} ${user.username}`} onClick={() => setDialog({ kind: 'edit', user })}>
              <Pencil aria-hidden />
            </Button>
            <Button variant="secondary" size="icon-sm" aria-label={`${t.resetPassword} ${user.username}`} onClick={() => setDialog({ kind: 'reset', user })}>
              <KeyRound aria-hidden />
            </Button>
            <Button variant="destructive-outline" size="icon-sm" aria-label={`${t.delete} ${user.username}`} onClick={() => setDialog({ kind: 'delete', user })}>
              <Trash2 aria-hidden />
            </Button>
          </span>
        </div>
      ))}

      {dialog?.kind === 'edit' && (
        <EditUserDialog user={dialog.user} subjects={subjects} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'reset' && (
        <ResetPasswordDialog user={dialog.user} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'delete' && (
        <DeleteUserDialog user={dialog.user} onClose={() => setDialog(null)} />
      )}
    </Card>
  );
}

function EditUserDialog({
  user, subjects, onClose,
}: { user: AdminUser; subjects: Subject[]; onClose: () => void }) {
  const { t } = useLanguage();
  const { update } = useUserMutations();
  const [username, setUsername] = useState(user.username);
  const [subjectId, setSubjectId] = useState(user.subjectId ?? '');
  const [error, setError] = useState<string | null>(null);

  // Role isn't editable here: the sole admin account is bootstrapped from
  // env vars, so this form can't promote a user to admin or demote one.
  const onSave = async () => {
    if (!username.trim()) return setError(t.fillAllFields);
    if (user.role === 'user' && !subjectId) return setError(t.pickSubject);
    try {
      await update.mutateAsync({
        id: user.id,
        input: { username: username.trim(), role: user.role, subjectId: user.role === 'user' ? subjectId : undefined },
      });
      toast.success(t.userUpdated);
      onClose();
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 409 ? t.usernameTaken : e instanceof Error ? e.message : t.saveFailed,
      );
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t.edit}: {user.username}
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3.5">
          <div>
            <Label htmlFor="edit-username">{t.username}</Label>
            <Input
              id="edit-username"
              className="mt-1.5"
              value={username}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(e) => { setUsername(e.target.value); setError(null); }}
            />
          </div>
          {user.role === 'user' && (
            <div>
              <Label htmlFor="edit-subject">{t.linkedSubject}</Label>
              <Select
                id="edit-subject"
                className="mt-1.5"
                value={subjectId}
                onChange={(e) => { setSubjectId(e.target.value); setError(null); }}
              >
                <option value="">{t.pickSubjectPlaceholder}</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Select>
            </div>
          )}
          {error && <p role="alert" className="text-xs font-semibold text-tone-bad-text">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>{t.cancel}</Button>
          <Button loading={update.isPending} onClick={() => void onSave()}>
            {update.isPending ? t.savingLabel : t.saveChanges}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ResetPasswordDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const { t } = useLanguage();
  const { resetPassword } = useUserMutations();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onSave = async () => {
    if (!password) return setError(t.fillAllFields);
    if (password.length < 12) return setError(t.passwordTooShort);
    try {
      await resetPassword.mutateAsync({ id: user.id, password });
      toast.success(t.passwordSaved);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t.saveFailed);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t.resetPassword}: {user.username}
          </DialogTitle>
        </DialogHeader>
        <div>
          <Label htmlFor="reset-password">{t.newPassword}</Label>
          <Input
            id="reset-password"
            type="password"
            className="mt-1.5"
            placeholder={t.passwordHint}
            value={password}
            autoComplete="new-password"
            onChange={(e) => { setPassword(e.target.value); setError(null); }}
          />
          <PasswordStrengthMeter password={password} />
          {error && <p role="alert" className="mt-2 text-xs font-semibold text-tone-bad-text">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>{t.cancel}</Button>
          <Button loading={resetPassword.isPending} onClick={() => void onSave()}>
            {resetPassword.isPending ? t.savingPassword : t.savePassword}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteUserDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const { t } = useLanguage();
  const { user: me } = useAuth();
  const { remove } = useUserMutations();
  const [error, setError] = useState<string | null>(null);
  const isSelf = me?.username === user.username;

  const onDelete = async () => {
    try {
      await remove.mutateAsync(user.id);
      toast.success(t.userDeleted);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t.deleteFailed);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.confirmDeleteUserTitle}</DialogTitle>
          <DialogDescription>{t.confirmDeleteUserBody}</DialogDescription>
        </DialogHeader>
        {error && <p role="alert" className="text-xs font-semibold text-tone-bad-text">{error}</p>}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>{t.cancel}</Button>
          <Button
            variant="destructive"
            disabled={isSelf}
            loading={remove.isPending}
            onClick={() => void onDelete()}
          >
            {remove.isPending ? t.deletingEntry : t.confirmDelete}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
