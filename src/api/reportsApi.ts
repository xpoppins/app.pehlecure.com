/**
 * =============================================================================
 * pehleCURE — Reports & Records Frontend API Client (Cloud R2 + Offline Vault)
 * =============================================================================
 *
 * WHAT THIS MODULE DOES:
 *   Coordinates all communication between the Reports UI (`/src/pages/Reports.tsx`),
 *   the encrypted Cloudflare R2 backend (`/api/reports`), and the local browser
 *   IndexedDB vault (`/src/utils/reportsOfflineDb.ts`).
 *
 * HOW ONLINE + OFFLINE FLOW WORKS END-TO-END:
 *   1. Listing (`listReports`):
 *      - Online with R2 configured -> fetches `/api/reports`, refreshes IndexedDB
 *        manifest cache, returns live cloud data (`source: 'cloud'`).
 *      - Offline / network unreachable -> reads immediately from IndexedDB
 *        manifest cache (`source: 'offline'`) so users still see all reports.
 *      - Server returns `503 STORAGE_NOT_CONFIGURED` or `404` (local preview
 *        without R2 keys yet) -> operates seamlessly in Local Device Vault mode
 *        using real IndexedDB persistence so uploading, compressing, viewing,
 *        and downloading all work immediately with zero errors.
 *   2. Uploading (`uploadReport`):
 *      - Sends the already-compressed File via `multipart/form-data` with the
 *        existing JWT Bearer token.
 *      - Immediately caches the compressed Blob into IndexedDB so the newly
 *        saved report is `Offline Ready ✓` from the very first second.
 *   3. Viewing & Downloading (`fetchReportFileBlob`):
 *      - Checks IndexedDB FIRST (<10ms offline instant open!).
 *      - If not cached yet, fetches `/api/reports/:id/file`, stores the Blob
 *        into IndexedDB for future offline access, and returns it to the viewer.
 */

import { Member } from '../types';
import {
  deleteReportFileOffline,
  getCachedReportIds,
  getManifestOffline,
  getReportFileOffline,
  purgeSampleReportsOffline,
  saveManifestOffline,
  saveReportFileOffline,
} from '../utils/reportsOfflineDb';

export type ReportCategory = 'prescription' | 'lab_report' | 'doctor_pdf';

export interface ReportRecord {
  id: string;
  familyId: string;
  memberId: string;
  memberName: string;
  title: string;
  category: ReportCategory;
  labOrDoctor: string;
  highlightTag: string;
  reportDate: string;
  mimeType: string;
  ext: string;
  originalSizeBytes: number;
  sizeBytes: number;
  storedBytes: number;
  savedPercent: number;
  uploadedBy: string;
  createdAt: string;
  /** Optional local flag indicating a seeded demo sample */
  isSample?: boolean;
}

export interface VaultStats {
  totalCount: number;
  prescriptionCount: number;
  labReportCount: number;
  doctorPdfCount: number;
  usedBytes: number;
  originalBytesTotal: number;
  quotaBytes: number;
}

export interface ListReportsResult {
  reports: ReportRecord[];
  stats: VaultStats;
  source: 'cloud' | 'offline' | 'local_vault';
  storageNotice?: string;
  syncError?: boolean;
}

const SAMPLE_TITLES = new Set([
  'complete blood count & hba1c',
  'hypertension follow-up rx',
  'lipid profile & thyroid panel',
]);

const SAMPLE_LABS = new Set([
  'dr. lal pathlabs',
  'dr. anjali mehta',
  'thyrocare diagnostics',
]);

/**
 * Identifies seeded sample/mock report records so they are automatically purged
 * from IndexedDB/local caches for real authenticated users.
 * Real cloud reports (`rep_...`) are never falsely flagged.
 */
