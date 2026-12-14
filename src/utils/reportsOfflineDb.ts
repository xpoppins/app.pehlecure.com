/**
 * =============================================================================
 * pehleCURE — Offline-First IndexedDB Vault (`pehlecure_reports_vault_v1`)
 * =============================================================================
 *
 * WHAT THIS MODULE DOES:
 *   Stores report metadata (`manifests`) AND actual viewable PDF/image Blobs
 *   (`files`) inside the browser's built-in IndexedDB database so families can
 *   open, inspect, and download saved prescriptions and lab reports even inside
 *   a hospital basement or clinic with ZERO internet connection.
 *
 * WHY INDEXEDDB (INSTEAD OF LOCALSTORAGE):
 *   `localStorage` caps out at ~5 MB and only stores strings. IndexedDB natively
 *   stores binary `Blob` objects (PDFs & compressed WebP/JPEG scans) cleanly up
 *   to hundreds of megabytes without blocking the UI thread.
 *
 * SAFETY & PRIVACY RULES BUILT IN:
 *   1. 150 MB LRU Eviction Cap: Before caching a new report blob, if total
 *      cached bytes exceed 150 MB, the oldest least-recently-viewed files are
 *      automatically evicted so the user's phone storage stays healthy.
 *   2. Zero-Trace Logout Wipe: `clearAllOfflineReports()` deletes EVERY cached
 *      manifest and medical file blob when a user logs out (`AuthContext.tsx`),
 *      protecting privacy on shared family tablets/phones.
 *   3. Graceful Private-Mode Fallback: If IndexedDB is disabled by browser
 *      privacy settings, every helper silently resolves without crashing UI.
 */

export interface OfflineManifestEntry<TReport = any, TStats = any> {
  scopeKey: string;
  reports: TReport[];
  stats: TStats;
  updatedAt: string;
}

export interface OfflineFileEntry {
  reportId: string;
  scopeKey: string;
  mimeType: string;
  title: string;
  ext: string;
  blob: Blob;
  sizeBytes: number;
  savedAt: number;
  lastAccessedAt: number;
}

const DB_NAME = 'pehlecure_reports_vault_v1';
const DB_VERSION = 1;
const STORE_MANIFESTS = 'manifests';
const STORE_FILES = 'files';

// Hard cap of 150 MB for local offline medical file cache (LRU eviction)
const MAX_OFFLINE_CACHE_BYTES = 150 * 1024 * 1024;

let dbPromise: Promise<IDBDatabase | null> | null = null;

/**
 * Opens (or upgrades) the IndexedDB database once and caches the connection.
 * Returns `null` safely if IndexedDB is unavailable in the current browser.
 */
function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;

        // Store 1: Scoped report manifests (fast offline list rendering)
        if (!db.objectStoreNames.contains(STORE_MANIFESTS)) {
          db.createObjectStore(STORE_MANIFESTS, { keyPath: 'scopeKey' });
        }

        // Store 2: Cached binary report files (PDFs & compressed photos)
        if (!db.objectStoreNames.contains(STORE_FILES)) {
          const filesStore = db.createObjectStore(STORE_FILES, {
            keyPath: 'reportId',
          });
          filesStore.createIndex('scopeKey', 'scopeKey', { unique: false });
          filesStore.createIndex('lastAccessedAt', 'lastAccessedAt', {
            unique: false,
          });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        console.warn('[reportsOfflineDb] IndexedDB open failed:', request.error);
        resolve(null);
      };
    } catch (err) {
      console.warn('[reportsOfflineDb] IndexedDB unavailable:', err);
      resolve(null);
    }
  });

  return dbPromise;
}

/**
 * Utility to promisify any IndexedDB request cleanly.
 */
function wrapRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Builds a clean cache scope key isolating each user's offline data
 * (`familyId:manager` vs `familyId:member:<memberId>`).
 */
export function buildOfflineScopeKey(
  familyId?: string | null,
  role?: string | null,
  memberId?: string | null
): string {
  const fam = familyId || 'default_family';
  if (role === 'manager') return `${fam}:manager`;
  return `${fam}:member:${memberId || 'self'}`;
}

/**
 * Saves the latest list of reports & vault stats to IndexedDB so the page
 * loads instantly even when offline.
 */
