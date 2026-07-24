import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/error-state';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FormSection } from '@/components/logdata/FormSection';
import { SessionTransferBar } from '@/components/logdata/SessionTransferBar';
import { fmt, formatDateDisplay, todayIsoDate } from '@/lib/format';
import { metricLabel } from '@/lib/domain/labels';
import { MEASUREMENT_BOUNDS, isoDateField, numericField, parseOptionalNumber } from '@/lib/validation';
import { useDerivedSessions, useSessionMutations } from '@/hooks/useSessions';
import { useLanguage } from '@/contexts/LanguageContext';
import type { MeasurementSession } from '@/types';
import type { TabKey } from '@/layouts/navigation';

// ---------- form model ----------

const B = MEASUREMENT_BOUNDS;

const sessionFormSchema = z.object({
  date: isoDateField,
  pesoKg: numericField(B.pesoKg),
  estaturaCm: numericField(B.estaturaCm),
  grasaPct: numericField(B.pct),
  musculoPct: numericField(B.pct),
  masaVisceralPct: numericField(B.pct),
  masaOseaPct: numericField(B.pct),
  circ: z.object({
    brazo: numericField(B.circ), brazoContraido: numericField(B.circ),
    cintura: numericField(B.circ), abdomen: numericField(B.circ),
    cadera: numericField(B.circ), musloSuperior: numericField(B.circ),
    musloInferior: numericField(B.circ), pantorrilla: numericField(B.circ),
  }),
  pliegues: z.object({
    tricep: numericField(B.pliegue), bicep: numericField(B.pliegue),
    subescapular: numericField(B.pliegue), crestaIliaca: numericField(B.pliegue),
    supraespinal: numericField(B.pliegue), abdominal: numericField(B.pliegue),
    muslo: numericField(B.pliegue), pantorrilla: numericField(B.pliegue),
  }),
  diametros: z.object({
    humeral: numericField(B.diametro), femoral: numericField(B.diametro),
    bioestiloideo: numericField(B.diametro),
  }),
  somatotype: z.object({
    endomorfia: numericField(B.somatotype), mesomorfia: numericField(B.somatotype),
    ectomorfia: numericField(B.somatotype),
  }),
});

type SessionFormValues = z.infer<typeof sessionFormSchema>;

const CIRC_KEYS = ['brazo', 'brazoContraido', 'cintura', 'abdomen', 'cadera', 'musloSuperior', 'musloInferior', 'pantorrilla'] as const;
const PLIEGUE_KEYS = ['tricep', 'bicep', 'subescapular', 'crestaIliaca', 'supraespinal', 'abdominal', 'muslo', 'pantorrilla'] as const;
const DIAMETRO_KEYS = ['humeral', 'femoral', 'bioestiloideo'] as const;
const SOMA_KEYS = ['endomorfia', 'mesomorfia', 'ectomorfia'] as const;

const str = (v: number | null | undefined): string => (v == null ? '' : String(v));

/** Blank draft; height and bone breadths carry over from the latest session
 *  (they rarely change between measurements — legacy behavior). */
function blankDraft(latest: ReturnType<typeof useDerivedSessions>['latest']): SessionFormValues {
  return {
    date: todayIsoDate(),
    pesoKg: '', estaturaCm: str(latest?.estaturaCm),
    grasaPct: '', musculoPct: '', masaVisceralPct: '', masaOseaPct: '',
    circ: { brazo: '', brazoContraido: '', cintura: '', abdomen: '', cadera: '', musloSuperior: '', musloInferior: '', pantorrilla: '' },
    pliegues: { tricep: '', bicep: '', subescapular: '', crestaIliaca: '', supraespinal: '', abdominal: '', muslo: '', pantorrilla: '' },
    diametros: {
      humeral: str(latest?.diametros.humeral),
      femoral: str(latest?.diametros.femoral),
      bioestiloideo: str(latest?.diametros.bioestiloideo),
    },
    somatotype: { endomorfia: '', mesomorfia: '', ectomorfia: '' },
  };
}