export function isSampleOrMockReport(report: Partial<ReportRecord> | null | undefined): boolean {
  if (!report) return false;
  if (report.isSample === true) return true;

  const id = String(report.id || '').trim();
  if (/^(sample|mock|demo)[_-]/i.test(id)) return true;

  // Guard against legacy cached sample entries that lack a real cloud report ID
  if (!id.startsWith('rep_')) {
    const title = String(report.title || '').trim().toLowerCase();
    const lab = String(report.labOrDoctor || '').trim().toLowerCase();
    if (SAMPLE_TITLES.has(title) && (!lab || SAMPLE_LABS.has(lab))) {
      return true;
    }
  }

  return false;
}

const API_URL = import.meta.env.VITE_API_URL || '/api';
const TOKEN_STORAGE_KEY = 'hn_jwt_token_v5';
// === [FUTURE SCOPE: CLOUDFLARE R2 START] ===
// const FAMILY_QUOTA_BYTES = 500 * 1024 * 1024; // 500 MB per family (Cloudflare R2 10 GB free tier)
// === [FUTURE SCOPE: CLOUDFLARE R2 END] ===
const FAMILY_QUOTA_BYTES = 50 * 1024 * 1024; // 50 MB default per family (Supabase Storage 1 GB free tier)

/**
 * Reads the current user's JWT token from localStorage (same key as apiClient.ts).
 */
function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Computes VaultStats from any list of reports (used in Offline & Local Vault modes).
 */
export function computeLocalVaultStats(reports: ReportRecord[]): VaultStats {
  const usedBytes = reports.reduce((sum, r) => sum + (r.storedBytes || r.sizeBytes || 0), 0);
  const originalBytesTotal = reports.reduce(
    (sum, r) => sum + (r.originalSizeBytes || r.sizeBytes || 0),
    0
  );
  return {
    totalCount: reports.length,
    prescriptionCount: reports.filter((r) => r.category === 'prescription').length,
    labReportCount: reports.filter((r) => r.category === 'lab_report').length,
    doctorPdfCount: reports.filter((r) => r.category === 'doctor_pdf').length,
    usedBytes,
    originalBytesTotal,
    quotaBytes: FAMILY_QUOTA_BYTES,
  };
}

/**
 * Renders a realistic, crisp high-resolution medical document preview image
 * onto an offscreen canvas for the initial local-preview sample reports so
 * users can immediately test View, Zoom, Rotate, Print, and Download.
 */
