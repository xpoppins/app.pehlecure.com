import { registerSW } from 'virtual:pwa-register';

export type UpdateCheckResult = 'updated' | 'up-to-date' | 'unsupported';

const FOREGROUND_CHECK_THROTTLE_MS = 60 * 1000; // Check at most once per minute on foreground/focus
const PERIODIC_CHECK_INTERVAL_MS = 30 * 60 * 1000; // Background check every 30 minutes while open
const RELOAD_COOLDOWN_MS = 10 * 1000; // Hard guard against infinite reload loops
const LAST_RELOAD_STORAGE_KEY = 'pehlecure_last_sw_reload';

let isInitialized = false;
let isRefreshing = false;
let lastCheckAt = 0;
let activeRegistration: ServiceWorkerRegistration | null = null;
let updateSWFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let periodicTimerId: number | null = null;

/**
 * Returns the build-time version stamp injected by Vite (`YYYYMMDDHHmm`),
 * falling back cleanly during local/dev builds if undefined.
 */
export function getAppVersion(): string {
  return typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
}

/**
 * Reloads the page at most once per update cycle, guarded by both an in-memory
 * flag and a sessionStorage timestamp cooldown to guarantee zero reload loops.
 */
function safeReloadOnce(bypassCooldown = false): boolean {
  if (isRefreshing || typeof window === 'undefined') return false;

  try {
    const now = Date.now();
    if (!bypassCooldown) {
      const lastReloadRaw = window.sessionStorage.getItem(LAST_RELOAD_STORAGE_KEY);
      const lastReload = lastReloadRaw ? Number(lastReloadRaw) : 0;
      if (Number.isFinite(lastReload) && now - lastReload < RELOAD_COOLDOWN_MS) {
        return false;
      }
    }
    window.sessionStorage.setItem(LAST_RELOAD_STORAGE_KEY, String(now));
  } catch {
    // sessionStorage may be unavailable in restricted WebViews; still guard via isRefreshing
  }

  isRefreshing = true;
  window.location.reload();
  return true;
}

/**
 * Resolves the active ServiceWorkerRegistration, falling back to navigator lookup
 * if registerSW's callback hasn't populated activeRegistration yet.
 */
async function getActiveRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (activeRegistration) return activeRegistration;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) activeRegistration = reg;
    return reg ?? null;
  } catch {
    return null;
  }
}

/**
 * Checks for a newer service worker, throttled to at most once every 60 seconds
 * when triggered by foreground visibility or window focus events.
 */
function triggerThrottledUpdateCheck(force = false): void {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const now = Date.now();
  if (!force && now - lastCheckAt < FOREGROUND_CHECK_THROTTLE_MS) {
    return;
  }
  lastCheckAt = now;

  void getActiveRegistration().then((reg) => {
    if (!reg) return;
    reg.update().catch(() => {
      // Silently ignore transient offline / network errors during background SW polling
    });
  });
}

/**
 * Clears stale Cache Storage entries (workbox / static shells) without ever
 * touching localStorage (JWT auth token, preferences) or IndexedDB (offline reports).
 */
async function clearStaleStaticCaches(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cacheNames = await window.caches.keys();
    await Promise.all(
      cacheNames.map((name) => window.caches.delete(name).catch(() => false))
    );
  } catch {
    // Ignore storage access errors in private/restricted browsers
  }
}

/**
 * Initializes the automatic PWA update pipeline once at app startup.
 * - Registers the Workbox service worker immediately.
 * - Polls for updates on startup, on foreground resume (visibilitychange/focus,
 *   throttled to 60s), and every 30 minutes while the app stays open.
 * - Performs a single loop-guarded reload when a new SW replaces an existing controller.
 */
