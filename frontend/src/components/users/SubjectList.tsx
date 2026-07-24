import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Check, ChevronDown, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Segmented } from '@/components/ui/segmented';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { useSubjectMutations } from '@/hooks/useSubjects';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatDateDisplay } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { AdminUser, Sex, Subject } from '@/types';

type DialogState = { kind: 'edit'; subject: Subject } | { kind: 'delete'; subject: Subject } | null;

/**
 * "Records" section. The people are behind a searchable dropdown (same
 * pattern as the header's SubjectPicker) instead of a flat list, so the
 * section stays compact no matter how many records exist: pick one to see
 * its details and edit/delete it.
 */
export function SubjectList({ subjects, users }: { subjects: Subject[]; users: AdminUser[] }) {
  const { t } = useLanguage();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = subjects.find((s) => s.id === selectedId) ?? null;
  const linkedUsernames = selected
    ? users.filter((u) => u.subjectId === selected.id).map((u) => u.username).join(', ')
    : '';

  return (
    <Card className="divide-y divide-border px-4">
      <div className="py-3">
        <SubjectDropdown
          subjects={subjects}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </div>

      {selected && (
        <div className="flex flex-wrap items-center justify-between gap-2 py-3">
          <span className="text-[13px] font-semibold text-body">
            {selected.name}{' '}
            <span className="text-[11px] font-medium text-faint-foreground">
              · {selected.sex} · {formatDateDisplay(selected.birthDate)}
            </span>
          </span>
          <span className="flex items-center gap-2">
            <span className="text-[11.5px] font-medium text-muted-foreground">
              {linkedUsernames || t.noLogin}
            </span>
            <Button variant="secondary" size="icon-sm" aria-label={`${t.edit} ${selected.name}`} onClick={() => setDialog({ kind: 'edit', subject: selected })}>
              <Pencil aria-hidden />
            </Button>
            <Button variant="destructive-outline" size="icon-sm" aria-label={`${t.delete} ${selected.name}`} onClick={() => setDialog({ kind: 'delete', subject: selected })}>
              <Trash2 aria-hidden />
            </Button>
          </span>
        </div>
      )}

      <AddSubjectForm />

      {dialog?.kind === 'edit' && (
        <EditSubjectDialog subject={dialog.subject} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'delete' && (
        <DeleteSubjectDialog subject={dialog.subject} onClose={() => setDialog(null)} />
      )}
    </Card>
  );
}

/** Full-width searchable record picker (dropdown + filter, like the header's SubjectPicker). */
function SubjectDropdown({
  subjects,
  selectedId,
  onSelect,
}: {
  subjects: Subject[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = subjects.find((s) => s.id === selectedId) ?? null;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? subjects.filter((s) => s.name.toLowerCase().includes(q)) : subjects;
  }, [subjects, query]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery('');
      }}
    >
      <PopoverTrigger
        className="flex h-10 w-full cursor-pointer items-center justify-between gap-1.5 rounded-xl bg-input px-3 text-[13px] font-semibold transition-colors hover:bg-track outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={t.searchPerson}
      >
        <span className={cn('truncate', selected ? 'text-body' : 'font-medium text-muted-foreground')}>
          {selected ? selected.name : t.pickSubjectPlaceholder}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <span className="text-[11px] font-medium text-faint-foreground">{subjects.length}</span>
          <ChevronDown className="size-3.5 text-faint-foreground" aria-hidden />
        </span>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)]">
        <div className="relative mb-1.5">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint-foreground"
            aria-hidden
          />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPerson}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="h-9 w-full rounded-lg border border-input-border bg-input pl-8 pr-3 text-[12.5px] font-semibold text-foreground placeholder:font-medium placeholder:text-faint-foreground outline-none focus-visible:border-ring"
          />
        </div>
        <div className="flex max-h-60 flex-col gap-0.5 overflow-y-auto scrollbar-none" role="listbox">
          {filtered.map((subject) => {
            const isSelected = subject.id === selectedId;
            return (
              <button
                key={subject.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onSelect(subject.id);
                  setOpen(false);
                  setQuery('');
                }}
                className={cn(
                  'flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-[12.5px] font-semibold transition-colors outline-none',
                  'focus-visible:ring-2 focus-visible:ring-ring',
                  isSelected ? 'bg-primary-soft text-primary' : 'text-body hover:bg-input',
                )}
              >
                <span className="truncate">
                  {subject.name}{' '}
                  <span className="text-[10.5px] font-medium text-faint-foreground">
                    · {subject.sex} · {formatDateDisplay(subject.birthDate)}
                  </span>
                </span>
                {isSelected && <Check className="size-3.5 shrink-0" aria-hidden />}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="px-2.5 py-4 text-center text-xs font-medium text-muted-foreground">
              {t.noMatch}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function SubjectFields({
  name, sex, birthDate, onName, onSex, onBirthDate, idPrefix,
}: {
  name: string;
  sex: Sex;
  birthDate: string;
  onName: (v: string) => void;
  onSex: (v: Sex) => void;
  onBirthDate: (v: string) => void;
  idPrefix: string;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-3.5">
      <div>
        <Label htmlFor={`${idPrefix}-name`}>{t.personName}</Label>
        <Input id={`${idPrefix}-name`} className="mt-1.5" value={name} onChange={(e) => onName(e.target.value)} />
      </div>
      <div>
        <Label>{t.sexLabel}</Label>
        <Segmented
          className="mt-1.5"
          ariaLabel={t.sexLabel}
          value={sex}
          onChange={onSex}
          options={[
            { value: 'F', label: 'F' },
            { value: 'M', label: 'M' },
          ]}
        />
      </div>
      <div>
        <Label htmlFor={`${idPrefix}-birth`}>{t.birthDate}</Label>
        <Input id={`${idPrefix}-birth`} type="date" className="mt-1.5" value={birthDate} onChange={(e) => onBirthDate(e.target.value)} />
      </div>
    </div>
  );
}

function AddSubjectForm() {
  const { t } = useLanguage();
  const { create } = useSubjectMutations();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [sex, setSex] = useState<Sex>('F');
  const [birthDate, setBirthDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    if (!name.trim() || !birthDate) return setError(t.fillSubjectFields);
    try {
      await create.mutateAsync({ name: name.trim(), sex, birthDate });
      toast.success(t.subjectCreated);
      setName(''); setSex('F'); setBirthDate(''); setError(null); setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : t.saveFailed);
    }
  };

  if (!open) {
    return (
      <div className="py-3">
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)} className="gap-2 px-2">
          <Plus aria-hidden />
          {t.addPerson}
        </Button>
      </div>
    );
  }

  return (
    <div className="py-4">
      <div className="mb-3 text-[11px] font-semibold text-muted-foreground">{t.addPerson}</div>
      <SubjectFields
        idPrefix="add-subject"
        name={name}
        sex={sex}
        birthDate={birthDate}
        onName={(v) => { setName(v); setError(null); }}
        onSex={setSex}
        onBirthDate={(v) => { setBirthDate(v); setError(null); }}
      />
      {error && <p role="alert" className="mt-2 text-xs font-semibold text-tone-bad-text">{error}</p>}
      <div className="mt-3.5 flex gap-2">
        <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>{t.cancel}</Button>
        <Button size="sm" loading={create.isPending} onClick={() => void onSubmit()}>
          {create.isPending ? t.creatingUser : t.addPersonBtn}
        </Button>
      </div>
    </div>
  );
}

