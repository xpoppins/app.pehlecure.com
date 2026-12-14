/**
 * =============================================================================
 * pehleCURE — Reports & Records Page (Encrypted Family Health Vault)
 * =============================================================================
 *
 * CLEAN APPLE HEALTH LAYOUT ARCHITECTURE:
 *   1. Page Header: `Reports & Records` + right-side `Export 30-Day PDF` and
 *      orange `+ Upload Report` button (normal members see an inline
 *      "Your Personal Vault" badge instead of the family switcher).
 *   2. Single Unified Family Context Bar (Managers only — ZERO duplication):
 *      `Viewing Vault for:` with illustrated avatar pills (`All Family (N)` +
 *      each family member). Selecting a member scopes stats, reports, AND
 *      pre-fills `UploadReportModal` automatically.
 *   3. Calm 2-Column Middle Bento (`lg:grid-cols-12 gap-5`):
 *      - Left (8 cols): Clean horizontal dropzone (`Browse File` + `Camera`)
 *        with zero competing inputs or switches.
 *      - Right (4 cols): `Vault & Offline Status` with 3 inset stat boxes,
 *        Cloudflare R2 storage bar, and `X/Y Cached Offline ✓` + `Sync All`.
 *   4. Bottom Full-Width `Saved Prescriptions & Lab Reports` Card:
 *      - True Apple Segmented Control (`All | Prescriptions | Lab Reports | Doctor PDFs`)
 *        directly beside the rounded search bar.
 *      - Dedicated Doctor Summary PDF timeframe generator (`7D / 15D / 30D / 90D`)
 *        inside `Doctor PDFs`.
 *      - Crisp 3-column report cards with miniature vertical preview, category
 *        pill, two-line illustrated member attribution row, highlight + offline
 *        status chips, and clean `View | Download | Share | Delete` footer.
 */

import {
  Camera,
  Check,
  CheckCircle2,
  CloudDownload,
  Download,
  Eye,
  FileDown,
  FileText,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  UploadCloud,
  WifiOff,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  computeLocalVaultStats,
  deleteReport,
  fetchReportFileBlob,
  listReports,
  ReportCategory,
  ReportRecord,
  syncAllReportsOffline,
  VaultStats,
} from '../api/reportsApi';
import { MemberAvatar } from '../components/MemberAvatar';
import { ReportViewerModal } from '../components/ReportViewerModal';
import { ShareDoctorReport } from '../components/ShareDoctorReport';
import { TopHeader } from '../components/TopHeader';
import { UploadReportModal } from '../components/UploadReportModal';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import { Medicine, Member, Reading } from '../types';
import { formatBytes } from '../utils/fileCompressor';
import {
  buildOfflineScopeKey,
  getCachedReportIds,
  getReportFileOffline,
} from '../utils/reportsOfflineDb';

type FilterTab = 'all' | ReportCategory;
type DoctorPdfRange = '7' | '15' | '30' | '90';

/**
 * Miniature vertical document preview rendered in the top-left of each saved
 * report card. Loads cached image thumbnails from IndexedDB with strict Blob
 * URL cleanup on unmount, and renders a crisp document-sheet preview for PDFs.
 */
const MiniDocumentPreview: React.FC<{
  report: ReportRecord;
  isOfflineCached: boolean;
}> = ({ report, isOfflineCached }) => {
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const isImage = report.mimeType.startsWith('image/');

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    if (isImage && isOfflineCached) {
      getReportFileOffline(report.id).then((entry) => {
        if (!active || !entry?.blob) return;
        createdUrl = URL.createObjectURL(entry.blob);
        setThumbUrl(createdUrl);
      });
    } else {
      setThumbUrl(null);
    }

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [report.id, isImage, isOfflineCached]);

  if (thumbUrl) {
    return (
      <div className="w-16 h-20 rounded-xl border border-slate-200/90 dark:border-neutral-800 bg-white overflow-hidden shadow-2xs shrink-0">
        <img
          src={thumbUrl}
          alt={report.title}
          className="w-full h-full object-cover object-top transition-transform duration-200 group-hover:scale-105"
        />
      </div>
    );
  }

  const isRx = report.category === 'prescription';
  return (
    <div className="w-16 h-20 rounded-xl border border-slate-200/90 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 p-2 flex flex-col justify-between shadow-2xs shrink-0">
      <div className="flex items-center justify-between">
        <span
          className={`text-[10px] font-extrabold tracking-tight ${
            isRx
              ? 'text-sky-600 dark:text-sky-400'
              : 'text-teal-600 dark:text-teal-400'
          }`}
        >
          {isRx ? 'Rx' : (report.ext || 'PDF').toUpperCase()}
        </span>
        <span
          className={`w-2 h-2 rounded-full ${
            isRx ? 'bg-sky-500/70' : 'bg-teal-500/70'
          }`}
        />
      </div>
      <div className="space-y-1.5 my-auto">
        <div className="h-1 rounded-full bg-slate-300 dark:bg-neutral-700 w-full" />
        <div className="h-1 rounded-full bg-slate-300 dark:bg-neutral-700 w-4/5" />
        <div className="h-1 rounded-full bg-slate-200 dark:bg-neutral-800 w-3/5" />
      </div>
      <div className="h-1 rounded-full bg-teal-500/40 w-1/2 self-end" />
    </div>
  );
};

/**
 * Formats ISO dates (`2026-04-12`) cleanly as `12 Apr` (or `12 Apr 2025` if
 * from a previous year) for compact Apple Health card metadata.
 */