export function initPwaAutoUpdater(): void {
  if (isInitialized || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  isInitialized = true;

  // Only reload on controllerchange when an already-controlled session gets a NEW worker.
  // First-time SW installation should never trigger a disruptive reload.
  let hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      hadController = true;
      return;
    }
    safeReloadOnce(false);
  });

  updateSWFn = registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      activeRegistration = registration;

      // Immediately check for a newly deployed build on startup
      triggerThrottledUpdateCheck(true);

      // Periodic 30-minute background check while the PWA stays open
      if (periodicTimerId !== null) {
        window.clearInterval(periodicTimerId);
      }
      periodicTimerId = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          triggerThrottledUpdateCheck(true);
        }
      }, PERIODIC_CHECK_INTERVAL_MS);
    },
    onNeedRefresh() {
      // Activate waiting SW immediately; controllerchange listener handles the single reload
      if (updateSWFn) {
        void updateSWFn(false);
      }
    },
    onOfflineReady() {
      // App shell precached for offline availability
    },
    onRegisterError() {
      // Fail gracefully in browsers or preview environments that restrict service workers
    },
  });

  // Check for updates whenever the user returns to the installed PWA from the home screen
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      triggerThrottledUpdateCheck(false);
    }
  });

  window.addEventListener('focus', () => {
    triggerThrottledUpdateCheck(false);
  });
}

/**
 * Waits briefly for a service worker update (installing or waiting worker)
 * to finish installing after registration.update() is invoked.
 */
function waitForUpdateSignal(
  registration: ServiceWorkerRegistration,
  timeoutMs = 1500
): Promise<boolean> {
  return new Promise((resolve) => {
    if (registration.waiting || registration.installing) {
      resolve(true);
      return;
    }

    let settled = false;
    const finish = (found: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      registration.removeEventListener('updatefound', onUpdateFound);
      resolve(found);
    };

    const onUpdateFound = () => finish(true);
    registration.addEventListener('updatefound', onUpdateFound);
    const timer = window.setTimeout(() => {
      finish(Boolean(registration.waiting || registration.installing));
    }, timeoutMs);
  });
}

/**
 * Waits for an installing worker to finish transitioning to installed/activated.
 */
function waitForWorkerReady(worker: ServiceWorker, timeoutMs = 3500): Promise<void> {
  return new Promise((resolve) => {
    if (worker.state === 'installed' || worker.state === 'activated' || worker.state === 'redundant') {
      resolve();
      return;
    }

    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      worker.removeEventListener('statechange', onStateChange);
      resolve();
    };

    const onStateChange = () => {
      if (worker.state === 'installed' || worker.state === 'activated' || worker.state === 'redundant') {
        done();
      }
    };

    worker.addEventListener('statechange', onStateChange);
    const timer = window.setTimeout(done, timeoutMs);
  });
}

/**
 * Manual update check triggered from Settings ("Check for Update").
 * Checks for a new service worker, clears stale static Cache Storage entries
 * (preserving localStorage JWT auth & IndexedDB offline reports), activates
 * any waiting worker, and reloads cleanly if an update was found.
 */
export async function forceCheckAndApplyUpdate(): Promise<UpdateCheckResult> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return 'unsupported';
  }

  try {
    const registration = await getActiveRegistration();
    if (!registration) {
      return 'up-to-date';
    }

    lastCheckAt = Date.now();
    const updatePromise = waitForUpdateSignal(registration, 1500);
    await registration.update();
    const foundUpdate = await updatePromise;

    if (!foundUpdate && !registration.waiting && !registration.installing) {
      return 'up-to-date';
    }

    if (registration.installing) {
      await waitForWorkerReady(registration.installing, 3500);
    }

    // Clear stale static shell caches while strictly preserving JWT and IndexedDB reports
    await clearStaleStaticCaches();

    if (registration.waiting) {
      try {
        registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      } catch {
        // Ignore postMessage failures
      }
      if (updateSWFn) {
        await updateSWFn(false).catch(() => {});
      }
    }

    // Give the newly activated SW a brief beat to claim the client, then reload cleanly
    window.setTimeout(() => {
      safeReloadOnce(true);
    }, 250);

    return 'updated';
  } catch {
    return 'up-to-date';
  }
}