export async function saveManifestOffline<TReport = any, TStats = any>(
  scopeKey: string,
  reports: TReport[],
  stats: TStats
): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_MANIFESTS, 'readwrite');
    const store = tx.objectStore(STORE_MANIFESTS);
    const entry: OfflineManifestEntry<TReport, TStats> = {
      scopeKey,
      reports,
      stats,
      updatedAt: new Date().toISOString(),
    };
    await wrapRequest(store.put(entry));
  } catch (err) {
    console.warn('[reportsOfflineDb] saveManifestOffline warning:', err);
  }
}

/**
 * Reads the cached report list & stats for the current user scope from IndexedDB.
 */
export async function getManifestOffline<TReport = any, TStats = any>(
  scopeKey: string
): Promise<OfflineManifestEntry<TReport, TStats> | null> {
  const db = await openVaultDb();
  if (!db) return null;

  try {
    const tx = db.transaction(STORE_MANIFESTS, 'readonly');
    const store = tx.objectStore(STORE_MANIFESTS);
    const result = await wrapRequest<OfflineManifestEntry<TReport, TStats> | undefined>(
      store.get(scopeKey)
    );
    return result || null;
  } catch {
    return null;
  }
}

/**
 * Enforces the 150 MB LRU eviction cap on cached files before writing a new
 * report Blob. Least-recently-accessed entries are removed first until there
 * is room for `incomingBytes`.
 */
async function enforceLruCap(db: IDBDatabase, incomingBytes: number): Promise<void> {
  try {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    const store = tx.objectStore(STORE_FILES);
    const allFiles = await wrapRequest<OfflineFileEntry[]>(store.getAll());

    let totalBytes = allFiles.reduce((sum, item) => sum + (item.sizeBytes || 0), 0);
    if (totalBytes + incomingBytes <= MAX_OFFLINE_CACHE_BYTES) return;

    // Sort oldest accessed first so recently viewed reports stay cached offline
    const sorted = [...allFiles].sort(
      (a, b) => (a.lastAccessedAt || 0) - (b.lastAccessedAt || 0)
    );

    for (const candidate of sorted) {
      if (totalBytes + incomingBytes <= MAX_OFFLINE_CACHE_BYTES) break;
      await wrapRequest(store.delete(candidate.reportId));
      totalBytes -= candidate.sizeBytes || 0;
    }
  } catch (err) {
    console.warn('[reportsOfflineDb] LRU eviction warning:', err);
  }
}

/**
 * Caches a viewable report Blob (PDF or compressed image) in IndexedDB so it
 * can be opened, zoomed, printed, or downloaded with zero internet connection.
 */
export async function saveReportFileOffline(params: {
  reportId: string;
  scopeKey: string;
  mimeType: string;
  title: string;
  ext: string;
  blob: Blob;
}): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;

  try {
    const sizeBytes = params.blob.size;
    await enforceLruCap(db, sizeBytes);

    const now = Date.now();
    const entry: OfflineFileEntry = {
      reportId: params.reportId,
      scopeKey: params.scopeKey,
      mimeType: params.mimeType || params.blob.type || 'application/octet-stream',
      title: params.title,
      ext: params.ext || 'pdf',
      blob: params.blob,
      sizeBytes,
      savedAt: now,
      lastAccessedAt: now,
    };

    const tx = db.transaction(STORE_FILES, 'readwrite');
    await wrapRequest(tx.objectStore(STORE_FILES).put(entry));
  } catch (err) {
    console.warn('[reportsOfflineDb] saveReportFileOffline warning:', err);
  }
}

/**
 * Retrieves a cached report file Blob from IndexedDB and updates its
 * `lastAccessedAt` timestamp so frequently used reports stay pinned in LRU.
 */
export async function getReportFileOffline(
  reportId: string
): Promise<OfflineFileEntry | null> {
  const db = await openVaultDb();
  if (!db) return null;

  try {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    const store = tx.objectStore(STORE_FILES);
    const entry = await wrapRequest<OfflineFileEntry | undefined>(store.get(reportId));
    if (!entry) return null;

    // Touch lastAccessedAt asynchronously for accurate LRU ordering
    entry.lastAccessedAt = Date.now();
    store.put(entry);
    return entry;
  } catch {
    return null;
  }
}

