import { useState } from 'react';
import { toast } from 'sonner';
import { Download, FileUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ImportCsvDialog } from './ImportCsvDialog';
import { subjectsApi } from '@/api/endpoints';
import { downloadFile } from '@/lib/download';
import { todayIsoDate } from '@/lib/format';
import { useLanguage } from '@/contexts/LanguageContext';

/**
 * Export (CSV/JSON) + bulk CSV import toolbar for the Log-data tab, so the
 * whole history can be maintained as a file instead of field-by-field entry.
 */
export function SessionTransferBar({ subjectId }: { subjectId: string }) {
  const { t } = useLanguage();
  const [importOpen, setImportOpen] = useState(false);
  const [downloading, setDownloading] = useState<'csv' | 'json' | null>(null);

  const onExport = async (format: 'csv' | 'json') => {
    setDownloading(format);
    try {
      await downloadFile(
        subjectsApi.exportUrl(subjectId, format),
        `${subjectId}-sessions-${todayIsoDate()}.${format}`,
      );
    } catch {
      toast.error(t.loadError);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-faint-foreground">
        {t.exportLabel}
      </span>
      {(['csv', 'json'] as const).map((format) => (
        <Button
          key={format}
          type="button"
          variant="secondary"
          size="sm"
          className="rounded-full uppercase"
          loading={downloading === format}
          onClick={() => void onExport(format)}
        >
          {downloading !== format && <Download aria-hidden />}
          {format}
        </Button>
      ))}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="ml-auto rounded-full"
        onClick={() => setImportOpen(true)}
      >
        <FileUp aria-hidden />
        {t.importCsvBtn}
      </Button>

      {importOpen && (
        <ImportCsvDialog subjectId={subjectId} onClose={() => setImportOpen(false)} />
      )}
    </div>
  );
}
