/**
 * =============================================================================
 * pehleCURE — Focused Upload Report Modal (`UploadReportModal`)
 * =============================================================================
 *
 * WHAT THIS COMPONENT DOES:
 *   Provides a distraction-free Apple-style dialog (and mobile bottom sheet)
 *   for compressing, tagging, and saving a Prescription or Lab Report to the
 *   encrypted Supabase Storage vault + local IndexedDB offline cache.
 *   // === [FUTURE SCOPE: CLOUDFLARE R2 START] ===
 *   // Previously targeted Cloudflare R2 directly (see futurescope_with_cloudflare.md).
 *   // === [FUTURE SCOPE: CLOUDFLARE R2 END] ===
 *
 * KEY UX DECISIONS:
 *   1. Zero Duplicate Member Picking:
 *      - If the Manager already selected a specific member in the top
 *        `Viewing Vault for:` bar, that member is pre-filled automatically as
 *        a compact pill (`Saving to: Papa • Change`).
 *      - Only asks the Manager to pick a member when viewing `All Family`.
 *      - Normal members (`role === 'member'`) are strictly locked to themselves.
 *   2. Instant Browser Compression:
 *      - Runs `compressReportFile` as soon as a file is dropped or picked and
 *        shows the exact MB -> KB savings + EXIF stripping status before upload.
 *   3. Unambiguous Document Type Cards:
 *      - Two large, clearly illustrated icon cards (`Lab Report` vs `Prescription`)
 *        with a crisp 2px Medical Teal border and checkmark badge when selected.
 */

import {
  Camera,
  Check,
  CheckCircle2,
  FileText,
  FlaskConical,
  Loader2,
  Lock,
  Pill,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ReportCategory,
  ReportRecord,
  uploadReport,
  VaultStats,
} from '../api/reportsApi';
import { usePreferences } from '../context/PreferencesContext';
import { Member, User } from '../types';
import { useBackDismiss } from '../utils/backNavigation';
import {
  CompressionResult,
  compressReportFile,
  formatBytes,
} from '../utils/fileCompressor';
import { MemberAvatar } from './MemberAvatar';

export interface UploadReportModalProps {
  /** Optional file already dropped or captured from the Quick Upload dropzone */
  initialFile?: File | null;
  members: Member[];
  isManager: boolean;
  /** Currently selected member ID from the top `Viewing Vault for:` bar ('all' or memberId) */
  activeMemberFilterId: string;
  currentMember: Member | null;
  user: User | null;
  familyId: string;
  scopeKey: string;
  /** Formats a member label consistently (e.g., `Rakesh (Self)` or `Papa (Devender)`) */
  formatMemberLabel: (member: Member) => string;
  onClose: () => void;
  onUploaded: (report: ReportRecord, stats: VaultStats) => void;
}