/**
 * Returns the set of `reportId`s currently stored offline in IndexedDB.
 * Used to render the green `Offline Ready ✓` badge on each report card.
 */
export async function getCachedReportIds(scopeKey?: string): Promise<Set<string>> {
  const db = await openVaultDb();
  if (!db) return new Set();

  try {
    const tx = db.transaction(STORE_FILES, 'readonly');
    const store = tx.objectStore(STORE_FILES);
    const items = scopeKey
      ? await wrapRequest<OfflineFileEntry[]>(store.index('scopeKey').getAll(scopeKey))
      : await wrapRequest<OfflineFileEntry[]>(store.getAll());
    return new Set(items.map((item) => item.reportId));
  } catch {
    return new Set();
  }
}

/**
 * Deletes a single cached report file from IndexedDB (e.g. after deleting a report).
 */
export async function deleteReportFileOffline(reportId: string): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    await wrapRequest(tx.objectStore(STORE_FILES).delete(reportId));
  } catch (err) {
    console.warn('[reportsOfflineDb] deleteReportFileOffline warning:', err);
  }
}

/**
 * Removes any previously cached sample/mock report entries and file blobs
 * for a given user scope from IndexedDB so real logged-in users immediately
 * reflect only their genuine uploaded documents without manual cache clearing.
 */
export async function purgeSampleReportsOffline<TReport = any, TStats = any>(
  scopeKey: string,
  isSampleReport: (report: TReport) => boolean,
  recomputeStats?: (reports: TReport[]) => TStats
): Promise<{ reports: TReport[]; stats: TStats | null; purgedCount: number }> {
  const db = await openVaultDb();
  if (!db) return { reports: [], stats: null, purgedCount: 0 };

  let cleanedReports: TReport[] = [];
  let nextStats: TStats | null = null;
  let purgedCount = 0;

  try {
    const manifest = await getManifestOffline<TReport, TStats>(scopeKey);
    const removedIds = new Set<string>();

    if (manifest && Array.isArray(manifest.reports)) {
      const kept: TReport[] = [];
      for (const item of manifest.reports) {
        if (isSampleReport(item)) {
          purgedCount += 1;
          const id = (item as { id?: string })?.id;
          if (id) removedIds.add(id);
        } else {
          kept.push(item);
        }
      }
      cleanedReports = kept;
      nextStats =
        purgedCount > 0 && recomputeStats
          ? recomputeStats(kept)
          : manifest.stats ?? (recomputeStats ? recomputeStats(kept) : null);

      if (purgedCount > 0) {
        await saveManifestOffline(scopeKey, kept, nextStats);
      }
    }

    // Also scan cached file blobs for this scope to delete any lingering sample/mock/demo blobs
    const tx = db.transaction(STORE_FILES, 'readwrite');
    const filesStore = tx.objectStore(STORE_FILES);
    const scopedFiles = await wrapRequest<OfflineFileEntry[]>(
      filesStore.index('scopeKey').getAll(scopeKey)
    );

    for (const fileEntry of scopedFiles) {
      if (
        removedIds.has(fileEntry.reportId) ||
        /^(sample|mock|demo)[_-]/i.test(fileEntry.reportId)
      ) {
        await wrapRequest(filesStore.delete(fileEntry.reportId));
        if (!removedIds.has(fileEntry.reportId)) {
          purgedCount += 1;
        }
      }
    }
  } catch (err) {
    console.warn('[reportsOfflineDb] purgeSampleReportsOffline warning:', err);
  }

  return { reports: cleanedReports, stats: nextStats, purgedCount };
}

/**
 * Wipes EVERY cached manifest and medical report Blob from IndexedDB.
 * Called automatically on Logout in `AuthContext.tsx` so private family
 * medical records never remain on a shared device after signing out.
 */
export async function clearAllOfflineReports(): Promise<void> {
  try {
    const db = await openVaultDb();
    if (!db) return;
    const tx = db.transaction([STORE_MANIFESTS, STORE_FILES], 'readwrite');
    await Promise.all([
      wrapRequest(tx.objectStore(STORE_MANIFESTS).clear()),
      wrapRequest(tx.objectStore(STORE_FILES).clear()),
    ]);
  } catch (err) {
    console.warn('[reportsOfflineDb] clearAllOfflineReports warning:', err);
  }
}