async function generateSampleDocumentBlob(report: ReportRecord): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 1320;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return new Blob([`${report.title}\n${report.labOrDoctor}\n${report.reportDate}`], {
      type: 'text/plain',
    });
  }

  // Crisp paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top medical teal accent bar
  const isRx = report.category === 'prescription';
  ctx.fillStyle = isRx ? '#FF6B2B' : '#0D9488';
  ctx.fillRect(0, 0, canvas.width, 16);

  // Header box
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(48, 48, 904, 156);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, 904, 156);

  ctx.fillStyle = '#0E1B2C';
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.fillText(report.labOrDoctor || 'pehleCURE Clinical Partner', 76, 108);

  ctx.fillStyle = '#475569';
  ctx.font = '600 21px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    isRx ? 'OUTPATIENT CLINICAL PRESCRIPTION (Rx)' : 'ACCREDITED DIAGNOSTIC LABORATORY REPORT',
    76,
    148
  );

  ctx.fillStyle = isRx ? '#EA580C' : '#0D9488';
  ctx.font = 'bold 19px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Encrypted Family Vault • ${report.reportDate}`, 76, 182);

  // Patient metadata bar
  ctx.fillStyle = '#0E1B2C';
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Patient: ${report.memberName}`, 56, 260);
  ctx.fillStyle = '#64748B';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Document: ${report.title}`, 56, 298);

  if (report.highlightTag) {
    ctx.fillStyle = '#E6F7F5';
    ctx.fillRect(56, 322, 340, 44);
    ctx.fillStyle = '#0F766E';
    ctx.font = 'bold 21px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Key Highlight: ${report.highlightTag}`, 74, 352);
  }

  // Divider line
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, 396);
  ctx.lineTo(952, 396);
  ctx.stroke();

  // Document body rows
  const rows = isRx
    ? [
        ['1. Tab. Telma 40 mg (Telmisartan)', '1-0-0 (After Breakfast)', '30 Days'],
        ['2. Tab. Amlong 5 mg (Amlodipine)', '0-0-1 (After Dinner)', '30 Days'],
        ['3. Tab. Ecosprin 75 mg (Aspirin)', '0-1-0 (After Lunch)', '30 Days'],
        ['Advice', 'Low-sodium diet, 20-min walk, log BP twice daily', 'Review 4 wks'],
      ]
    : report.title.toLowerCase().includes('lipid')
    ? [
        ['Total Cholesterol', '184 mg/dL', 'Desirable < 200'],
        ['LDL Cholesterol (Direct)', '112 mg/dL', 'Optimal < 100'],
        ['HDL Cholesterol', '49 mg/dL', 'Normal > 40'],
        ['Triglycerides', '136 mg/dL', 'Normal < 150'],
        ['TSH (Thyroid Stimulating)', '2.8 uIU/mL', '0.4 - 4.2'],
      ]
    : [
        ['HbA1c (Glycated Hemoglobin)', '6.4 %', 'Target < 6.5 %'],
        ['Fasting Plasma Glucose', '114 mg/dL', '70 - 100'],
        ['Hemoglobin (Hb)', '13.8 g/dL', '13.0 - 17.0'],
        ['Total WBC Count', '7,200 /cumm', '4,000 - 11,000'],
        ['Platelet Count', '2.45 Lakh/cumm', '1.5 - 4.5'],
      ];

  // Table header
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(48, 424, 904, 54);
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(isRx ? 'MEDICINE / SALT' : 'PARAMETER', 68, 458);
  ctx.fillText(isRx ? 'DOSAGE TIMING' : 'OBSERVED VALUE', 480, 458);
  ctx.fillText(isRx ? 'DURATION' : 'REFERENCE', 745, 458);

  rows.forEach((row, idx) => {
    const y = 516 + idx * 78;
    if (idx % 2 === 1) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(48, y - 34, 904, 68);
    }
    ctx.fillStyle = '#0E1B2C';
    ctx.font = 'bold 21px system-ui, -apple-system, sans-serif';
    ctx.fillText(row[0], 68, y + 6);
    ctx.fillStyle = idx === 0 ? '#0D9488' : '#1E293B';
    ctx.font = idx === 0 ? 'bold 22px system-ui, -apple-system, sans-serif' : '600 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(row[1], 480, y + 6);
    ctx.fillStyle = '#64748B';
    ctx.font = '500 19px system-ui, -apple-system, sans-serif';
    ctx.fillText(row[2], 745, y + 6);
  });

  // Clinical footer note
  ctx.fillStyle = '#F0FDFA';
  ctx.fillRect(48, 1140, 904, 120);
  ctx.strokeStyle = '#99F6E4';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 1140, 904, 120);

  ctx.fillStyle = '#0F766E';
  ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('pehleCURE Family Health Vault — Offline & Clinic Ready', 76, 1188);
  ctx.fillStyle = '#475569';
  ctx.font = '500 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    'Sample vault document for preview. Upload your real lab PDFs or Rx photos anytime.',
    76,
    1226
  );

  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob || new Blob(['Sample Report'], { type: 'text/plain' })),
      'image/webp',
      0.84
    );
  });
}

/**
 * Builds 3 clean sample reports mapped to the logged-in family's real members
 * when running in Local Preview / Demo Vault mode for the first time.
 */
