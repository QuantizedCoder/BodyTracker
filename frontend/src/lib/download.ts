import { ApiError } from '@/api/client';

/**
 * Downloads an authenticated file without navigating the page.
 *
 * A plain `<a href download>` navigates the window to the file URL — in an
 * iOS home-screen (standalone) app that lands on a full-screen file preview
 * with no browser chrome and no way back. Instead we fetch the bytes in
 * JavaScript and then:
 *   1. iOS standalone: hand the file to the share sheet (save to Files,
 *      AirDrop, mail, …) — the app stays exactly where it was;
 *   2. everywhere else (and as fallback): click a temporary object-URL
 *      anchor, which triggers a normal browser download in-place.
 */
export async function downloadFile(url: string, filename: string): Promise<void> {
  const response = await fetch(url, { credentials: 'same-origin' });
  if (!response.ok) throw new ApiError(response.status, `HTTP ${response.status}`);
  const blob = await response.blob();

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  if (isStandalone && typeof navigator.canShare === 'function') {
    const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        // User closed the sheet — done. Anything else: fall through to the
        // anchor path (e.g. NotAllowedError when the user gesture expired).
        if (e instanceof Error && e.name === 'AbortError') return;
      }
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
}
