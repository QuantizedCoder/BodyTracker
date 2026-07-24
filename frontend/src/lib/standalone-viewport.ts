/**
 * iOS home-screen (standalone) keyboard fix.
 *
 * The document is a fixed, non-scrolling shell (globals.css), which is what
 * keeps the bottom tab bar glued to the bottom: with no scroll geometry the
 * page can't rubber-band or drift. The one thing iOS still does to a fixed
 * shell is pan the layout viewport upward so the software keyboard doesn't
 * cover a focused input — and it doesn't reliably pan back after the
 * keyboard closes, leaving the whole app shifted with a dead strip at the
 * bottom. Re-zero the scroll offset once no input is focused.
 */
export function installStandaloneViewportFix(): void {
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (!isStandalone) return;

  const typing = () => {
    const el = document.activeElement;
    return (
      el instanceof HTMLElement &&
      (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
    );
  };
  const rezero = () => {
    // Never scroll while an input is focused — that would fight the pan iOS
    // made to keep the input visible above the keyboard.
    if (typing()) return;
    if (window.scrollX !== 0 || window.scrollY !== 0) window.scrollTo(0, 0);
  };
  const settle = () => {
    rezero();
    // The offset can still be moving while the keyboard animates away.
    setTimeout(rezero, 250);
    setTimeout(rezero, 600);
  };

  // Fires when the keyboard is dismissed (blur) …
  document.addEventListener('focusout', settle);
  // … and when it resizes the visual viewport without a blur.
  window.visualViewport?.addEventListener('resize', settle);
  window.addEventListener('orientationchange', settle);
}