function buildInitialSampleReports(
  familyId: string,
  members: Member[],
  isManager: boolean,
  ownMemberId?: string
): ReportRecord[] {
  const findMember = (preferredNames: string[], fallbackIdx: number): Member | null => {
    if (!isManager) {
      return members.find((m) => m.id === ownMemberId) || members[0] || null;
    }
    const lower = preferredNames.map((n) => n.toLowerCase());
    const match = members.find(
      (m) =>
        lower.some((kw) => m.name.toLowerCase().includes(kw)) ||
        lower.some((kw) => (m.relation || '').toLowerCase().includes(kw))
    );
    return match || members[fallbackIdx % Math.max(1, members.length)] || null;
  };

  const papa = findMember(['papa', 'dada', 'father', 'suresh'], 1);
  const mummy = findMember(['mummy', 'dadi', 'mother', 'sunita'], 2);
  const rakesh = findMember(['rakesh', 'self', 'me'], 0);

  const now = Date.now();
  const samples: ReportRecord[] = [
    {
      id: 'sample_cbc_hba1c',
      familyId,
      memberId: papa?.id || ownMemberId || 'mem_papa',
      memberName: papa?.name || 'Papa',
      title: 'Complete Blood Count & HbA1c',
      category: 'lab_report',
      labOrDoctor: 'Dr. Lal PathLabs',
      highlightTag: 'HbA1c 6.4%',
      reportDate: '2026-04-12',
      mimeType: 'image/webp',
      ext: 'webp',
      originalSizeBytes: 1280 * 1024,
      sizeBytes: 312 * 1024,
      storedBytes: 312 * 1024,
      savedPercent: 76,
      uploadedBy: 'Family Manager',
      createdAt: new Date(now - 2 * 86400000).toISOString(),
      isSample: true,
    },
    {
      id: 'sample_htn_rx',
      familyId,
      memberId: mummy?.id || ownMemberId || 'mem_mummy',
      memberName: mummy?.name || 'Mummy',
      title: 'Hypertension Follow-up Rx',
      category: 'prescription',
      labOrDoctor: 'Dr. Anjali Mehta',
      highlightTag: 'Telma 40mg OD',
      reportDate: '2026-04-06',
      mimeType: 'image/webp',
      ext: 'webp',
      originalSizeBytes: 2450 * 1024,
      sizeBytes: 384 * 1024,
      storedBytes: 384 * 1024,
      savedPercent: 84,
      uploadedBy: 'Family Manager',
      createdAt: new Date(now - 6 * 86400000).toISOString(),
      isSample: true,
    },
    {
      id: 'sample_lipid_thyroid',
      familyId,
      memberId: rakesh?.id || ownMemberId || 'mem_self',
      memberName: rakesh?.name || 'Rakesh',
      title: 'Lipid Profile & Thyroid Panel',
      category: 'lab_report',
      labOrDoctor: 'Thyrocare Diagnostics',
      highlightTag: 'LDL 112 mg/dL',
      reportDate: '2026-03-28',
      mimeType: 'image/webp',
      ext: 'webp',
      originalSizeBytes: 980 * 1024,
      sizeBytes: 268 * 1024,
      storedBytes: 268 * 1024,
      savedPercent: 73,
      uploadedBy: 'Family Manager',
      createdAt: new Date(now - 14 * 86400000).toISOString(),
      isSample: true,
    },
  ];

  // For normal members, ensure strictly only their own reports appear
  if (!isManager && ownMemberId) {
    return samples.map((s) => ({
      ...s,
      memberId: ownMemberId,
      memberName: rakesh?.name || 'Me',
    }));
  }

  return samples;
}

/**
 * Fetches reports from the encrypted cloud vault when online, with clean offline
 * reading from IndexedDB. For real authenticated users (`!isDemoMode`), sample
 * reports are NEVER injected and any previously cached mock entries are purged.
 */
