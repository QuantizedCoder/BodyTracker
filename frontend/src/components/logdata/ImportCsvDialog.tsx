import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { FileUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { subjectsApi } from '@/api/endpoints';
import { parseSessionsCsv } from '@/lib/session-csv';
import { useQueryClient } from '@tanstack/react-query';
import { useLanguage } from '@/contexts/LanguageContext';

/**
 * Bulk CSV import (admin): pick a file in the export column format, preview
 * how many sessions parsed, then import all-or-nothing.
 */
export function ImportCsvDialog({
  subjectId,
  onClose,
}: {
  subjectId: string;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [sessions, setSessions] = useState<Array<Record<string, unknown>>>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    try {
      const parsed = parseSessionsCsv(await file.text());
      setSessions(parsed.sessions);
      setErrors(parsed.errors);
    } catch {
      setSessions([]);
      setErrors([t.importReadError]);
    }
  };

  const onImport = async () => {
    setImporting(true);
    try {
      const { imported } = await subjectsApi.importSessions(subjectId, sessions);
      void queryClient.invalidateQueries({ queryKey: ['sessions', subjectId] });
      toast.success(t.importedMsg, { description: String(imported) });
      onClose();
    } catch (e) {
      setErrors([e instanceof Error ? e.message : t.saveFailed]);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.importTitle}</DialogTitle>
          <DialogDescription>{t.importHint}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <input
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
          <Button variant="secondary" onClick={() => fileInput.current?.click()}>
            <FileUp aria-hidden />
            {fileName ?? t.importPickFile}
          </Button>

          {sessions.length > 0 && errors.length === 0 && (
            <p className="text-xs font-semibold text-body">
              {t.importValidRows}: <span className="tabular-nums">{sessions.length}</span>
            </p>
          )}
          {errors.length > 0 && (
            <ul role="alert" className="flex flex-col gap-1 text-xs font-semibold text-tone-bad-text">
              {errors.slice(0, 5).map((error) => (
                <li key={error}>{error}</li>
              ))}
              {errors.length > 5 && <li>… +{errors.length - 5}</li>}
            </ul>
          )}
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>{t.cancel}</Button>
          <Button
            disabled={sessions.length === 0 || errors.length > 0}
            loading={importing}
            onClick={() => void onImport()}
          >
            {importing ? t.importing : t.importBtn}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