function formatShortReportDate(isoDate: string): string {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

/**
 * Computes clean two-letter initials for removed-member avatar fallback.
 */
function getInitials(name: string): string {
  const parts = String(name || 'M')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'M';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const Reports: React.FC = () => {
  const { user, family, members, currentMember, isManager } = useAuth();
  const { language } = usePreferences();

  const scopeKey = useMemo(
    () =>
      buildOfflineScopeKey(
        family?.id || user?.familyId,
        user?.role,
        user?.memberId
      ),
    [family?.id, user?.familyId, user?.role, user?.memberId]
  );

  // Core vault state (strictly initialized empty — never pre-populated with sample data)
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [stats, setStats] = useState<VaultStats>(() => computeLocalVaultStats([]));
  const [dataSource, setDataSource] = useState<'cloud' | 'offline' | 'local_vault'>('cloud');
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [cachedIds, setCachedIds] = useState<Set<string>>(new Set());

  const isDemoMode = useMemo(() => {
    if (!user) return false;
    if ((user as { isDemo?: boolean }).isDemo) return true;
    const email = (user.email || '').trim().toLowerCase();
    if (
      email.endsWith('@sharma.in') ||
      email.endsWith('@demo.pehlecure.com') ||
      email.startsWith('demo@')
    ) {
      return true;
    }
    if (['u1', 'u2', 'u4'].includes(user.id)) return true;
    try {
      return (
        localStorage.getItem('pehlecure_demo_mode') === 'true' ||
        sessionStorage.getItem('pehlecure_demo_mode') === 'true'
      );
    } catch {
      return false;
    }
  }, [user]);

  // Single unified member filter + bottom card category filter & search
  const [selectedMemberId, setSelectedMemberId] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick dropzone refs & UploadReportModal state
  const browseInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);

  // Doctor PDFs tab range selector state
  const [doctorPdfRange, setDoctorPdfRange] = useState<DoctorPdfRange>('30');
  const [doctorPdfMemberId, setDoctorPdfMemberId] = useState<string>('');

  // Sync & card action states
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ done: number; total: number } | null>(null);
  const [busyReportId, setBusyReportId] = useState<string | null>(null);

  // Modals: Report Viewer, Delete Confirm, 30-Day ShareDoctorReport
  const [viewerData, setViewerData] = useState<{
    report: ReportRecord;
    blob: Blob;
    mimeType: string;
  } | null>(null);
  const [confirmDeleteReport, setConfirmDeleteReport] = useState<ReportRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exportModalData, setExportModalData] = useState<{
    member: Member;
    readings: Reading[];
    medicines: Medicine[];
    initialDaysRange?: DoctorPdfRange;
  } | null>(null);
  const [loadingExport, setLoadingExport] = useState(false);

  // Toast feedback (no window.alert)
  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  /**
   * Formats a member display name consistently across both the top
   * `Viewing Vault for:` strip and the saved report attribution row
   * (e.g., `Rakesh (Self)`, `Papa (Devender)`, `Mummy (Shanti)`, `Ananya`).
   */
  const formatMemberLabel = useCallback(
    (member: Member): string => {
      const firstName = (member.name || '').trim().split(/\s+/)[0] || member.name;
      const relation = (member.relation || '').trim();
      const isSelf =
        (user?.memberId && member.id === user.memberId) ||
        relation.toLowerCase() === 'self';

      if (isSelf) {
        return language === 'hi' ? `${firstName} (स्वयं)` : `${firstName} (Self)`;
      }
      if (
        relation &&
        !member.name.toLowerCase().includes(relation.toLowerCase()) &&
        relation.toLowerCase() !== firstName.toLowerCase()
      ) {
        return `${relation} (${firstName})`;
      }
      return member.name;
    },
    [user?.memberId, language]
  );

  // Sync default member for Doctor PDFs generator
  useEffect(() => {
    if (!isManager) {
      if (currentMember?.id) setDoctorPdfMemberId(currentMember.id);
      return;
    }
    if (selectedMemberId !== 'all') {
      setDoctorPdfMemberId(selectedMemberId);
    } else if (!doctorPdfMemberId && members.length > 0) {
      setDoctorPdfMemberId(currentMember?.id || members[0].id);
    }
  }, [isManager, selectedMemberId, currentMember?.id, members, doctorPdfMemberId]);

  // Live online/offline listener
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Load reports from Cloud Vault / IndexedDB Offline Vault
  const loadVault = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setSyncError(false);
    try {
      const result = await listReports({
        scopeKey,
        familyId: family?.id || user.familyId || 'default_family',
        members,
        isManager,
        ownMemberId: user.memberId || currentMember?.id,
        isDemoMode,
      });
      setReports(result.reports);
      setStats(result.stats);
      setDataSource(result.source);
      setSyncError(Boolean(result.syncError));
      const ids = await getCachedReportIds(scopeKey);
      setCachedIds(ids);
    } catch {
      setSyncError(true);
    } finally {
      setLoading(false);
    }
  }, [user, family?.id, members, isManager, currentMember?.id, scopeKey, isDemoMode]);

  useEffect(() => {
    loadVault();
  }, [loadVault, isOnline]);

  // Member-scoped list (used by Vault & Offline Status tiles + Segmented tab counts)
  const memberScopedReports = useMemo(() => {
    return reports.filter((r) => {
      if (!isManager && user?.memberId && String(r.memberId) !== String(user.memberId)) {
        return false;
      }
      if (isManager && selectedMemberId !== 'all' && String(r.memberId) !== selectedMemberId) {
        return false;
      }
      return true;
    });
  }, [reports, isManager, user?.memberId, selectedMemberId]);

  const scopedLabCount = useMemo(
    () => memberScopedReports.filter((r) => r.category === 'lab_report').length,
    [memberScopedReports]
  );
  const scopedRxCount = useMemo(
    () => memberScopedReports.filter((r) => r.category === 'prescription').length,
    [memberScopedReports]
  );
  const scopedDoctorPdfCount = useMemo(
    () => memberScopedReports.filter((r) => r.category === 'doctor_pdf').length,
    [memberScopedReports]
  );
  const scopedOfflineCount = useMemo(
    () => memberScopedReports.filter((r) => cachedIds.has(r.id)).length,
    [memberScopedReports, cachedIds]
  );

  // Final filtered reports inside Saved Prescriptions & Lab Reports card
  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return memberScopedReports.filter((r) => {
      if (activeTab !== 'all' && r.category !== activeTab) return false;
      if (q) {
        const hay = `${r.title} ${r.labOrDoctor} ${r.memberName} ${r.highlightTag} ${r.reportDate}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [memberScopedReports, activeTab, searchQuery]);

  // Lookup map from memberId -> Member object for crisp illustrated card avatars
  const memberById = useMemo(() => {
    const map = new Map<string, Member>();
    members.forEach((m) => map.set(String(m.id), m));
    return map;
  }, [members]);

  // Opens UploadReportModal either empty (via + Upload Report) or pre-loaded with a file
  const openUploadModalWithFile = (file?: File | null) => {
    setPendingUploadFile(file || null);
    setUploadModalOpen(true);
    if (browseInputRef.current) browseInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const handleUploadedSuccess = (newReport: ReportRecord, updatedStats: VaultStats) => {
    setReports((prev) => [newReport, ...prev.filter((r) => r.id !== newReport.id)]);
    setStats(updatedStats);
    setCachedIds((prev) => new Set([...prev, newReport.id]));
    setUploadModalOpen(false);
    setPendingUploadFile(null);
    showToast(
      language === 'hi'
        ? 'रिपोर्ट एन्क्रिप्टेड वॉल्ट में सेव हो गई और ऑफ़लाइन तैयार है।'
        : 'Saved to encrypted vault & cached offline.'
    );
  };

  const handleViewReport = async (report: ReportRecord) => {
    setBusyReportId(report.id);
    try {
      const { blob, mimeType } = await fetchReportFileBlob(report, scopeKey);
      setCachedIds((prev) => new Set([...prev, report.id]));
      setViewerData({ report, blob, mimeType });
    } catch (err: any) {
      showToast(err?.message || 'Could not open this report.');
    } finally {
      setBusyReportId(null);
    }
  };

  const triggerBlobDownload = useCallback(
    (report: ReportRecord, blob: Blob) => {
      const url = URL.createObjectURL(blob);
      const safeBase = report.title
        .replace(/[^a-zA-Z0-9._-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 60);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${safeBase || 'pehlecure_report'}.${report.ext || 'pdf'}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(language === 'hi' ? 'डाउनलोड शुरू हो गया।' : 'Download started.');
    },
    [language, showToast]
  );

  const handleDownloadReport = async (report: ReportRecord) => {
    setBusyReportId(report.id);
    try {
      const { blob } = await fetchReportFileBlob(report, scopeKey, { download: true });
      setCachedIds((prev) => new Set([...prev, report.id]));
      triggerBlobDownload(report, blob);
    } catch (err: any) {
      showToast(err?.message || 'Could not download this report.');
    } finally {
      setBusyReportId(null);
    }
  };

  const shareBlobOrSummary = useCallback(
    async (report: ReportRecord, blob?: Blob) => {
      const summary = `${report.title} — ${report.memberName}${
        report.labOrDoctor ? ` (${report.labOrDoctor})` : ''
      } • ${formatShortReportDate(report.reportDate)}${
        report.highlightTag ? ` • ${report.highlightTag}` : ''
      }`;

      try {
        if (blob && typeof navigator !== 'undefined' && 'share' in navigator) {
          const shareFile = new File(
            [blob],
            `${report.title.replace(/[^a-zA-Z0-9._-]+/g, '_')}.${report.ext || 'pdf'}`,
            { type: report.mimeType || blob.type }
          );
          if (
            typeof navigator.canShare === 'function' &&
            navigator.canShare({ files: [shareFile] })
          ) {
            await navigator.share({
              title: report.title,
              text: summary,
              files: [shareFile],
            });
            return;
          }
          await navigator.share({ title: report.title, text: summary });
          return;
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }

      try {
        await navigator.clipboard.writeText(summary);
        showToast(
          language === 'hi'
            ? 'रिपोर्ट विवरण क्लिपबोर्ड पर कॉपी हो गया।'
            : 'Report summary copied to clipboard.'
        );
      } catch {
        showToast(
          language === 'hi'
            ? 'शेयर करने के लिए कृपया फ़ाइल डाउनलोड करें।'
            : 'Tap Download to share this report file.'
        );
      }
    },
    [language, showToast]
  );

  const handleShareReport = async (report: ReportRecord) => {
    setBusyReportId(report.id);
    try {
      const { blob } = await fetchReportFileBlob(report, scopeKey);
      setCachedIds((prev) => new Set([...prev, report.id]));
      await shareBlobOrSummary(report, blob);
    } catch {
      await shareBlobOrSummary(report);
    } finally {
      setBusyReportId(null);
    }
  };

  const handleSaveSingleOffline = async (report: ReportRecord) => {
    setBusyReportId(report.id);
    try {
      await fetchReportFileBlob(report, scopeKey);
      setCachedIds((prev) => new Set([...prev, report.id]));
      showToast(
        language === 'hi'
          ? 'ऑफ़लाइन देखने के लिए सेव हो गया।'
          : 'Saved on this device for offline access.'
      );
    } catch (err: any) {
      showToast(err?.message || 'Connect online once to save offline.');
    } finally {
      setBusyReportId(null);
    }
  };

  const handleSyncAllOffline = async () => {
    if (syncingAll || !isOnline || memberScopedReports.length === 0) return;
    setSyncingAll(true);
    setSyncProgress({ done: 0, total: memberScopedReports.length });
    try {
      const updated = await syncAllReportsOffline(
        memberScopedReports,
        scopeKey,
        (done, total) => setSyncProgress({ done, total })
      );
      setCachedIds(updated);
      showToast(
        language === 'hi'
          ? 'सभी रिपोर्ट्स अब ऑफ़लाइन तैयार हैं।'
          : 'All reports synced for offline access.'
      );
    } finally {
      setSyncingAll(false);
      setSyncProgress(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteReport) return;
    setDeleting(true);
    try {
      const res = await deleteReport(
        confirmDeleteReport.id,
        scopeKey,
        dataSource === 'cloud'
      );
      setReports((prev) => prev.filter((r) => r.id !== confirmDeleteReport.id));
      setStats(res.stats);
      setCachedIds((prev) => {
        const next = new Set(prev);
        next.delete(confirmDeleteReport.id);
        return next;
      });
      setConfirmDeleteReport(null);
      showToast(
        language === 'hi'
          ? 'रिपोर्ट वॉल्ट से हटा दी गई।'
          : 'Report permanently removed from vault.'
      );
    } catch (err: any) {
      showToast(err?.message || 'Could not delete report.');
    } finally {
      setDeleting(false);
    }
  };

  /**
   * Opens existing `ShareDoctorReport` clinical summary PDF for the target member
   * and optional timeframe (`7`, `15`, `30`, `90` days).
   */
  const openDoctorSummaryPdf = async (overrideMemberId?: string, daysFilter?: DoctorPdfRange) => {
    const resolvedId =
      overrideMemberId ||
      (isManager && selectedMemberId !== 'all'
        ? selectedMemberId
        : currentMember?.id || members[0]?.id);

    const targetMember =
      members.find((m) => m.id === resolvedId) || currentMember || members[0];
    if (!targetMember) {
      showToast('No family member available for export.');
      return;
    }

    setLoadingExport(true);
    try {
      const [allReadings, medicines] = await Promise.all([
        api.getReadings({ memberId: targetMember.id }).catch(() => []),
        api.getMedicines(targetMember.id).catch(() => []),
      ]);

      const safeReadings: Reading[] = Array.isArray(allReadings) ? allReadings : [];

      setExportModalData({
        member: targetMember,
        readings: safeReadings,
        medicines: Array.isArray(medicines) ? medicines : [],
        initialDaysRange: daysFilter || '30',
      });
    } finally {
      setLoadingExport(false);
    }
  };

  const usedPercent = Math.min(
    100,
    Math.max(
      stats.usedBytes > 0 ? 3 : 0,
      Math.round((stats.usedBytes / Math.max(1, stats.quotaBytes)) * 100)
    )
  );

  const isFullySynced =
    memberScopedReports.length > 0 &&
    scopedOfflineCount >= memberScopedReports.length;

  const categoryBadge = (category: ReportCategory) => {
    if (category === 'prescription') {
      return {
        label: language === 'hi' ? 'प्रिस्क्रिप्शन' : 'Prescription',
        cls: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
      };
    }
    if (category === 'doctor_pdf') {
      return {
        label: language === 'hi' ? 'डॉक्टर PDF' : 'Doctor PDF',
        cls: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
      };
    }
    return {
      label: language === 'hi' ? 'लैब रिपोर्ट' : 'Lab Report',
      cls: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
    };
  };

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black text-[#0E1B2C] dark:text-[#F8FAFC] transition-colors">
      <TopHeader />

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-70 px-4 py-2.5 rounded-full bg-[#0E1B2C] text-white dark:bg-[#F8FAFC] dark:text-[#0E1B2C] text-xs font-bold shadow-xl flex items-center gap-2 pointer-events-none">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#14B8A6]" />
          <span>{toast}</span>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5">
        {/* =================================================================
            1. PAGE HEADER ROW
           ================================================================= */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-900 dark:text-white font-heading">
              {language === 'hi' ? 'रिपोर्ट्स और रिकॉर्ड्स' : 'Reports & Records'}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              {/* === [FUTURE SCOPE: CLOUDFLARE R2 START] ===
              <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                {language === 'hi'
                  ? 'एन्क्रिप्टेड फैमिली हेल्थ वॉल्ट • CLOUDFLARE R2 और ऑफ़लाइन तैयार'
                  : 'ENCRYPTED FAMILY HEALTH VAULT • CLOUDFLARE R2 & OFFLINE READY'}
              </p>
              === [FUTURE SCOPE: CLOUDFLARE R2 END] === */}
              <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                {language === 'hi'
                  ? 'एन्क्रिप्टेड फैमिली हेल्थ वॉल्ट • कम्प्रेस्ड और ऑफ़लाइन तैयार'
                  : 'ENCRYPTED FAMILY HEALTH VAULT • COMPRESSED & OFFLINE READY'}
              </p>
              {!isManager && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-[11px] font-semibold">
                  <Lock className="w-3 h-3" />
                  {language === 'hi' ? 'आपका निजी वॉल्ट' : 'Your Personal Vault'}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void openDoctorSummaryPdf()}
              disabled={loadingExport}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#242428] text-slate-900 dark:text-white hover:border-teal-500 text-sm font-semibold flex items-center gap-2 shadow-2xs transition-all cursor-pointer disabled:opacity-60"
            >
              {loadingExport ? (
                <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
              ) : (
                <FileText className="w-4 h-4 text-slate-600 dark:text-neutral-300" />
              )}
              <span>{language === 'hi' ? '30-दिन PDF एक्सपोर्ट' : 'Export 30-Day PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => openUploadModalWithFile(null)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-sm font-semibold flex items-center gap-2 shadow-sm shadow-[#FF6B2B]/25 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              <span>{language === 'hi' ? 'रिपोर्ट अपलोड करें' : 'Upload Report'}</span>
            </button>
          </div>
        </header>

        {/* =================================================================
            2. SINGLE UNIFIED FAMILY CONTEXT BAR (Managers Only — Zero Duplication)
           ================================================================= */}
        {isManager && members.length > 0 && (
          <section
            aria-label="Select family member vault"
            className="rounded-[18px] px-5 py-3.5 bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.06] dark:border-[#1F1F1F] shadow-2xs flex items-center gap-3.5 overflow-x-auto"
          >
            <span className="text-sm font-medium text-slate-600 dark:text-neutral-400 whitespace-nowrap shrink-0">
              {language === 'hi' ? 'वॉल्ट देखें:' : 'Viewing Vault for:'}
            </span>

            <div className="flex items-center gap-2 flex-nowrap">
              {/* All Family (N) Pill */}
              <button
                type="button"
                onClick={() => setSelectedMemberId('all')}
                className={`px-4 py-2 rounded-full text-sm whitespace-nowrap flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                  selectedMemberId === 'all'
                    ? 'bg-slate-900 text-white font-semibold dark:bg-teal-500 dark:text-black shadow-2xs'
                    : 'bg-slate-100/90 text-slate-700 font-medium hover:bg-slate-200/80 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
                }`}
              >
                <span>
                  {language === 'hi'
                    ? `पूरा परिवार (${reports.length})`
                    : `All Family (${reports.length})`}
                </span>
              </button>

              {/* Per-Member Illustrated Avatar Pills */}
              {members.map((member) => {
                const active = selectedMemberId === member.id;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setSelectedMemberId(member.id)}
                    className={`pl-1.5 pr-3.5 py-1.5 rounded-full text-sm whitespace-nowrap flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                      active
                        ? 'bg-slate-900 text-white font-semibold dark:bg-teal-500 dark:text-black shadow-2xs'
                        : 'bg-slate-100/90 text-slate-700 font-medium hover:bg-slate-200/80 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <MemberAvatar
                      member={member}
                      size="xs"
                      className="!w-7 !h-7"
                    />
                    <span>{formatMemberLabel(member)}</span>
                    {active && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Calm Offline Mode Banner (shown only when browser is offline) */}
        {!isOnline && (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 px-4 py-3 flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <WifiOff className="w-4 h-4" />
            </div>
            <p className="text-xs sm:text-sm font-medium text-amber-900 dark:text-amber-200">
              {language === 'hi'
                ? 'आप अभी ऑफ़लाइन हैं — इस डिवाइस पर सेव की गई रिपोर्ट्स दिख रही हैं। किसी भी "Offline ✓" रिपोर्ट को तुरंत खोलें या डाउनलोड करें।'
                : 'You are offline — showing saved reports from this device. Tap any Offline ✓ report to view or download instantly.'}
            </p>
          </div>
        )}

        {/* Calm Inline Sync Retry Banner (shown when vault sync fails while online) */}
        {isOnline && syncError && !loading && (
          <button
            type="button"
            onClick={() => void loadVault()}
            className="w-full rounded-2xl bg-slate-100/90 dark:bg-[#121215] border border-slate-200/90 dark:border-[#242428] hover:border-teal-500/60 px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-white dark:bg-[#1A1A1E] border border-slate-200/80 dark:border-[#2A2A2E] text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                <RefreshCw className="w-4 h-4" />
              </div>
              <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-neutral-200">
                {language === 'hi'
                  ? 'अभी वॉल्ट सिंक नहीं हो सका। पुनः प्रयास करने के लिए टैप करें।'
                  : 'Unable to sync vault right now. Tap to retry.'}
              </p>
            </div>
            <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 whitespace-nowrap shrink-0">
              {language === 'hi' ? 'पुनः प्रयास' : 'Retry'}
            </span>
          </button>
        )}

        {/* =================================================================
            3. CALM MIDDLE ROW (2-COLUMN BENTO: 8 cols Dropzone + 4 cols Status)
           ================================================================= */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* LEFT (8 cols): Clean Quick Upload Dropzone */}
          <div className="lg:col-span-8 rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.06] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-2xs flex flex-col justify-between gap-4">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white font-heading">
              {language === 'hi'
                ? 'प्रिस्क्रिप्शन या लैब रिपोर्ट जल्दी अपलोड करें'
                : 'Quick Upload Prescription or Lab Report'}
            </h2>

            {/* Hidden inputs for Browse File & Camera */}
            <input
              ref={browseInputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) openUploadModalWithFile(f);
              }}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) openUploadModalWithFile(f);
              }}
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) openUploadModalWithFile(dropped);
              }}
              className={`flex-1 border-2 border-dashed rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 transition-all ${
                isDragging
                  ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/40 scale-[1.005]'
                  : 'border-teal-400/60 dark:border-teal-700/60 bg-teal-50/30 dark:bg-teal-950/20'
              }`}
            >
              {/* Left icon + copy */}
              <div className="flex items-center gap-3.5 text-center sm:text-left flex-col sm:flex-row">
                <div className="w-11 h-11 rounded-2xl bg-white dark:bg-[#111113] border border-teal-100 dark:border-teal-900/50 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 shadow-2xs">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {language === 'hi'
                      ? 'अपलोड करने के लिए PDF, JPG या PNG यहाँ छोड़ें'
                      : 'Drop PDF, JPG, or PNG here to upload'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                    {language === 'hi'
                      ? 'स्वचालित कम्प्रेशन • EXIF रहित • AES-256 एन्क्रिप्टेड'
                      : 'Auto-compressed • EXIF stripped • AES-256 encrypted'}
                  </p>
                </div>
              </div>

              {/* Right action buttons */}
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => browseInputRef.current?.click()}
                  className="px-4 py-2.5 rounded-xl border border-teal-500/80 bg-white dark:bg-[#0A0A0A] text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
                >
                  {language === 'hi' ? 'फ़ाइल चुनें' : 'Browse File'}
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#121215] text-slate-700 dark:text-neutral-200 hover:border-teal-500/60 text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>{language === 'hi' ? 'कैमरा' : 'Camera'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT (4 cols): Vault & Offline Status */}
          <div className="lg:col-span-4 rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.06] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-2xs flex flex-col justify-between gap-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4.5 h-4.5 text-slate-700 dark:text-teal-400 shrink-0" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white font-heading">
                {language === 'hi' ? 'वॉल्ट और ऑफ़लाइन स्थिति' : 'Vault & Offline Status'}
              </h2>
            </div>

            {/* 3 Compact Inset Stat Boxes */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-slate-50/90 dark:bg-[#121215] border border-slate-200/70 dark:border-[#222226] px-3 py-2.5">
                <p className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white font-heading leading-tight">
                  {memberScopedReports.length}
                </p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 mt-1 truncate">
                  {language === 'hi' ? 'कुल फ़ाइलें' : 'Saved Files'}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50/90 dark:bg-[#121215] border border-slate-200/70 dark:border-[#222226] px-3 py-2.5">
                <p className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white font-heading leading-tight">
                  {scopedLabCount}
                </p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 mt-1 truncate">
                  {language === 'hi' ? 'लैब रिपोर्ट्स' : 'Lab Reports'}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50/90 dark:bg-[#121215] border border-slate-200/70 dark:border-[#222226] px-3 py-2.5">
                <p className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white font-heading leading-tight">
                  {scopedRxCount}
                </p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 mt-1 truncate">
                  {language === 'hi' ? 'प्रिस्क्रिप्शन' : 'Prescriptions'}
                </p>
              </div>
            </div>

            {/* Medical Teal Storage Bar + Offline Sync Caption Row */}
            <div className="space-y-2.5">
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-neutral-900 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0D9488] dark:bg-[#14B8A6] transition-all duration-500"
                  style={{ width: `${usedPercent}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                {/* === [FUTURE SCOPE: CLOUDFLARE R2 START] ===
                <span className="text-slate-500 dark:text-neutral-400 tabular-nums">
                  {formatBytes(stats.usedBytes)} / 500 MB • Cloudflare R2
                </span>
                === [FUTURE SCOPE: CLOUDFLARE R2 END] === */}
                <span className="text-slate-500 dark:text-neutral-400 tabular-nums">
                  {formatBytes(stats.usedBytes)} / {formatBytes(stats.quotaBytes)} •{' '}
                  {language === 'hi'
                    ? 'एन्क्रिप्टेड क्लाउड वॉल्ट (Supabase)'
                    : 'Encrypted Cloud Vault (Supabase)'}
                </span>

                <div className="flex items-center gap-2 ml-auto">
                  {memberScopedReports.length === 0 ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-neutral-900 text-slate-600 dark:text-neutral-400 font-semibold tabular-nums">
                      0 {language === 'hi' ? 'ऑफ़लाइन कैश्ड' : 'Cached Offline'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-semibold tabular-nums">
                      {scopedOfflineCount}/{memberScopedReports.length}{' '}
                      {language === 'hi' ? 'ऑफ़लाइन ✓' : 'Cached Offline ✓'}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={handleSyncAllOffline}
                    disabled={syncingAll || !isOnline || isFullySynced || memberScopedReports.length === 0}
                    className="font-semibold text-teal-600 dark:text-teal-400 hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 disabled:no-underline disabled:cursor-not-allowed"
                  >
                    {syncingAll && <RefreshCw className="w-3 h-3 animate-spin" />}
                    <span>
                      {syncProgress
                        ? `${syncProgress.done}/${syncProgress.total}`
                        : language === 'hi'
                        ? 'सिंक करें'
                        : 'Sync All'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================================
            4. UNAMBIGUOUS SAVED PRESCRIPTIONS & LAB REPORTS CARD (BOTTOM)
           ================================================================= */}
        <section className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.06] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-2xs space-y-5">
          {/* Top Title */}
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white font-heading">
            {language === 'hi'
              ? 'सहेजे गए प्रिस्क्रिप्शन और लैब रिपोर्ट्स'
              : 'Saved Prescriptions & Lab Reports'}
          </h2>

          {/* Unified Filter & Search Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left — True Apple Segmented Control */}
            <div
              role="tablist"
              aria-label="Filter saved reports by document category"
              className="bg-slate-100 dark:bg-neutral-900 p-1 rounded-xl inline-flex items-center gap-0.5 overflow-x-auto max-w-full"
            >
              {(
                [
                  {
                    id: 'all' as FilterTab,
                    label:
                      language === 'hi'
                        ? `सभी (${memberScopedReports.length})`
                        : `All (${memberScopedReports.length})`,
                  },
                  {
                    id: 'prescription' as FilterTab,
                    label:
                      language === 'hi'
                        ? `प्रिस्क्रिप्शन (${scopedRxCount})`
                        : `Prescriptions (${scopedRxCount})`,
                  },
                  {
                    id: 'lab_report' as FilterTab,
                    label:
                      language === 'hi'
                        ? `लैब रिपोर्ट्स (${scopedLabCount})`
                        : `Lab Reports (${scopedLabCount})`,
                  },
                  {
                    id: 'doctor_pdf' as FilterTab,
                    label:
                      language === 'hi'
                        ? `डॉक्टर PDF (${scopedDoctorPdfCount})`
                        : `Doctor PDFs (${scopedDoctorPdfCount})`,
                  },
                ]
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm whitespace-nowrap transition-all duration-150 cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 font-semibold shadow-sm dark:bg-neutral-800 dark:text-white dark:border dark:border-neutral-700'
                        : 'text-slate-500 font-medium hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Right — Rounded Search Input */}
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  language === 'hi'
                    ? 'टेस्ट, डॉक्टर या लैब खोजें...'
                    : 'Search by test, doctor, or lab...'
                }
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-[#242428] focus:border-teal-500 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-slate-100 dark:bg-neutral-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Dedicated Doctor PDFs Generator Card when `Doctor PDFs` tab is active */}
          {activeTab === 'doctor_pdf' && (
            <div className="rounded-2xl border border-teal-200/80 dark:border-teal-900/50 bg-teal-50/40 dark:bg-teal-950/20 p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <FileDown className="w-5.5 h-5.5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white font-heading">
                    {language === 'hi'
                      ? 'क्लिनिक के लिए डॉक्टर समरी PDF तैयार करें'
                      : 'Generate Clinic-Ready Doctor Summary PDF'}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-300 max-w-xl">
                    {language === 'hi'
                      ? 'रक्तचाप, शुगर, वजन के रुझान और वर्तमान दवाइयों की एक साफ A4 रिपोर्ट तैयार करें और अपने डॉक्टर के साथ साझा करें।'
                      : 'Build a clean printable A4 summary combining BP, blood sugar, weight trends, and active medicines for your next doctor visit.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {/* Member pick if Manager is on All Family */}
                {isManager && selectedMemberId === 'all' && members.length > 0 && (
                  <select
                    aria-label="Choose member for Doctor PDF"
                    value={doctorPdfMemberId}
                    onChange={(e) => setDoctorPdfMemberId(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-teal-500 cursor-pointer"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {formatMemberLabel(m)}
                      </option>
                    ))}
                  </select>
                )}

                {/* 7D / 15D / 30D / 90D Timeframe Pills */}
                <div className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800">
                  {(['7', '15', '30', '90'] as DoctorPdfRange[]).map((range) => (
                    <button
                      key={range}
                      type="button"
                      onClick={() => setDoctorPdfRange(range)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        doctorPdfRange === range
                          ? 'bg-slate-900 text-white dark:bg-teal-500 dark:text-black'
                          : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {range}D
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={loadingExport}
                  onClick={() =>
                    void openDoctorSummaryPdf(
                      selectedMemberId !== 'all' ? selectedMemberId : doctorPdfMemberId,
                      doctorPdfRange
                    )
                  }
                  className="px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs cursor-pointer transition-colors disabled:opacity-60"
                >
                  {loadingExport ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FileText className="w-4 h-4" />
                  )}
                  <span>
                    {language === 'hi'
                      ? `${doctorPdfRange}-दिन PDF बनाएं`
                      : `Export ${doctorPdfRange}-Day PDF`}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Saved Reports 3-Column Card Grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-64 rounded-2xl bg-slate-100 dark:bg-neutral-900 animate-pulse"
                />
              ))}
            </div>
          ) : filteredReports.length === 0 ? (
            activeTab === 'doctor_pdf' ? null : (
              <div className="rounded-2xl border border-dashed border-slate-200 dark:border-[#242428] bg-slate-50/40 dark:bg-[#0E0E10] py-12 px-5 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-[#2DD4BF] flex items-center justify-center mx-auto">
                  <FileText className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-base font-bold text-slate-900 dark:text-white font-heading">
                    {searchQuery
                      ? language === 'hi'
                        ? 'कोई मिलती-जुलती रिपोर्ट नहीं मिली'
                        : 'No matching reports found'
                      : language === 'hi'
                      ? 'अभी कोई रिपोर्ट अपलोड नहीं की गई है'
                      : 'No reports uploaded yet'}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 max-w-md mx-auto leading-relaxed">
                    {searchQuery
                      ? language === 'hi'
                        ? 'किसी अन्य टेस्ट, डॉक्टर या लैब के नाम से खोजकर देखें।'
                        : 'Try clearing your search or searching by another test, doctor, or lab name.'
                      : language === 'hi'
                      ? 'AES-256 एन्क्रिप्शन और ऑफ़लाइन एक्सेस के साथ सुरक्षित रखने के लिए ऊपर प्रिस्क्रिप्शन या लैब रिपोर्ट अपलोड करें।'
                      : 'Upload prescriptions or lab reports above to store them securely with AES-256 encryption and offline access.'}
                  </p>
                </div>
                {!searchQuery && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => openUploadModalWithFile(null)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm shadow-[#FF6B2B]/20 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <Plus className="w-4 h-4" strokeWidth={2.5} />
                      <span>
                        {language === 'hi' ? 'पहली रिपोर्ट अपलोड करें' : 'Upload First Report'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredReports.map((report) => {
                const badge = categoryBadge(report.category);
                const isOfflineCached = cachedIds.has(report.id);
                const isBusy = busyReportId === report.id;
                const matchedMember = memberById.get(String(report.memberId)) || null;
                const attributionName = matchedMember
                  ? formatMemberLabel(matchedMember)
                  : report.memberName;
                const secondaryMeta = [
                  report.labOrDoctor,
                  formatShortReportDate(report.reportDate),
                ]
                  .filter(Boolean)
                  .join(' • ');

                return (
                  <article
                    key={report.id}
                    className="group rounded-2xl bg-white dark:bg-[#101012] border border-slate-200/80 dark:border-[#222226] hover:border-teal-500/45 shadow-2xs p-4 flex flex-col justify-between gap-4 transition-all"
                  >
                    <div className="space-y-3.5">
                      {/* Top Row: Mini Document Preview (left) + Category Pill (right) */}
                      <div className="flex items-start justify-between gap-3">
                        <div
                          onClick={() => void handleViewReport(report)}
                          className="cursor-pointer"
                        >
                          <MiniDocumentPreview
                            report={report}
                            isOfflineCached={isOfflineCached}
                          />
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      {/* Title */}
                      <h3
                        onClick={() => void handleViewReport(report)}
                        className="text-base font-bold text-slate-900 dark:text-white leading-snug line-clamp-2 font-heading cursor-pointer hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                      >
                        {report.title}
                      </h3>

                      {/* Polished Two-Line Member Attribution Row */}
                      <div className="flex items-center gap-2.5 min-w-0">
                        {matchedMember ? (
                          <MemberAvatar
                            member={matchedMember}
                            size="sm"
                            className="!w-8 !h-8 rounded-full shrink-0"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="w-8 h-8 rounded-full shrink-0 bg-slate-100 dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-200 text-xs font-bold flex items-center justify-center"
                          >
                            {getInitials(report.memberName)}
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-sm text-slate-900 dark:text-white leading-tight truncate">
                            {attributionName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-neutral-400 truncate mt-0.5 tabular-nums">
                            {secondaryMeta}
                          </p>
                        </div>
                      </div>

                      {/* Highlight Chip (left) + Offline ✓ / Save Offline Pill (right) */}
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/45 text-emerald-800 dark:text-emerald-300 text-xs font-semibold truncate max-w-[65%]">
                          {report.highlightTag || formatBytes(report.sizeBytes)}
                        </span>

                        {isOfflineCached ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/45 text-emerald-700 dark:text-emerald-300 text-xs font-semibold shrink-0">
                            {language === 'hi' ? 'ऑफ़लाइन ✓' : 'Offline ✓'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleSaveSingleOffline(report)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-950/80 text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                          >
                            <CloudDownload className="w-3.5 h-3.5" />
                            <span>
                              {language === 'hi' ? 'ऑफ़लाइन सेव' : 'Save Offline'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Clean Bottom Action Bar: View | Download | Share | Trash */}
                    <div className="pt-3 border-t border-slate-100 dark:border-neutral-800/80 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => void handleViewReport(report)}
                        disabled={isBusy}
                        className="px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 hover:text-teal-700 dark:hover:text-teal-300 flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                        ) : (
                          <Eye className="w-4 h-4 text-slate-500 dark:text-neutral-400" />
                        )}
                        <span>{language === 'hi' ? 'देखें' : 'View'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDownloadReport(report)}
                        disabled={isBusy}
                        className="px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 hover:text-teal-700 dark:hover:text-teal-300 flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                      >
                        <Download className="w-4 h-4 text-slate-500 dark:text-neutral-400" />
                        <span>{language === 'hi' ? 'डाउनलोड' : 'Download'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleShareReport(report)}
                        disabled={isBusy}
                        className="px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 hover:text-teal-700 dark:hover:text-teal-300 flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                      >
                        <Share2 className="w-4 h-4 text-slate-500 dark:text-neutral-400" />
                        <span>{language === 'hi' ? 'शेयर' : 'Share'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setConfirmDeleteReport(report)}
                        disabled={isBusy}
                        title={language === 'hi' ? 'हटाएं' : 'Delete report'}
                        aria-label={`Delete ${report.title}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* ===================================================================
          FOCUSED UPLOAD REPORT MODAL
         =================================================================== */}
      {uploadModalOpen && (
        <UploadReportModal
          initialFile={pendingUploadFile}
          members={members}
          isManager={isManager}
          activeMemberFilterId={selectedMemberId}
          currentMember={currentMember}
          user={user}
          familyId={family?.id || user?.familyId || 'default_family'}
          scopeKey={scopeKey}
          formatMemberLabel={formatMemberLabel}
          onClose={() => {
            setUploadModalOpen(false);
            setPendingUploadFile(null);
          }}
          onUploaded={handleUploadedSuccess}
        />
      )}

      {/* ===================================================================
          FULLSCREEN REPORT VIEWER MODAL (Image Zoom/Rotate + Inline PDF)
         =================================================================== */}
      {viewerData && (
        <ReportViewerModal
          report={viewerData.report}
          blob={viewerData.blob}
          mimeType={viewerData.mimeType}
          isOfflineCached={cachedIds.has(viewerData.report.id)}
          onClose={() => setViewerData(null)}
          onDownload={triggerBlobDownload}
          onShare={shareBlobOrSummary}
        />
      )}

      {/* ===================================================================
          EXISTING 30-DAY CLINICAL SUMMARY PDF MODAL (`ShareDoctorReport`)
         =================================================================== */}
      {exportModalData && (
        <ShareDoctorReport
          member={exportModalData.member}
          readings={exportModalData.readings}
          medicines={exportModalData.medicines}
          initialDaysRange={exportModalData.initialDaysRange}
          onClose={() => setExportModalData(null)}
        />
      )}

      {/* ===================================================================
          CUSTOM DELETE CONFIRMATION MODAL (No window.confirm)
         =================================================================== */}
      {confirmDeleteReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-report-title"
          onClick={() => !deleting && setConfirmDeleteReport(null)}
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[22px] bg-white dark:bg-[#0D0D0D] border border-slate-900/10 dark:border-[#242428] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3
                  id="delete-report-title"
                  className="text-base font-bold text-slate-900 dark:text-white font-heading"
                >
                  {language === 'hi' ? 'रिपोर्ट हटाएं?' : 'Delete this report?'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-neutral-400 truncate">
                  {confirmDeleteReport.title}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed">
              {language === 'hi'
                ? 'यह दस्तावेज़ आपके एन्क्रिप्टेड वॉल्ट और इस डिवाइस के ऑफ़लाइन कैश से स्थायी रूप से हट जाएगा।'
                : 'This permanently removes the encrypted file from the vault and clears its offline copy from this device.'}
            </p>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteReport(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-neutral-900 text-slate-900 dark:text-white text-sm font-semibold cursor-pointer hover:opacity-90"
              >
                {language === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{language === 'hi' ? 'हटाएं' : 'Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