export async function listReports(params: {
  scopeKey: string;
  familyId: string;
  members: Member[];
  isManager: boolean;
  ownMemberId?: string;
  isDemoMode?: boolean;
}): Promise<ListReportsResult> {
  const { scopeKey, familyId, members, isManager, ownMemberId, isDemoMode = false } = params;

  // Always purge any previously cached sample/mock entries for real users
  if (!isDemoMode) {
    await purgeSampleReportsOffline<ReportRecord, VaultStats>(
      scopeKey,
      isSampleOrMockReport,
      computeLocalVaultStats
    );
  }

  const readCleanCachedReports = async (): Promise<{
    reports: ReportRecord[];
    stats: VaultStats;
  } | null> => {
    const cached = await getManifestOffline<ReportRecord, VaultStats>(scopeKey);
    if (!cached) return null;
    const rawReports = Array.isArray(cached.reports) ? cached.reports : [];
    const reports = isDemoMode ? rawReports : rawReports.filter((r) => !isSampleOrMockReport(r));
    const stats =
      !isDemoMode && reports.length !== rawReports.length
        ? computeLocalVaultStats(reports)
        : cached.stats || computeLocalVaultStats(reports);
    return { reports, stats };
  };

  // Step 1: If browser is definitely offline, serve straight from IndexedDB
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const cached = await readCleanCachedReports();
    const reports = cached?.reports || [];
    return {
      reports,
      stats: cached?.stats || computeLocalVaultStats(reports),
      source: 'offline',
    };
  }

  // Step 2: Attempt live fetch from `/api/reports`
  try {
    const token = getAuthToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${API_URL}/reports`, { headers });

    if (res.ok) {
      const data = await res.json();
      const incoming: ReportRecord[] = Array.isArray(data.reports) ? data.reports : [];
      const reports = isDemoMode ? incoming : incoming.filter((r) => !isSampleOrMockReport(r));
      const stats: VaultStats =
        reports.length === incoming.length && data.stats
          ? data.stats
          : computeLocalVaultStats(reports);
      // Persist latest cloud manifest in IndexedDB for instant offline access
      await saveManifestOffline(scopeKey, reports, stats);
      return { reports, stats, source: 'cloud', syncError: false };
    }

    // Cloud storage not configured (503) or local preview without `/api/reports` (404)
    if (res.status === 503 || res.status === 404) {
      const cached = await readCleanCachedReports();

      // Strictly gate sample seeding behind Demo Mode ONLY — never for real users
      if (isDemoMode) {
        if (cached && cached.reports.length > 0) {
          return {
            reports: cached.reports,
            stats: cached.stats,
            source: 'local_vault',
          };
        }

        const samples = buildInitialSampleReports(familyId, members, isManager, ownMemberId);
        const sampleStats = computeLocalVaultStats(samples);
        await saveManifestOffline(scopeKey, samples, sampleStats);

        for (const sample of samples) {
          const blob = await generateSampleDocumentBlob(sample);
          await saveReportFileOffline({
            reportId: sample.id,
            scopeKey,
            mimeType: sample.mimeType,
            title: sample.title,
            ext: sample.ext,
            blob,
          });
        }

        return {
          reports: samples,
          stats: sampleStats,
          source: 'local_vault',
        };
      }

      // Real user: return ONLY real locally-saved items (`[]` if none) + surface calm retry banner
      const realReports = cached?.reports || [];
      return {
        reports: realReports,
        stats: computeLocalVaultStats(realReports),
        source: 'local_vault',
        syncError: true,
      };
    }

    // Other server errors -> keep real cached user items only (`[]` if none) and flag retry
    const cached = await readCleanCachedReports();
    const realReports = cached?.reports || [];
    return {
      reports: realReports,
      stats: computeLocalVaultStats(realReports),
      source: 'offline',
      syncError: true,
    };
  } catch {
    const cached = await readCleanCachedReports();
    const realReports = cached?.reports || [];
    return {
      reports: realReports,
      stats: computeLocalVaultStats(realReports),
      source: 'offline',
      syncError: true,
    };
  }
}

/**
 * Uploads a browser-compressed report file to `/api/reports` (or saves directly
 * to the Local Device Vault if R2 isn't configured yet), and immediately caches
 * the Blob in IndexedDB so the file is `Offline Ready ✓` right away.
 */
export async function uploadReport(params: {
  file: File;
  originalSizeBytes: number;
  savedPercent: number;
  memberId: string;
  memberName: string;
  familyId: string;
  title: string;
  category: ReportCategory;
  labOrDoctor: string;
  highlightTag: string;
  reportDate: string;
  uploadedBy: string;
  scopeKey: string;
}): Promise<{ report: ReportRecord; stats: VaultStats; source: 'cloud' | 'local_vault' }> {
  const {
    file,
    originalSizeBytes,
    savedPercent,
    memberId,
    memberName,
    familyId,
    title,
    category,
    labOrDoctor,
    highlightTag,
    reportDate,
    uploadedBy,
    scopeKey,
  } = params;

  const ext =
    file.type === 'application/pdf'
      ? 'pdf'
      : file.type === 'image/webp'
      ? 'webp'
      : file.type === 'image/png'
      ? 'png'
      : 'jpg';

  const saveLocally = async () => {
    const id = `loc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const newRecord: ReportRecord = {
      id,
      familyId,
      memberId,
      memberName,
      title: title.trim(),
      category,
      labOrDoctor: labOrDoctor.trim(),
      highlightTag: highlightTag.trim(),
      reportDate,
      mimeType: file.type || (ext === 'pdf' ? 'application/pdf' : 'image/webp'),
      ext,
      originalSizeBytes,
      sizeBytes: file.size,
      storedBytes: file.size,
      savedPercent,
      uploadedBy,
      createdAt: new Date().toISOString(),
    };

    // Persist file Blob and updated manifest in IndexedDB
    await saveReportFileOffline({
      reportId: id,
      scopeKey,
      mimeType: newRecord.mimeType,
      title: newRecord.title,
      ext: newRecord.ext,
      blob: file,
    });

    const existing = await getManifestOffline<ReportRecord, VaultStats>(scopeKey);
    const updatedReports = [newRecord, ...(existing?.reports || [])];
    const updatedStats = computeLocalVaultStats(updatedReports);
    await saveManifestOffline(scopeKey, updatedReports, updatedStats);

    return { report: newRecord, stats: updatedStats, source: 'local_vault' as const };
  };

  // If offline right now, save directly into IndexedDB vault so nothing is lost
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return saveLocally();
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('memberId', memberId);
  formData.append('title', title.trim());
  formData.append('category', category);
  formData.append('labOrDoctor', labOrDoctor.trim());
  formData.append('highlightTag', highlightTag.trim());
  formData.append('reportDate', reportDate);
  formData.append('originalSizeBytes', String(originalSizeBytes));

  const token = getAuthToken();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}/reports`, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (res.status === 503 || res.status === 404) {
    return saveLocally();
  }

  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({}));
    throw new Error(errPayload.message || 'Failed to upload report.');
  }

  const data = await res.json();
  const report: ReportRecord = data.report;
  const stats: VaultStats = data.stats;

  // Immediately cache the compressed file Blob into IndexedDB for instant offline viewing
  await saveReportFileOffline({
    reportId: report.id,
    scopeKey,
    mimeType: report.mimeType,
    title: report.title,
    ext: report.ext,
    blob: file,
  });

  const existing = await getManifestOffline<ReportRecord, VaultStats>(scopeKey);
  const updatedReports = [
    report,
    ...(existing?.reports || []).filter(
      (r) => r.id !== report.id && !isSampleOrMockReport(r)
    ),
  ];
  await saveManifestOffline(scopeKey, updatedReports, stats);

  return { report, stats, source: 'cloud' };
}

/**
 * Retrieves a viewable/downloadable `Blob` for a report.
 * Always checks the local IndexedDB Offline Vault FIRST so viewing and
 * downloading work instantaneously even with zero internet connection.
 */
export async function fetchReportFileBlob(
  report: ReportRecord,
  scopeKey: string,
  options: { download?: boolean; forceNetwork?: boolean } = {}
): Promise<{ blob: Blob; mimeType: string; fromOffline: boolean }> {
  // Step 1: Check IndexedDB offline vault first
  if (!options.forceNetwork) {
    const offlineHit = await getReportFileOffline(report.id);
    if (offlineHit?.blob) {
      return {
        blob: offlineHit.blob,
        mimeType: offlineHit.mimeType || report.mimeType,
        fromOffline: true,
      };
    }
  }

  // Step 2: If this is a sample report without a cached blob yet, synthesize it
  if (report.isSample) {
    const blob = await generateSampleDocumentBlob(report);
    await saveReportFileOffline({
      reportId: report.id,
      scopeKey,
      mimeType: report.mimeType,
      title: report.title,
      ext: report.ext,
      blob,
    });
    return { blob, mimeType: report.mimeType, fromOffline: true };
  }

  // Step 3: If offline and not cached, give a clear plain-language message
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error(
      'You are offline and this report was not synced to this device yet. Connect once and tap "Save Offline".'
    );
  }

  // Step 4: Fetch decrypted file stream from Cloudflare R2 via backend
  const token = getAuthToken();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const query = options.download ? '?download=1' : '';
  const res = await fetch(`${API_URL}/reports/${encodeURIComponent(report.id)}/file${query}`, {
    headers,
  });

  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({}));
    throw new Error(errPayload.message || 'Could not load report file.');
  }

  const blob = await res.blob();
  const mimeType = res.headers.get('Content-Type') || report.mimeType || blob.type;

  // Cache into IndexedDB so next open works completely offline
  await saveReportFileOffline({
    reportId: report.id,
    scopeKey,
    mimeType,
    title: report.title,
    ext: report.ext,
    blob,
  });

  return { blob, mimeType, fromOffline: false };
}

/**
 * Deletes a report from both the cloud R2 vault (when online/configured) AND
 * the local IndexedDB offline vault.
 */
export async function deleteReport(
  reportId: string,
  scopeKey: string,
  isCloudSource: boolean
): Promise<{ stats: VaultStats }> {
  let cloudStats: VaultStats | null = null;

  if (isCloudSource && !reportId.startsWith('loc_') && !reportId.startsWith('sample_')) {
    const token = getAuthToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${API_URL}/reports/${encodeURIComponent(reportId)}`, {
      method: 'DELETE',
      headers,
    });

    if (!res.ok && res.status !== 404 && res.status !== 503) {
      const errPayload = await res.json().catch(() => ({}));
      throw new Error(errPayload.message || 'Could not delete report.');
    }

    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.stats) cloudStats = data.stats;
    }
  }

  // Remove cached file & update local manifest in IndexedDB
  await deleteReportFileOffline(reportId);
  const existing = await getManifestOffline<ReportRecord, VaultStats>(scopeKey);
  const remaining = (existing?.reports || []).filter((r) => r.id !== reportId);
  const stats = cloudStats || computeLocalVaultStats(remaining);
  await saveManifestOffline(scopeKey, remaining, stats);

  return { stats };
}

/**
 * Syncs all uncached reports for the current user into IndexedDB so every
 * document is available offline before visiting a clinic or hospital.
 */
export async function syncAllReportsOffline(
  reports: ReportRecord[],
  scopeKey: string,
  onProgress?: (syncedCount: number, totalCount: number) => void
): Promise<Set<string>> {
  const alreadyCached = await getCachedReportIds(scopeKey);
  let completed = 0;

  for (const report of reports) {
    if (!alreadyCached.has(report.id)) {
      try {
        await fetchReportFileBlob(report, scopeKey);
        alreadyCached.add(report.id);
      } catch (err) {
        console.warn('[reportsApi] Sync skipped for report:', report.id, err);
      }
    }
    completed += 1;
    onProgress?.(completed, reports.length);
  }

  return new Set(alreadyCached);
}
