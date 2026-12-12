/**
 * Native PWA & Mobile Web touch guards:
 * - Blocks app-wide pinch-zoom and double-tap zoom on mobile/standalone PWA
 *   WHILE keeping pinch-zoom fully enabled inside `[data-allow-zoom="true"]`
 *   (specifically `ReportViewerModal` for reading lab reports and prescriptions).
 * - Leaves desktop (>= 1024px) interactions 100% untouched.
 */
export function initPwaNativeTouchGuards(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  let lastTouchEndAt = 0;

  const isInsideZoomAllowedZone = (target: EventTarget | null): boolean => {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest('[data-allow-zoom="true"]'));
  };

  // Block multi-touch pinch zoom outside ReportViewerModal on mobile viewports
  const handleTouchMove = (e: TouchEvent) => {
    if (window.innerWidth >= 1024) return;
    if (e.touches.length > 1 && !isInsideZoomAllowedZone(e.target)) {
      e.preventDefault();
    }
  };

  // Block iOS Safari pinch gestures outside ReportViewerModal
  const handleGestureStart = (e: Event) => {
    if (window.innerWidth >= 1024) return;
    if (!isInsideZoomAllowedZone(e.target)) {
      e.preventDefault();
    }
  };

  // Block rapid double-tap zoom outside ReportViewerModal & inputs
  const handleTouchEnd = (e: TouchEvent) => {
    if (window.innerWidth >= 1024) return;
    if (isInsideZoomAllowedZone(e.target)) return;

    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    const now = Date.now();
    if (now - lastTouchEndAt <= 300) {
      e.preventDefault();
    }
    lastTouchEndAt = now;
  };

  document.addEventListener('touchmove', handleTouchMove, { passive: false });
  document.addEventListener('gesturestart', handleGestureStart, { passive: false });
  document.addEventListener('gesturechange', handleGestureStart, { passive: false });
  document.addEventListener('touchend', handleTouchEnd, { passive: false });

  return () => {
    document.removeEventListener('touchmove', handleTouchMove);
    document.removeEventListener('gesturestart', handleGestureStart);
    document.removeEventListener('gesturechange', handleGestureStart);
    document.removeEventListener('touchend', handleTouchEnd);
  };
}
