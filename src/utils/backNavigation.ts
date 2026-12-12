import { useEffect, useRef } from 'react';

interface BackHandlerEntry {
  id: number;
  close: () => void;
}

const handlerStack: BackHandlerEntry[] = [];
let nextHandlerId = 1;

/**
 * Returns true when running inside an installed Standalone PWA or Android TWA.
 */
export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    window.matchMedia?.('(display-mode: fullscreen)').matches === true ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true ||
    document.referrer.startsWith('android-app://')
  );
}

/**
 * Register a modal/sheet close callback on top of the back-button stack.
 * Pushes a lightweight history state `{ pehleCureModal: true }` so hardware/browser Back
 * closes the modal first instead of navigating away from the current page.
 */
export function registerBackHandler(closeFn: () => void): () => void {
  const id = nextHandlerId++;
  handlerStack.push({ id, close: closeFn });

  try {
    window.history.pushState(
      { ...(window.history.state || {}), pehleCureModal: true, modalId: id },
      '',
      window.location.href
    );
  } catch {
    // Ignore restricted history API contexts
  }

  return () => {
    const idx = handlerStack.findIndex((entry) => entry.id === id);
    if (idx !== -1) {
      handlerStack.splice(idx, 1);
    }
    // If closed via UI button (not popstate), clear the modal marker on current state cleanly
    try {
      if (window.history.state?.pehleCureModal && window.history.state?.modalId === id) {
        const nextState = { ...window.history.state };
        delete nextState.pehleCureModal;
        delete nextState.modalId;
        window.history.replaceState(nextState, '', window.location.href);
      }
    } catch {
      // Ignore
    }
  };
}

export function hasOpenBackHandlers(): boolean {
  return handlerStack.length > 0;
}

/**
 * Pops and invokes the topmost modal/sheet close handler.
 * Returns true if a handler was consumed.
 */
export function consumeTopBackHandler(): boolean {
  const top = handlerStack.pop();
  if (!top) return false;
  try {
    top.close();
  } catch (err) {
    console.warn('[backNavigation] modal close handler failed:', err);
  }
  return true;
}

export function clearAllBackHandlers(): void {
  handlerStack.length = 0;
}

/**
 * React hook for modals and bottom sheets: registers a Back-dismiss handler
 * whenever `isOpen` is true and unregisters automatically on close/unmount.
 */
export function useBackDismiss(isOpen: boolean, onClose: () => void): void {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const unregister = registerBackHandler(() => {
      closeRef.current();
    });
    return unregister;
  }, [isOpen]);
}