function sessionToDraft(session: MeasurementSession): SessionFormValues {
  return {
    date: session.date,
    pesoKg: str(session.pesoKg), estaturaCm: str(session.estaturaCm),
    grasaPct: str(session.grasaPct), musculoPct: str(session.musculoPct),
    masaVisceralPct: str(session.masaVisceralPct), masaOseaPct: str(session.masaOseaPct),
    circ: Object.fromEntries(CIRC_KEYS.map((k) => [k, str(session.circ[k])])) as SessionFormValues['circ'],
    pliegues: Object.fromEntries(PLIEGUE_KEYS.map((k) => [k, str(session.pliegues[k])])) as SessionFormValues['pliegues'],
    diametros: Object.fromEntries(DIAMETRO_KEYS.map((k) => [k, str(session.diametros[k])])) as SessionFormValues['diametros'],
    somatotype: {
      endomorfia: str(session.somatotype?.endomorfia),
      mesomorfia: str(session.somatotype?.mesomorfia),
      ectomorfia: str(session.somatotype?.ectomorfia),
    },
  };
}

/** Converts the string draft to the API session JSON. Blank stays null all
 *  the way to the database; somatotype only ships when all three are set. */
function draftToSession(values: SessionFormValues): MeasurementSession {
  const n = parseOptionalNumber;
  const session: MeasurementSession = {
    date: values.date,
    pesoKg: n(values.pesoKg), estaturaCm: n(values.estaturaCm),
    grasaPct: n(values.grasaPct), musculoPct: n(values.musculoPct),
    masaVisceralPct: n(values.masaVisceralPct), masaOseaPct: n(values.masaOseaPct),
    circ: Object.fromEntries(CIRC_KEYS.map((k) => [k, n(values.circ[k])])) as unknown as MeasurementSession['circ'],
    pliegues: Object.fromEntries(PLIEGUE_KEYS.map((k) => [k, n(values.pliegues[k])])) as unknown as MeasurementSession['pliegues'],
    diametros: Object.fromEntries(DIAMETRO_KEYS.map((k) => [k, n(values.diametros[k])])) as unknown as MeasurementSession['diametros'],
  };
  const endo = n(values.somatotype.endomorfia);
  const meso = n(values.somatotype.mesomorfia);
  const ecto = n(values.somatotype.ectomorfia);
  if (endo != null && meso != null && ecto != null) {
    session.somatotype = { endomorfia: endo, mesomorfia: meso, ectomorfia: ecto };
  }
  return session;
}

// ---------- field grid ----------

type SectionKey = 'basicas' | 'composicion' | 'circunferencias' | 'pliegues' | 'diametros' | 'somatotipo';