export const UploadReportModal: React.FC<UploadReportModalProps> = ({
  initialFile,
  members,
  isManager,
  activeMemberFilterId,
  currentMember,
  user,
  familyId,
  scopeKey,
  formatMemberLabel,
  onClose,
  onUploaded,
}) => {
  const { language } = usePreferences();
  useBackDismiss(true, onClose);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Determine smart initial member from the unified top family context bar
  const hasPreselectedMember =
    isManager &&
    activeMemberFilterId !== 'all' &&
    members.some((m) => m.id === activeMemberFilterId);

  const [selectedMemberId, setSelectedMemberId] = useState<string>(() => {
    if (!isManager) return user?.memberId || currentMember?.id || '';
    if (hasPreselectedMember) return activeMemberFilterId;
    return currentMember?.id || members[0]?.id || '';
  });
  const [changingMember, setChangingMember] = useState<boolean>(
    isManager && !hasPreselectedMember
  );

  // File & compression state
  const [isDragging, setIsDragging] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [compressionResult, setCompressionResult] =
    useState<CompressionResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Metadata fields
  const [category, setCategory] = useState<ReportCategory>('lab_report');
  const [title, setTitle] = useState('');
  const [labOrDoctor, setLabOrDoctor] = useState('');
  const [reportDate, setReportDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [highlightTag, setHighlightTag] = useState('');

  // Submission state
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Close on Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !uploading) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, uploading]);

  // Safely create and revoke preview Blob URL for image thumbnails
  useEffect(() => {
    const file = compressionResult?.file;
    if (!file || !file.type.startsWith('image/')) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [compressionResult?.file]);

  /**
   * Validates and compresses a newly chosen or dropped file immediately.
   */
  const processFile = async (pickedFile: File | null | undefined) => {
    if (!pickedFile) return;
    setError(null);

    const mime = (pickedFile.type || '').toLowerCase();
    const nameLower = pickedFile.name.toLowerCase();
    const isSupported =
      mime === 'application/pdf' ||
      mime === 'image/jpeg' ||
      mime === 'image/png' ||
      mime === 'image/webp' ||
      nameLower.endsWith('.pdf') ||
      nameLower.endsWith('.jpg') ||
      nameLower.endsWith('.jpeg') ||
      nameLower.endsWith('.png') ||
      nameLower.endsWith('.webp');

    if (!isSupported) {
      setError(
        language === 'hi'
          ? 'कृपया केवल PDF, JPG, PNG, या WebP फ़ाइल चुनें।'
          : 'Unsupported file format. Please choose a PDF, JPG, PNG, or WebP file.'
      );
      return;
    }

    if (pickedFile.size > 25 * 1024 * 1024) {
      setError(
        language === 'hi'
          ? 'फ़ाइल बहुत बड़ी है (अधिकतम 25 MB)।'
          : 'File is too large (max 25 MB before compression).'
      );
      return;
    }

    setCompressing(true);
    try {
      const result = await compressReportFile(pickedFile);
      if (result.compressedSize > 10 * 1024 * 1024) {
        setError(
          language === 'hi'
            ? 'कम्प्रेशन के बाद भी फ़ाइल 10 MB से बड़ी है।'
            : 'Even after compression, this file exceeds the 10 MB vault limit.'
        );
        setCompressionResult(null);
        return;
      }

      setCompressionResult(result);

      // Auto-suggest clean report title from filename if user has not typed one
      setTitle((prev) => {
        if (prev.trim()) return prev;
        return pickedFile.name
          .replace(/\.[^/.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 80);
      });
    } catch {
      setError(
        language === 'hi'
          ? 'फ़ाइल प्रोसेस नहीं हो सकी। कृपया दूसरी फ़ाइल चुनें।'
          : 'Could not process the selected file. Please try another file.'
      );
    } finally {
      setCompressing(false);
    }
  };

  // Run compression automatically when modal is opened via drag-drop or Browse/Camera
  useEffect(() => {
    if (initialFile) {
      void processFile(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const selectedMember = useMemo(
    () =>
      members.find((m) => m.id === selectedMemberId) ||
      currentMember ||
      members[0] ||
      null,
    [members, selectedMemberId, currentMember]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!compressionResult?.file) {
      setError(
        language === 'hi'
          ? 'कृपया पहले एक PDF या फ़ोटो चुनें।'
          : 'Please select or drop a PDF or image file first.'
      );
      return;
    }

    if (!title.trim()) {
      setError(
        language === 'hi'
          ? 'कृपया रिपोर्ट का शीर्षक दर्ज करें।'
          : 'Please enter a report title.'
      );
      return;
    }

    const finalMemberId = isManager
      ? selectedMember?.id || currentMember?.id || ''
      : user?.memberId || currentMember?.id || '';

    setUploading(true);
    try {
      const res = await uploadReport({
        file: compressionResult.file,
        originalSizeBytes: compressionResult.originalSize,
        savedPercent: compressionResult.savedPercent,
        memberId: finalMemberId,
        memberName: selectedMember?.name || user?.name || 'Family Member',
        familyId,
        title: title.trim(),
        category,
        labOrDoctor: labOrDoctor.trim(),
        highlightTag: highlightTag.trim(),
        reportDate,
        uploadedBy: user?.name || 'Member',
        scopeKey,
      });

      onUploaded(res.report, res.stats);
    } catch (err: any) {
      setError(err?.message || 'Failed to save report to vault.');
    } finally {
      setUploading(false);
    }
  };

  const isImageFile = Boolean(compressionResult?.file.type.startsWith('image/'));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-report-modal-title"
      onClick={() => !uploading && onClose()}
      className="fixed inset-0 z-60 flex items-end sm:items-center justify-center sm:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg rounded-t-[26px] sm:rounded-[24px] bg-white dark:bg-[#0A0A0A] border border-slate-900/10 dark:border-[#1F1F1F] shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in slide-in-from-bottom-4 sm:zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-900/[0.07] dark:border-[#1F1F1F] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="upload-report-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-white font-heading"
            >
              {language === 'hi' ? 'रिपोर्ट वॉल्ट में जोड़ें' : 'Upload to Family Vault'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              {language === 'hi'
                ? 'स्वचालित कम्प्रेशन • EXIF रहित • AES-256 एन्क्रिप्टेड'
                : 'Auto-compressed • EXIF stripped • AES-256 encrypted'}
            </p>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            aria-label="Close upload modal"
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-neutral-900 text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          onSubmit={handleSubmit}
          className="px-5 sm:px-6 py-5 space-y-5 overflow-y-auto"
        >
          {/* Hidden inputs for file browse & camera capture */}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => void processFile(e.target.files?.[0])}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => void processFile(e.target.files?.[0])}
          />

          {/* 1. FILE PREVIEW & COMPRESSION PILL */}
          {compressing ? (
            <div className="rounded-2xl border-2 border-dashed border-teal-400/60 bg-teal-50/40 dark:bg-teal-950/20 p-5 flex items-center gap-3.5">
              <Loader2 className="w-6 h-6 text-teal-600 dark:text-teal-400 animate-spin shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {language === 'hi'
                    ? 'फ़ाइल ऑप्टिमाइज़ और कम्प्रेस हो रही है...'
                    : 'Optimizing & compressing file...'}
                </p>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  {language === 'hi'
                    ? 'टेक्स्ट की स्पष्टता बनाए रखते हुए साइज कम किया जा रहा है'
                    : 'Preserving crisp clinical legibility while shrinking size'}
                </p>
              </div>
            </div>
          ) : compressionResult ? (
            <div className="rounded-2xl border border-slate-200 dark:border-[#242428] bg-slate-50/80 dark:bg-[#121215] p-3.5 flex items-center gap-3.5">
              {/* Thumbnail or PDF icon */}
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={compressionResult.file.name}
                  className="w-14 h-16 rounded-xl object-cover border border-slate-200 dark:border-neutral-800 bg-white shrink-0"
                />
              ) : (
                <div className="w-14 h-16 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-900/60 text-teal-700 dark:text-teal-300 flex flex-col items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                  <span className="text-[9px] font-extrabold uppercase mt-0.5">PDF</span>
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {compressionResult.file.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline shrink-0 cursor-pointer"
                  >
                    {language === 'hi' ? 'बदलें' : 'Change'}
                  </button>
                </div>

                {/* Live Emerald Compression Pill — proves compression completed BEFORE upload */}
                <div className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold tabular-nums">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  {compressionResult.savedPercent > 0 ? (
                    <span>
                      Compressed {formatBytes(compressionResult.originalSize)} →{' '}
                      {formatBytes(compressionResult.compressedSize)} (
                      {compressionResult.savedPercent}% smaller)
                      {isImageFile ? ' • EXIF stripped ✓' : ' • Ready for AES-256 Vault ✓'}
                    </span>
                  ) : (
                    <span>
                      {isImageFile
                        ? `${formatBytes(compressionResult.compressedSize)} • EXIF stripped ✓`
                        : `PDF Optimized (${formatBytes(compressionResult.compressedSize)}) • Ready for AES-256 Vault`}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void processFile(e.dataTransfer.files?.[0]);
              }}
              className={`rounded-2xl border-2 border-dashed p-5 text-center space-y-3 transition-colors ${
                isDragging
                  ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/40'
                  : 'border-teal-400/60 dark:border-teal-800/70 bg-teal-50/30 dark:bg-teal-950/20'
              }`}
            >
              <div className="w-11 h-11 rounded-2xl bg-white dark:bg-[#141416] text-teal-600 dark:text-teal-400 shadow-2xs flex items-center justify-center mx-auto">
                <UploadCloud className="w-5.5 h-5.5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {language === 'hi'
                    ? 'PDF, JPG या PNG यहाँ छोड़ें'
                    : 'Drop PDF, JPG, or PNG here'}
                </p>
                <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                  {language === 'hi'
                    ? 'अधिकतम 10 MB • स्वचालित कम्प्रेशन'
                    : 'Max 10 MB • Automatically optimized for fast clinic viewing'}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl border border-teal-500/70 bg-white dark:bg-[#0A0A0A] text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-xs font-semibold cursor-pointer transition-colors"
                >
                  {language === 'hi' ? 'फ़ाइल चुनें' : 'Choose File'}
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#121215] text-slate-700 dark:text-neutral-200 hover:border-teal-500/60 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Camera className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>{language === 'hi' ? 'फ़ोटो लें' : 'Take Photo'}</span>
                </button>
              </div>
            </div>
          )}

          {/* 2. SMART MEMBER CONTEXT (Manager only; normal members strictly hidden) */}
          {isManager && members.length > 0 && (
            <div className="space-y-2">
              {!changingMember && selectedMember ? (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#121215] border border-slate-200/80 dark:border-[#222226]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xs font-medium text-slate-500 dark:text-neutral-400 shrink-0">
                      {language === 'hi' ? 'सदस्य:' : 'Saving to:'}
                    </span>
                    <MemberAvatar
                      member={selectedMember}
                      size="xs"
                      className="!w-7 !h-7"
                    />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {formatMemberLabel(selectedMember)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChangingMember(true)}
                    className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline shrink-0 cursor-pointer"
                  >
                    {language === 'hi' ? 'बदलें' : 'Change'}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                    {language === 'hi' ? 'परिवार का सदस्य चुनें' : 'Select Family Member'}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {members.map((member) => {
                      const active = selectedMemberId === member.id;
                      return (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => {
                            setSelectedMemberId(member.id);
                            if (hasPreselectedMember) setChangingMember(false);
                          }}
                          className={`pl-1.5 pr-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                            active
                              ? 'bg-slate-900 text-white dark:bg-teal-500 dark:text-black shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
                          }`}
                        >
                          <MemberAvatar
                            member={member}
                            size="xs"
                            className="!w-6 !h-6"
                          />
                          <span>{formatMemberLabel(member)}</span>
                          {active && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. CLEAR DOCUMENT TYPE SELECTOR (2 Large Distinct Icon Cards) */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              {language === 'hi' ? 'दस्तावेज़ का प्रकार' : 'Document Type'}
            </label>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  {
                    id: 'lab_report' as ReportCategory,
                    icon: FlaskConical,
                    title: language === 'hi' ? 'लैब रिपोर्ट' : 'Lab Report',
                    subtitle:
                      language === 'hi'
                        ? 'ब्लड टेस्ट, स्कैन, पैथोलॉजी'
                        : 'Blood tests, scans, pathology',
                  },
                  {
                    id: 'prescription' as ReportCategory,
                    icon: Pill,
                    title: language === 'hi' ? 'प्रिस्क्रिप्शन' : 'Prescription',
                    subtitle:
                      language === 'hi'
                        ? 'डॉक्टर का पर्चा, दवा खुराक'
                        : 'Doctor Rx, dosage notes',
                  },
                ]
              ).map((card) => {
                const Icon = card.icon;
                const active = category === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setCategory(card.id)}
                    className={`relative p-3.5 rounded-2xl text-left transition-all cursor-pointer flex items-start gap-3 ${
                      active
                        ? 'border-2 border-teal-500 bg-teal-50/60 dark:bg-teal-950/40 shadow-2xs'
                        : 'border-2 border-slate-200/80 dark:border-[#242428] bg-white dark:bg-[#111113] hover:border-teal-400/60'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-100 dark:bg-neutral-900 text-slate-600 dark:text-neutral-300'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 pr-4">
                      <p className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                        {card.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5 leading-snug">
                        {card.subtitle}
                      </p>
                    </div>
                    {active && (
                      <CheckCircle2 className="w-4.5 h-4.5 text-teal-600 dark:text-teal-400 absolute top-2.5 right-2.5 fill-teal-50 dark:fill-teal-950" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. SIMPLE METADATA FIELDS */}
          <div className="space-y-3.5">
            <div>
              <label
                htmlFor="modal-report-title"
                className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1.5"
              >
                {language === 'hi' ? 'रिपोर्ट का शीर्षक' : 'Report Title'}
              </label>
              <input
                id="modal-report-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  language === 'hi'
                    ? 'उदा. HbA1c Blood Test'
                    : 'e.g. HbA1c Blood Test'
                }
                maxLength={120}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#121215] border border-slate-200 dark:border-[#26262A] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-teal-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="modal-lab-doctor"
                  className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1.5"
                >
                  {language === 'hi' ? 'लैब / डॉक्टर का नाम' : 'Lab / Doctor Name'}
                </label>
                <input
                  id="modal-lab-doctor"
                  type="text"
                  value={labOrDoctor}
                  onChange={(e) => setLabOrDoctor(e.target.value)}
                  placeholder={
                    language === 'hi'
                      ? 'उदा. Dr. Lal PathLabs'
                      : 'e.g. Dr. Lal PathLabs'
                  }
                  maxLength={100}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#121215] border border-slate-200 dark:border-[#26262A] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label
                  htmlFor="modal-report-date"
                  className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1.5"
                >
                  {language === 'hi' ? 'रिपोर्ट की तारीख' : 'Report Date'}
                </label>
                <input
                  id="modal-report-date"
                  type="date"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#121215] border border-slate-200 dark:border-[#26262A] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="modal-highlight-note"
                className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1.5"
              >
                {language === 'hi'
                  ? 'मुख्य परिणाम / नोट (वैकल्पिक)'
                  : 'Quick Note / Key Value (Optional)'}
              </label>
              <input
                id="modal-highlight-note"
                type="text"
                value={highlightTag}
                onChange={(e) => setHighlightTag(e.target.value)}
                placeholder={
                  language === 'hi'
                    ? 'उदा. HbA1c 5.8% • Normal'
                    : 'e.g. HbA1c 5.8% • Normal'
                }
                maxLength={60}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#121215] border border-slate-200 dark:border-[#26262A] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-teal-500"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200/70 dark:border-red-900/50 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          {/* 5. FOOTER ACTIONS */}
          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              disabled={uploading}
              onClick={onClose}
              className="px-5 py-3 rounded-xl bg-slate-100 dark:bg-neutral-900 text-slate-700 dark:text-neutral-200 text-sm font-semibold hover:bg-slate-200/80 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              {language === 'hi' ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={uploading || compressing || !compressionResult}
              className="flex-1 py-3 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm shadow-[#0D9488]/20 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-55"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {language === 'hi' ? 'वॉल्ट में सेव हो रहा है...' : 'Encrypting & Saving...'}
                  </span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>
                    {language === 'hi'
                      ? 'कम्प्रेस करें और वॉल्ट में सेव करें'
                      : 'Compress & Save to Vault'}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
