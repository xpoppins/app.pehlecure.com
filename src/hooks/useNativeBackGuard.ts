import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  clearAllBackHandlers,
  consumeTopBackHandler,
  hasOpenBackHandlers,
  isStandalonePwa,
} from '../utils/backNavigation';

const AUTH_PATHS = new Set([
  '/welcome',
  '/login',
  '/register',
  '/join',
  '/forgot-password',
]);

const PRIMARY_MOBILE_TABS = new Set(['/family', '/track', '/history', '/more', '/me']);

const SECONDARY_MORE_ROUTES = new Set([
  '/reports',
  '/medicines',
  '/food-guide',
  '/food',
  '/consult',
  '/insights',
  '/settings',
  '/pehle-ai',
]);

function isSecondaryMorePath(pathname: string): boolean {
  return SECONDARY_MORE_ROUTES.has(pathname) || pathname.startsWith('/member/');
}

function getCurrentHashPath(): string {
  const raw = window.location.hash || '#/';
  const cleaned = raw.replace(/^#/, '').split('?')[0];
  return cleaned || '/';
}

/**
 * Smart Back-Button Navigation Guard mounted inside the authenticated shell.
 * - Closes open mobile sheets/modals first on Back.
 * - Never allows a logged-in user to back out into Login/Welcome.
 * - Routes secondary mobile screens back to /more (or /) and primary tabs back to Summary (/).
 * - On Summary (/): requires a double-back within 2s to exit in Standalone PWA/TWA,
 *   or anchors cleanly on Summary in regular web browsers.
 */
export function useNativeBackGuard(isAuthenticated: boolean) {
  const location = useLocation();
  const navigate = useNavigate();

  const [backToast, setBackToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastBackAtRef = useRef<number>(0);
  const shownBrowserHintRef = useRef<boolean>(false);
  const prevPathRef = useRef<string>(location.pathname);
  const cameFromMoreRef = useRef<boolean>(false);
  const currentPathRef = useRef<string>(location.pathname);
  const allowingNativeExitRef = useRef<boolean>(false);

  const showToast = (msg: string, durationMs = 2000) => {
    setBackToast(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setBackToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  };

  // Track route transitions + push lightweight root/mobile guard states
  useEffect(() => {
    if (!isAuthenticated) {
      clearAllBackHandlers();
      cameFromMoreRef.current = false;
      shownBrowserHintRef.current = false;
      lastBackAtRef.current = 0;
      return;
    }

    const prevPath = prevPathRef.current;
    const nextPath = location.pathname;

    if (prevPath === '/more' && isSecondaryMorePath(nextPath)) {
      cameFromMoreRef.current = true;
    } else if (!isSecondaryMorePath(nextPath)) {
      cameFromMoreRef.current = false;
    }

    prevPathRef.current = nextPath;
    currentPathRef.current = nextPath;

    // Anchor a single root guard state when landing on Summary (/#/)
    if (nextPath === '/') {
      try {
        if (!window.history.state?.pehleCureRoot) {
          window.history.pushState(
            { ...(window.history.state || {}), pehleCureRoot: true },
            '',
            '#/'
          );
        }
      } catch {
        // Ignore restricted history environments
      }
    }
  }, [isAuthenticated, location.pathname]);

  // Global popstate interceptor for authenticated users
  useEffect(() => {
    if (!isAuthenticated) return;

    const handlePopState = () => {
      if (allowingNativeExitRef.current) {
        allowingNativeExitRef.current = false;
        return;
      }

      const previousPath = currentPathRef.current;
      const targetPath = getCurrentHashPath();
      const isMobileViewport = window.innerWidth < 1024;
      const standalone = isStandalonePwa();

      // 1. Always dismiss any open modal/sheet first without leaving the page
      if (hasOpenBackHandlers()) {
        consumeTopBackHandler();
        try {
          window.history.pushState(
            previousPath === '/' ? { pehleCureRoot: true } : { pehleCureGuard: true },
            '',
            `#${previousPath}`
          );
        } catch {
          // Ignore
        }
        return;
      }

      // 2. Never allow Back to land on an auth route while logged in
      if (AUTH_PATHS.has(targetPath)) {
        navigate('/', { replace: true });
        try {
          window.history.pushState({ pehleCureRoot: true }, '', '#/');
        } catch {
          // Ignore
        }
        return;
      }

      // 3. Mobile secondary pages opened from More -> return cleanly to /more (or /)
      if (isMobileViewport && isSecondaryMorePath(previousPath)) {
        const destination = cameFromMoreRef.current ? '/more' : '/';
        if (targetPath !== destination) {
          navigate(destination, { replace: true });
        }
        return;
      }

      // 4. Primary tabs (/family, /track, /history, /more, /me) -> return to Summary (/)
      if (PRIMARY_MOBILE_TABS.has(previousPath)) {
        if (isMobileViewport && targetPath !== '/') {
          navigate('/', { replace: true });
          return;
        }
      }

      // 5. Already on Summary (/#/) when Back was pressed
      if (previousPath === '/' && (targetPath === '/' || AUTH_PATHS.has(targetPath))) {
        if (standalone) {
          const now = Date.now();
          if (now - lastBackAtRef.current <= 2000) {
            // 2nd Back tap within 2000ms -> allow clean native exit
            lastBackAtRef.current = 0;
            setBackToast(null);
            allowingNativeExitRef.current = true;
            return;
          }
          // 1st Back tap -> stay on Summary and prompt double-back
          lastBackAtRef.current = now;
          try {
            window.history.pushState({ pehleCureRoot: true }, '', '#/');
          } catch {
            // Ignore
          }
          showToast('Press Back again to exit pehleCURE', 2000);
        } else {
          // Regular web browser -> keep anchored on Summary
          try {
            window.history.pushState({ pehleCureRoot: true }, '', '#/');
          } catch {
            // Ignore
          }
          if (!shownBrowserHintRef.current) {
            shownBrowserHintRef.current = true;
            showToast("You're on Summary. Use Log Out to sign out.", 2200);
          }
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [isAuthenticated, navigate]);

  return { backToast };
}