function FieldGrid({
  form,
  fields,
}: {
  form: UseFormReturn<SessionFormValues>;
  fields: Array<{ name: keyof SessionFormValues | `circ.${string}` | `pliegues.${string}` | `diametros.${string}` | `somatotype.${string}`; label: string; unit: string; placeholder?: string }>;
}) {
  const { formState } = form;
  return (
    <div className="grid grid-cols-2 gap-3">
      {fields.map((field) => {
        const path = field.name.split('.');
        const error =
          path.length === 2
            ? (formState.errors as Record<string, Record<string, { message?: string } | undefined> | undefined>)[path[0]!]?.[path[1]!]
            : (formState.errors as Record<string, { message?: string } | undefined>)[path[0]!];
        return (
          <div key={field.name}>
            <Label htmlFor={`field-${field.name}`} className="normal-case tracking-normal text-[10px]">
              {field.label} {field.unit && <span className="opacity-70">({field.unit})</span>}
            </Label>
            <Input
              id={`field-${field.name}`}
              type="number"
              step="0.01"
              inputMode="decimal"
              placeholder={field.placeholder ?? '0'}
              className="mt-1"
              aria-invalid={!!error}
              {...form.register(field.name as never)}
            />
            {error?.message && (
              <p className="mt-1 text-[10.5px] font-semibold text-tone-bad-text">{error.message}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- page ----------

export function LogDataPage({
  subjectId,
  onNavigate,
}: {
  subjectId: string | null;
  onNavigate: (tab: TabKey) => void;
}) {
  const { t, lang } = useLanguage();
  const { sessions, latest, isLoading, isError, refetch } = useDerivedSessions(subjectId);
  const { upsert, remove } = useSessionMutations(subjectId);

  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    basicas: true, composicion: true, circunferencias: false,
    pliegues: false, diametros: false, somatotipo: false,
  });

  const form = useForm<SessionFormValues>({
    resolver: zodResolver(sessionFormSchema),
    values: undefined, // reset manually below to keep carry-over semantics
    defaultValues: blankDraft(null),
  });

  const watched = form.watch();

  // Live derived previews (legacy behavior: fall back to the latest stored values).
  const previews = useMemo(() => {
    const peso = parseOptionalNumber(watched.pesoKg) ?? latest?.pesoKg ?? null;
    const estatura = parseOptionalNumber(watched.estaturaCm) ?? latest?.estaturaCm ?? null;
    const heightM = estatura != null ? estatura / 100 : null;
    const grasa = parseOptionalNumber(watched.grasaPct);
    const musculo = parseOptionalNumber(watched.musculoPct);
    return {
      imc: peso != null && heightM ? peso / (heightM * heightM) : null,
      grasaKg: peso != null && grasa != null ? peso * (grasa / 100) : null,
      musculoKg: peso != null && musculo != null ? peso * (musculo / 100) : null,
    };
  }, [watched.pesoKg, watched.estaturaCm, watched.grasaPct, watched.musculoPct, latest]);

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <Skeleton className="h-10" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    );
  }
  if (isError) return <ErrorState onRetry={refetch} />;

  const selectEntry = (value: string) => {
    if (value === '') {
      setEditingDate(null);
      form.reset(blankDraft(latest));
    } else {
      const session = sessions.find((s) => s.date === value);
      if (session) {
        setEditingDate(value);
        form.reset(sessionToDraft(session));
      }
    }
  };

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const session = draftToSession(values);
      await upsert.mutateAsync({ session, previousDate: editingDate });
      toast.success(t.savedMsg, { description: formatDateDisplay(session.date) });
      setEditingDate(null);
      form.reset(blankDraft(latest));
      onNavigate('dashboard');
    } catch {
      toast.error(t.saveFailed);
    }
  });

  const onDelete = async () => {
    if (!editingDate) return;
    try {
      await remove.mutateAsync(editingDate);
      toast.success(t.sessionDeleted, { description: formatDateDisplay(editingDate) });
      setConfirmDelete(false);
      setEditingDate(null);
      form.reset(blankDraft(latest));
    } catch {
      toast.error(t.deleteFailed);
    }
  };

  const allOpen = Object.values(openSections).every(Boolean);
  const setAll = (open: boolean) =>
    setOpenSections({
      basicas: open, composicion: open, circunferencias: open,
      pliegues: open, diametros: open, somatotipo: open,
    });
  const toggle = (key: SectionKey) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const dateValue = form.watch('date');
  const overwriteWarning =
    editingDate === null && sessions.some((s) => s.date === dateValue);

  const label = (key: string) => metricLabel(key, lang);
  const ph = (v: number | null | undefined, dec: number) => (v == null ? '0' : fmt(v, dec));

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3.5">
      {subjectId && <SessionTransferBar subjectId={subjectId} />}

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3.5">
      <div>
        <Label htmlFor="entry-picker">{t.entryPicker}</Label>
        <Select
          id="entry-picker"
          value={editingDate ?? ''}
          onChange={(e) => selectEntry(e.target.value)}
          className="mt-1.5 bg-card"
        >
          <option value="">{t.newEntryLabel}</option>
          {sessions.slice().reverse().map((s) => (
            <option key={s.date} value={s.date}>
              {formatDateDisplay(s.date)}
            </option>
          ))}
        </Select>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">
          {editingDate ? `${t.editingEntry} ${formatDateDisplay(editingDate)}` : t.newEntryLabel}
        </span>
        <Button type="button" variant="secondary" size="sm" onClick={() => setAll(!allOpen)} className="rounded-full">
          {allOpen ? t.collapseAll : t.expandAll}
        </Button>
      </div>

      <div>
        <Label htmlFor="session-date">{t.sessionDate}</Label>
        <Input id="session-date" type="date" className="mt-1.5 bg-card" {...form.register('date')} />
        <AnimatePresence initial={false}>
          {form.formState.errors.date && (
            <motion.p
              key="date-error"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="overflow-hidden text-[10.5px] font-semibold text-tone-bad-text"
            >
              <span className="mt-1 block">{t.requiredDate}</span>
            </motion.p>
          )}
        </AnimatePresence>
        <AnimatePresence initial={false}>
          {overwriteWarning && (
            <motion.p
              key="date-overwrite-warning"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="overflow-hidden text-[10.5px] font-semibold text-tone-warn-text"
            >
              <span className="mt-1 block">{t.duplicateDateWarning}</span>
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <FormSection title={t.basicas} open={openSections.basicas} onToggle={() => toggle('basicas')}>
        <FieldGrid
          form={form}
          fields={[
            { name: 'pesoKg', label: label('pesoKg'), unit: 'kg', placeholder: ph(latest?.pesoKg, 1) },
            { name: 'estaturaCm', label: label('estaturaCm'), unit: 'cm', placeholder: ph(latest?.estaturaCm, 1) },
          ]}
        />
        {previews.imc != null && (
          <PreviewRow items={[{ label: t.imc, value: fmt(previews.imc, 2) }]} title={t.preview} />
        )}
      </FormSection>

      <FormSection title={t.composicion} open={openSections.composicion} onToggle={() => toggle('composicion')}>
        <FieldGrid
          form={form}
          fields={[
            { name: 'grasaPct', label: label('grasaPct'), unit: '%', placeholder: ph(latest?.grasaPct, 2) },
            { name: 'musculoPct', label: label('musculoPct'), unit: '%', placeholder: ph(latest?.musculoPct, 2) },
            { name: 'masaVisceralPct', label: label('masaVisceralPct'), unit: '%', placeholder: ph(latest?.masaVisceralPct, 1) },
            { name: 'masaOseaPct', label: label('masaOseaPct'), unit: '%', placeholder: ph(latest?.masaOseaPct, 2) },
          ]}
        />
        {(previews.grasaKg != null || previews.musculoKg != null) && (
          <PreviewRow
            title={t.preview}
            items={[
              ...(previews.grasaKg != null ? [{ label: label('grasaKg'), value: `${fmt(previews.grasaKg, 2)} kg` }] : []),
              ...(previews.musculoKg != null ? [{ label: label('musculoKg'), value: `${fmt(previews.musculoKg, 2)} kg` }] : []),
            ]}
          />
        )}
      </FormSection>

      <FormSection title={t.circunferencias} open={openSections.circunferencias} onToggle={() => toggle('circunferencias')}>
        <FieldGrid form={form} fields={CIRC_KEYS.map((k) => ({ name: `circ.${k}` as const, label: label(k), unit: 'cm' }))} />
      </FormSection>

      <FormSection title={t.pliegues} open={openSections.pliegues} onToggle={() => toggle('pliegues')}>
        <FieldGrid form={form} fields={PLIEGUE_KEYS.map((k) => ({ name: `pliegues.${k}` as const, label: label(k), unit: 'mm' }))} />
      </FormSection>

      <FormSection title={t.diametros} open={openSections.diametros} onToggle={() => toggle('diametros')}>
        <FieldGrid form={form} fields={DIAMETRO_KEYS.map((k) => ({ name: `diametros.${k}` as const, label: label(k), unit: 'cm' }))} />
      </FormSection>

      <FormSection title={t.somatotipo} open={openSections.somatotipo} onToggle={() => toggle('somatotipo')}>
        <FieldGrid form={form} fields={SOMA_KEYS.map((k) => ({ name: `somatotype.${k}` as const, label: label(k), unit: '' }))} />
      </FormSection>

      <Button type="submit" size="lg" loading={upsert.isPending} className="mt-1 w-full">
        {upsert.isPending ? t.savingLabel : t.saveSession}
      </Button>

      {editingDate && (
        <Button
          type="button"
          variant="destructive-outline"
          size="lg"
          className="w-full"
          onClick={() => setConfirmDelete(true)}
        >
          <Trash2 aria-hidden />
          {t.deleteEntryBtn}
        </Button>
      )}

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.confirmDeleteEntryTitle}</DialogTitle>
            <DialogDescription>{t.confirmDeleteEntryBody}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              {t.cancel}
            </Button>
            <Button variant="destructive" loading={remove.isPending} onClick={() => void onDelete()}>
              {remove.isPending ? t.deletingEntry : t.confirmDelete}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </form>
    </div>
  );
}

function PreviewRow({ title, items }: { title: string; items: Array<{ label: string; value: string }> }) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 rounded-xl bg-input px-3 py-2.5">
      <span className="sr-only">{title}</span>
      {items.map((item) => (
        <span key={item.label} className="text-[11px] font-semibold text-muted-foreground">
          {item.label}: <b className="text-body">{item.value}</b>
        </span>
      ))}
    </div>
  );
}