function EditSubjectDialog({ subject, onClose }: { subject: Subject; onClose: () => void }) {
  const { t } = useLanguage();
  const { update } = useSubjectMutations();
  const [name, setName] = useState(subject.name);
  const [sex, setSex] = useState<Sex>(subject.sex);
  const [birthDate, setBirthDate] = useState(subject.birthDate);
  const [error, setError] = useState<string | null>(null);

  const onSave = async () => {
    if (!name.trim() || !birthDate) return setError(t.fillSubjectFields);
    try {
      await update.mutateAsync({ id: subject.id, input: { name: name.trim(), sex, birthDate } });
      toast.success(t.subjectUpdated);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t.saveFailed);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.edit}: {subject.name}</DialogTitle>
        </DialogHeader>
        <SubjectFields
          idPrefix="edit-subject"
          name={name}
          sex={sex}
          birthDate={birthDate}
          onName={(v) => { setName(v); setError(null); }}
          onSex={setSex}
          onBirthDate={(v) => { setBirthDate(v); setError(null); }}
        />
        {error && <p role="alert" className="mt-2 text-xs font-semibold text-tone-bad-text">{error}</p>}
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

function DeleteSubjectDialog({ subject, onClose }: { subject: Subject; onClose: () => void }) {
  const { t } = useLanguage();
  const { remove } = useSubjectMutations();
  const [error, setError] = useState<string | null>(null);

  const onDelete = async () => {
    try {
      await remove.mutateAsync(subject.id);
      toast.success(t.subjectDeleted);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t.deleteFailed);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.confirmDeleteSubjectTitle}</DialogTitle>
          <DialogDescription>{t.confirmDeleteSubjectBody}</DialogDescription>
        </DialogHeader>
        {error && <p role="alert" className="text-xs font-semibold text-tone-bad-text">{error}</p>}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>{t.cancel}</Button>
          <Button variant="destructive" loading={remove.isPending} onClick={() => void onDelete()}>
            {remove.isPending ? t.deletingEntry : t.confirmDelete}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
