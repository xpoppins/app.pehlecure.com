import { Family, Medicine, Member, Reading, User } from '../types';

const BOOT_CACHE_KEY = 'pehlecure_boot_cache_v1';
const CACHE_VERSION = 1;
const MAX_CACHE_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_VITALS_PER_MEMBER = 10;
const MAX_MEDS_PER_MEMBER = 15;

export function getCurrentAppVersion(): string {
  return typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
}

export interface BootCacheSnapshot {
  version: number;
  appVersion?: string;
  cachedAt: number;
  tokenSig: string;
  user: User;
  family: Family | null;
  selectedMemberId?: string;
  members: Member[];
  latestVitalsByMember: Record<string, Reading[]>;
  activeMedsByMember: Record<string, Medicine[]>;
  unreadAlertsCount: number;
}

/**
 * Returns true when the cached boot snapshot was written by an older deployed build.
 * Callers keep the user signed in and hydrated while triggering an immediate background API refresh.
 */
export function isBootCacheVersionStale(snapshot: BootCacheSnapshot | null): boolean {
  if (!snapshot) return false;
  return snapshot.appVersion !== getCurrentAppVersion();
}

function getTokenSignature(token: string | null | undefined): string {
  if (!token || token.length < 8) return '';
  return token.slice(-12);
}

function sanitizeAvatar(url?: string): string | undefined {
  if (!url) return undefined;
  // Never store large base64 data URIs inside the tiny boot cache
  if (url.startsWith('data:') || url.length > 300) return undefined;
  return url;
}

function compactUser(u: User): User {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    familyId: u.familyId,
    memberId: u.memberId,
    avatarUrl: sanitizeAvatar(u.avatarUrl),
    onboardingCompleted: u.onboardingCompleted,
  };
}

function compactMember(m: Member): Member {
  return {
    id: m.id,
    familyId: m.familyId,
    userUid: m.userUid,
    userId: m.userId,
    name: m.name,
    relation: m.relation,
    gender: m.gender,
    dob: m.dob,
    heightCm: m.heightCm,
    conditions: Array.isArray(m.conditions) ? m.conditions.slice(0, 8) : [],
    hasLogin: m.hasLogin,
    avatarUrl: sanitizeAvatar(m.avatarUrl),
    emergencyContact: m.emergencyContact
      ? {
          name: m.emergencyContact.name,
          phone: m.emergencyContact.phone,
          relation: m.emergencyContact.relation,
        }
      : undefined,
  };
}

function compactReading(r: Reading): Reading {
  return {
    id: r.id,
    memberId: r.memberId,
    familyId: r.familyId,
    type: r.type,
    systolic: r.systolic,
    diastolic: r.diastolic,
    pulse: r.pulse,
    sugar: r.sugar,
    sugarContext: r.sugarContext,
    weightKg: r.weightKg,
    status: r.status,
    statusText: r.statusText,
    takenAt: r.takenAt,
  };
}

function compactMedicine(med: Medicine): Medicine {
  return {
    id: med.id,
    familyId: med.familyId,
    memberId: med.memberId,
    name: med.name,
    dose: med.dose,
    times: Array.isArray(med.times) ? med.times.slice(0, 4) : [],
    days: Array.isArray(med.days) ? med.days.slice(0, 7) : [],
    instructions: med.instructions,
    condition: med.condition,
    takenToday: med.takenToday,
  };
}

/**
 * Reads and validates the minute boot cache for instant 0ms PWA hydration.
 * Automatically rejects corrupted, expired (> 7 days), or token-mismatched caches.
 */
export function readBootCache(token: string | null | undefined): BootCacheSnapshot | null {
  try {
    const sig = getTokenSignature(token);
    if (!sig) return null;

    const raw = localStorage.getItem(BOOT_CACHE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<BootCacheSnapshot>;
    if (
      !parsed ||
      parsed.version !== CACHE_VERSION ||
      parsed.tokenSig !== sig ||
      !parsed.user ||
      !parsed.user.id ||
      typeof parsed.cachedAt !== 'number'
    ) {
      return null;
    }

    if (Date.now() - parsed.cachedAt > MAX_CACHE_AGE_MS) {
      clearBootCache();
      return null;
    }

    return {
      version: CACHE_VERSION,
      appVersion: typeof parsed.appVersion === 'string' ? parsed.appVersion : undefined,
      cachedAt: parsed.cachedAt,
      tokenSig: parsed.tokenSig,
      user: parsed.user,
      family: parsed.family || null,
      selectedMemberId: parsed.selectedMemberId,
      members: Array.isArray(parsed.members) ? parsed.members : [],
      latestVitalsByMember: parsed.latestVitalsByMember || {},
      activeMedsByMember: parsed.activeMedsByMember || {},
      unreadAlertsCount: typeof parsed.unreadAlertsCount === 'number' ? parsed.unreadAlertsCount : 0,
    };
  } catch {
    return null;
  }
}

export interface BootCachePatch {
  user?: User;
  family?: Family | null;
  selectedMemberId?: string;
  members?: Member[];
  latestVitalsForMember?: { memberId: string; readings: Reading[] };
  activeMedsForMember?: { memberId: string; medicines: Medicine[] };
  unreadAlertsCount?: number;
}

/**
 * Safely merges minute summary updates into the local boot cache (~30-50 KB cap).
 * Wrapped in try/catch so storage quota restrictions never crash the app.
 */
export function writeBootCache(token: string | null | undefined, patch: BootCachePatch): void {
  try {
    const sig = getTokenSignature(token);
    if (!sig) return;

    const existing = readBootCache(token);
    const nextUser = patch.user ? compactUser(patch.user) : existing?.user;
    if (!nextUser) return;

    const nextVitals: Record<string, Reading[]> = {
      ...(existing?.latestVitalsByMember || {}),
    };
    if (patch.latestVitalsForMember) {
      const { memberId, readings } = patch.latestVitalsForMember;
      nextVitals[memberId] = [...readings]
        .sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime())
        .slice(0, MAX_VITALS_PER_MEMBER)
        .map(compactReading);
    }

    const nextMeds: Record<string, Medicine[]> = {
      ...(existing?.activeMedsByMember || {}),
    };
    if (patch.activeMedsForMember) {
      const { memberId, medicines } = patch.activeMedsForMember;
      nextMeds[memberId] = medicines.slice(0, MAX_MEDS_PER_MEMBER).map(compactMedicine);
    }

    const snapshot: BootCacheSnapshot = {
      version: CACHE_VERSION,
      appVersion: getCurrentAppVersion(),
      cachedAt: Date.now(),
      tokenSig: sig,
      user: nextUser,
      family: patch.family !== undefined ? patch.family : existing?.family || null,
      selectedMemberId:
        patch.selectedMemberId !== undefined ? patch.selectedMemberId : existing?.selectedMemberId,
      members: patch.members ? patch.members.map(compactMember) : existing?.members || [],
      latestVitalsByMember: nextVitals,
      activeMedsByMember: nextMeds,
      unreadAlertsCount:
        typeof patch.unreadAlertsCount === 'number'
          ? patch.unreadAlertsCount
          : existing?.unreadAlertsCount || 0,
    };

    localStorage.setItem(BOOT_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Never throw on quota/private-browsing errors
  }
}

export function clearBootCache(): void {
  try {
    localStorage.removeItem(BOOT_CACHE_KEY);
  } catch {
    // Ignore
  }
}
