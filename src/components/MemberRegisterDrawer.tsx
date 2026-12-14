import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  KeyRound,
  Pencil,
  Phone,
  Pill,
  Plus,
  Stethoscope,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import { HealthStatus, Medicine, Member, Reading, ReadingType } from '../types';
import { bmiInfo } from '../utils/healthRules';
import { computeMemberStatusCloud, STATUS_CLOUD_STYLES } from './FamilyTreeCanvas';
import { computeAgeFromDob, MemberAvatar } from './MemberAvatar';
import { ShareDoctorReport } from './ShareDoctorReport';

type RegisterTab = 'logs' | 'medicines' | 'profile';
type LogFilter = 'all' | 'bp' | 'sugar' | 'weight';

export interface MemberRegisterDrawerProps {
  member: Member | null;
  onClose: () => void;
  onOpenAddMedicine: (memberId: string) => void;
  onOpenExportRx: (memberId: string) => void;
  onOpenCreateLogin: (member: Member) => void;
  onOpenResetPassword: (member: Member) => void;
  onOpenDeleteMember: (member: Member) => void;
  onDataChanged?: () => void;
  refreshSignal?: number;
  hideManagerControls?: boolean;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = d.toDateString() === yesterday.toDateString();
  const timeStr = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  if (isToday) return `Today, ${timeStr}`;
  if (isYesterday) return `Yesterday, ${timeStr}`;
  return `${d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}, ${timeStr}`;
}

function renderStatusPill(status: HealthStatus, language: 'en' | 'hi') {
  if (status === 'red') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FEE2E2] dark:bg-[#EF4444]/20 text-[#B91C1C] dark:text-[#FCA5A5] shrink-0">
        <AlertCircle className="w-3 h-3" aria-hidden="true" />
        <span>{language === 'hi' ? 'डॉक्टर से मिलें' : 'See doctor'}</span>
      </span>
    );
  }
  if (status === 'amber' || status === 'yellow') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF3C7] dark:bg-[#F59E0B]/20 text-[#B45309] dark:text-[#FCD34D] shrink-0">
        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
        <span>{language === 'hi' ? 'ध्यान दें' : 'Watch'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#DCFCE7] dark:bg-[#10B981]/20 text-[#047857] dark:text-[#34D399] shrink-0">
      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
      <span>{language === 'hi' ? 'अच्छा' : 'Optimal'}</span>
    </span>
  );
}

function formatReadingHeadline(r: Reading): string {
  if (r.type === 'bp') {
    const bp = `${r.systolic ?? '--'}/${r.diastolic ?? '--'} mmHg`;
    return r.pulse ? `${bp} · ${r.pulse} bpm` : bp;
  }
  if (r.type === 'sugar') {
    const ctx =
      r.sugarContext === 'fasting'
        ? 'Fasting Sugar'
        : r.sugarContext === 'after_meal'
          ? 'Post-Meal Sugar'
          : 'Random Sugar';
    return `${ctx} ${r.sugar ?? '--'} mg/dL`;
  }
  if (r.type === 'weight') {
    return `Weight ${r.weightKg ?? '--'} kg`;
  }
  return `Pulse ${r.pulse ?? '--'} bpm`;
}

export const MemberRegisterDrawer: React.FC<MemberRegisterDrawerProps> = ({
  member,
  onClose,
  onOpenAddMedicine,
  onOpenExportRx,
  onOpenCreateLogin,
  onOpenResetPassword,
  onOpenDeleteMember,
  onDataChanged,
  refreshSignal = 0,
  hideManagerControls = false,
}) => {
  const navigate = useNavigate();
  const { language } = usePreferences();

  const [activeTab, setActiveTab] = useState<RegisterTab>('logs');
  const [logFilter, setLogFilter] = useState<LogFilter>('all');
  const [readings, setReadings] = useState<Reading[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [showDoctorReport, setShowDoctorReport] = useState(false);

  // Inline note editing for a reading
  const [editingReadingId, setEditingReadingId] = useState<string | null>(null);
  const [editNoteDraft, setEditNoteDraft] = useState('');
  const [savingReadingId, setSavingReadingId] = useState<string | null>(null);
  const [deletingReadingId, setDeletingReadingId] = useState<string | null>(null);

  const memberId = member?.id ?? null;

  const fetchMemberRecords = useCallback(async (targetId: string, signal: { cancelled: boolean }) => {
    setLoading(true);
    setLoadError('');
    try {
      const [memberReadings, memberMeds] = await Promise.all([
        api.getReadings({ memberId: targetId }),
        api.getMedicines(targetId),
      ]);
      if (signal.cancelled) return;
      const sorted = [...(memberReadings || [])].sort(
        (a: Reading, b: Reading) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime()
      );
      setReadings(sorted);
      setMedicines(memberMeds || []);
    } catch (err: any) {
      if (signal.cancelled) return;
      setLoadError(err?.message || 'Could not load health records.');
    } finally {
      if (!signal.cancelled) setLoading(false);
    }
  }, []);

  // Reset state immediately when switching members so stale data from previous member never flashes
  useEffect(() => {
    if (!memberId) return;
    setReadings([]);
    setMedicines([]);
    setActiveTab('logs');
    setLogFilter('all');
    setEditingReadingId(null);
    setShowDoctorReport(false);

    const signal = { cancelled: false };
    fetchMemberRecords(memberId, signal);
    return () => {
      signal.cancelled = true;
    };
  }, [memberId, fetchMemberRecords]);

  // Refetch silently when parent adds a medicine or mutates member data
  useEffect(() => {
    if (!memberId || refreshSignal === 0) return;
    const signal = { cancelled: false };
    fetchMemberRecords(memberId, signal);
    return () => {
      signal.cancelled = true;
    };
  }, [memberId, refreshSignal, fetchMemberRecords]);

  // Escape key handler & body scroll lock
  useEffect(() => {
    if (!member) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showDoctorReport) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [member, showDoctorReport, onClose]);

  const latestBp = useMemo(() => readings.find((r) => r.type === 'bp') || null, [readings]);
  const latestSugar = useMemo(() => readings.find((r) => r.type === 'sugar') || null, [readings]);
  const latestWeight = useMemo(() => readings.find((r) => r.type === 'weight') || null, [readings]);

  const bmiData = useMemo(() => {
    if (
      !latestWeight?.weightKg ||
      latestWeight.weightKg <= 0 ||
      !member?.heightCm ||
      member.heightCm <= 0
    ) {
      return null;
    }
    return bmiInfo(latestWeight.weightKg, member.heightCm);
  }, [latestWeight, member?.heightCm]);

  const filteredReadings = useMemo(() => {
    if (logFilter === 'all') return readings;
    return readings.filter((r) => r.type === (logFilter as ReadingType));
  }, [readings, logFilter]);

  if (!member) return null;

  const age = computeAgeFromDob(member.dob);
  const statusCloud = computeMemberStatusCloud(member, readings, medicines);

  const handleSaveReadingNote = async (reading: Reading) => {
    setSavingReadingId(reading.id);
    try {
      const updated = await api.updateReading(reading.id, { note: editNoteDraft.trim() });
      setReadings((prev) =>
        prev.map((r) => (r.id === reading.id ? { ...r, note: updated?.note ?? editNoteDraft.trim() } : r))
      );
      setEditingReadingId(null);
      onDataChanged?.();
    } catch (err) {
      console.error('Failed to update reading note:', err);
    } finally {
      setSavingReadingId(null);
    }
  };

  const handleDeleteReading = async (readingId: string) => {
    setDeletingReadingId(readingId);
    try {
      await api.deleteReading(readingId);
      setReadings((prev) => prev.filter((r) => r.id !== readingId));
      onDataChanged?.();
    } catch (err) {
      console.error('Failed to delete reading:', err);
    } finally {
      setDeletingReadingId(null);
    }
  };

  const handleToggleMedTaken = async (medId: string) => {
    try {
      const updated = await api.toggleMedicineTaken(medId);
      setMedicines((prev) =>
        prev.map((m) => (m.id === medId ? { ...m, takenToday: updated?.takenToday ?? !m.takenToday } : m))
      );
      onDataChanged?.();
    } catch (err) {
      console.error('Failed to toggle medicine:', err);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/45 dark:bg-black/70 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-label={`${member.name} Health Register`}
        onClick={onClose}
      >
        <aside
          onClick={(e) => e.stopPropagation()}
          className="drawer-enter-desktop w-full sm:max-w-[480px] h-[92vh] sm:h-full bg-white dark:bg-[#0F0F0F] border-t sm:border-t-0 sm:border-l border-slate-900/[0.08] dark:border-[#1F1F1F] rounded-t-[24px] sm:rounded-none sm:rounded-l-[24px] shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Mobile sheet drag handle */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
            <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-[#2C2C2E]" />
          </div>

          {/* 1. TOP DRAWER HEADER */}
          <div className="px-5 pt-4 pb-4 border-b border-slate-900/[0.07] dark:border-[#1F1F1F] shrink-0">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#A1A1AA]">
                {language === 'hi' ? 'सदस्य स्वास्थ्य रजिस्टर' : 'Member Health Register'}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close health register"
                className="w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1C] hover:bg-slate-200 dark:hover:bg-[#262629] text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-start gap-3.5">
              <MemberAvatar member={member} size="lg" isSelected animated />
              <div className="min-w-0 flex-1">
                <h3 className="text-xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight truncate">
                  {member.name}
                </h3>
                <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] mt-0.5 leading-relaxed">
                  <span>{member.relation}</span>
                  {age !== null && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="tabular-nums">Age {age}</span>
                    </>
                  )}
                  <span aria-hidden="true"> · </span>
                  <span>{member.hasLogin ? 'Has Login' : 'No-Login Elder Profile'}</span>
                  {member.conditions && member.conditions.length > 0 && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span>{member.conditions.join(', ')}</span>
                    </>
                  )}
                </p>

                <div className="mt-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold ${STATUS_CLOUD_STYLES[statusCloud.tone]}`}
                  >
                    <span className="status-emoji-live leading-none" aria-hidden="true">
                      {statusCloud.emoji}
                    </span>
                    <span className="tabular-nums">{statusCloud.label}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* 2. PRIMARY ACTION STRIP */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate(`/add-reading?memberId=${member.id}`)}
                className="h-10 px-3.5 rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs active:scale-[0.98] transition-all whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Reading</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenAddMedicine(member.id)}
                className="h-10 px-3.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs active:scale-[0.98] transition-all whitespace-nowrap"
              >
                <Pill className="w-3.5 h-3.5" />
                <span>Add Medicine</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenExportRx(member.id)}
                className="h-10 px-3 rounded-xl bg-[#F2F2F7] dark:bg-[#171719] hover:bg-slate-200/80 dark:hover:bg-[#222226] text-[#0E1B2C] dark:text-[#F8FAFC] border border-slate-900/[0.06] dark:border-[#242428] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#14B8A6]" />
                <span>Export Rx</span>
              </button>

              <button
                type="button"
                onClick={() => setShowDoctorReport(true)}
                className="h-10 px-3 rounded-xl bg-[#F2F2F7] dark:bg-[#171719] hover:bg-slate-200/80 dark:hover:bg-[#222226] text-[#0E1B2C] dark:text-[#F8FAFC] border border-slate-900/[0.06] dark:border-[#242428] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Stethoscope className="w-3.5 h-3.5 text-[#FF6B2B]" />
                <span>Vitals Report</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(hideManagerControls ? '/me' : `/member/${member.id}`);
                }}
                className="h-10 px-3 rounded-xl bg-[#F2F2F7] dark:bg-[#171719] hover:bg-slate-200/80 dark:hover:bg-[#222226] text-[#0E1B2C] dark:text-[#F8FAFC] border border-slate-900/[0.06] dark:border-[#242428] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5 text-[#64748B] dark:text-[#A1A1AA]" />
                <span>Edit Profile</span>
              </button>
            </div>
          </div>

          {/* SCROLLABLE BODY */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {/* 3. LATEST VITALS SNAPSHOT (3-Column Mini Grid) */}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2">
                Latest Vitals
              </p>

              <div className="grid grid-cols-3 gap-2">
                {/* Blood Pressure */}
                <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#141416] border border-slate-900/[0.07] dark:border-[#1F1F1F] flex flex-col justify-between min-h-[96px]">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] truncate">
                      Blood Pressure
                    </span>
                  </div>
                  {loading ? (
                    <div className="h-5 w-16 rounded bg-slate-200 dark:bg-[#222224] animate-pulse my-1.5" />
                  ) : latestBp ? (
                    <>
                      <p className="text-[15px] font-extrabold text-[#0E1B2C] dark:text-white tabular-nums leading-tight mt-1">
                        {latestBp.systolic}/{latestBp.diastolic}
                        <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] ml-0.5">
                          mmHg
                        </span>
                      </p>
                      <div className="mt-1.5 flex flex-col gap-1">
                        <span className="text-[10px] font-medium text-[#64748B] dark:text-[#A1A1AA] truncate tabular-nums">
                          {formatDateTime(latestBp.takenAt)}
                        </span>
                        <div className="self-start">{renderStatusPill(latestBp.status, language)}</div>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs font-medium text-[#94A3B8] dark:text-[#71717A] mt-2">
                      No readings yet
                    </p>
                  )}
                </div>

                {/* Blood Sugar */}
                <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#141416] border border-slate-900/[0.07] dark:border-[#1F1F1F] flex flex-col justify-between min-h-[96px]">
                  <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] truncate">
                    Blood Sugar
                  </span>
                  {loading ? (
                    <div className="h-5 w-14 rounded bg-slate-200 dark:bg-[#222224] animate-pulse my-1.5" />
                  ) : latestSugar ? (
                    <>
                      <p className="text-[15px] font-extrabold text-[#0E1B2C] dark:text-white tabular-nums leading-tight mt-1">
                        {latestSugar.sugar}
                        <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] ml-0.5">
                          mg/dL
                        </span>
                      </p>
                      <div className="mt-1.5 flex flex-col gap-1">
                        <span className="text-[10px] font-medium text-[#64748B] dark:text-[#A1A1AA] truncate capitalize">
                          {latestSugar.sugarContext ? latestSugar.sugarContext.replace('_', ' ') : 'Random'}
                        </span>
                        <div className="self-start">{renderStatusPill(latestSugar.status, language)}</div>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs font-medium text-[#94A3B8] dark:text-[#71717A] mt-2">
                      No readings yet
                    </p>
                  )}
                </div>

                {/* Weight & Asian BMI */}
                <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#141416] border border-slate-900/[0.07] dark:border-[#1F1F1F] flex flex-col justify-between min-h-[96px]">
                  <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] truncate">
                    Asian BMI
                  </span>
                  {loading ? (
                    <div className="h-5 w-12 rounded bg-slate-200 dark:bg-[#222224] animate-pulse my-1.5" />
                  ) : latestWeight && bmiData ? (
                    <>
                      <p className="text-[15px] font-extrabold text-[#0E1B2C] dark:text-white tabular-nums leading-tight mt-1">
                        {bmiData.bmi}
                        <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] ml-0.5">
                          kg/m²
                        </span>
                      </p>
                      <div className="mt-1.5 flex flex-col gap-1">
                        <span className="text-[10px] font-medium text-[#64748B] dark:text-[#A1A1AA] truncate tabular-nums">
                          {latestWeight.weightKg} kg
                        </span>
                        <div className="self-start">{renderStatusPill(bmiData.status, language)}</div>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs font-medium text-[#94A3B8] dark:text-[#71717A] mt-2">
                      No weight yet
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* 4. APPLE 3-TAB SEGMENTED REGISTER SWITCHER */}
            <div
              role="tablist"
              aria-label="Member register sections"
              className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#F2F2F7] dark:bg-[#171719] border border-slate-900/[0.05] dark:border-[#1F1F1F]"
            >
              {(
                [
                  { id: 'logs', label: `Health Logs (${readings.length})` },
                  { id: 'medicines', label: `Medicines (${medicines.length})` },
                  { id: 'profile', label: 'Profile & Details' },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[38px] px-2 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer truncate ${
                      active
                        ? 'bg-white dark:bg-[#0F0F0F] text-[#0E1B2C] dark:text-white shadow-xs'
                        : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {loadError && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] dark:bg-[#EF4444]/15 text-[#B91C1C] dark:text-[#FCA5A5] text-xs font-semibold">
                {loadError}
              </div>
            )}

            {/* TAB 1: HEALTH LOGS */}
            {activeTab === 'logs' && (
              <div className="space-y-3">
                {/* Quick Filter Strip (All / BP / Sugar / Weight) */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
                    Recent Register Logs
                  </span>
                  <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[#F2F2F7] dark:bg-[#171719]">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'bp', label: 'BP' },
                        { id: 'sugar', label: 'Sugar' },
                        { id: 'weight', label: 'Weight' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setLogFilter(f.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          logFilter === f.id
                            ? 'bg-white dark:bg-[#0F0F0F] text-[#0D9488] dark:text-[#14B8A6] shadow-2xs'
                            : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {loading ? (
                  <div className="divide-y divide-slate-900/[0.07] dark:divide-[#1F1F1F]">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="py-3.5 flex items-center justify-between gap-3">
                        <div className="space-y-2 flex-1">
                          <div className="h-4 w-40 rounded bg-slate-200 dark:bg-[#1E1E20] animate-pulse" />
                          <div className="h-3 w-28 rounded bg-slate-100 dark:bg-[#171719] animate-pulse" />
                        </div>
                        <div className="h-5 w-16 rounded-full bg-slate-100 dark:bg-[#171719] animate-pulse" />
                      </div>
                    ))}
                  </div>
                ) : filteredReadings.length === 0 ? (
                  <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-slate-900/[0.12] dark:border-[#242428] bg-[#F8FAFC] dark:bg-[#141416]">
                    <Activity className="w-7 h-7 text-[#94A3B8] mx-auto mb-2" />
                    <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                      {readings.length === 0 ? 'No health logs recorded yet' : `No ${logFilter.toUpperCase()} readings yet`}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-1 mb-4">
                      Start tracking {member.name}&apos;s blood pressure, sugar, or weight to build their clinical register.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate(`/add-reading?memberId=${member.id}`)}
                      className="h-10 px-4 rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Log First Reading</span>
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-900/[0.07] dark:divide-[#1F1F1F]">
                    {filteredReadings.map((r) => {
                      const isEditing = editingReadingId === r.id;
                      return (
                        <div key={r.id} className="py-3.5 first:pt-1">
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
                                {formatDateTime(r.takenAt)}
                              </p>
                              <p className="text-sm font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums mt-0.5">
                                {formatReadingHeadline(r)}
                              </p>
                              <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] mt-0.5 leading-snug">
                                {r.note ? `${r.statusText} · ${r.note}` : r.statusText}
                              </p>
                            </div>

                            <div className="flex flex-col items-end gap-1.5 shrink-0">
                              {renderStatusPill(r.status, language)}
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingReadingId(isEditing ? null : r.id);
                                    setEditNoteDraft(r.note || '');
                                  }}
                                  aria-label="Edit reading note"
                                  className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#0D9488] hover:bg-[#E6F7F5] dark:hover:bg-[#14B8A6]/15 cursor-pointer transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingReadingId === r.id}
                                  onClick={() => handleDeleteReading(r.id)}
                                  aria-label="Delete reading"
                                  className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#FEE2E2] dark:hover:bg-[#EF4444]/15 cursor-pointer transition-colors disabled:opacity-40"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>

                          {isEditing && (
                            <div className="mt-2.5 flex items-center gap-2">
                              <input
                                type="text"
                                value={editNoteDraft}
                                onChange={(e) => setEditNoteDraft(e.target.value)}
                                placeholder="Add context note (e.g. After morning walk)"
                                className="flex-1 h-9 rounded-lg border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141416] px-3 text-xs font-medium text-[#0E1B2C] dark:text-white focus:border-[#0D9488]"
                              />
                              <button
                                type="button"
                                disabled={savingReadingId === r.id}
                                onClick={() => handleSaveReadingNote(r)}
                                className="h-9 px-3 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                              >
                                {savingReadingId === r.id ? 'Saving...' : 'Save'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: MEDICINES */}
            {activeTab === 'medicines' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
                    Active Prescriptions
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenAddMedicine(member.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenExportRx(member.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      <span>Export Rx</span>
                    </button>
                  </div>
                </div>

                {loading ? (
                  <div className="space-y-3">
                    {[1, 2].map((n) => (
                      <div key={n} className="h-20 rounded-2xl bg-slate-100 dark:bg-[#171719] animate-pulse" />
                    ))}
                  </div>
                ) : medicines.length === 0 ? (
                  <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-slate-900/[0.12] dark:border-[#242428] bg-[#F8FAFC] dark:bg-[#141416]">
                    <Pill className="w-7 h-7 text-[#94A3B8] mx-auto mb-2" />
                    <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                      No medicines prescribed yet
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-1 mb-4">
                      Add daily prescriptions to track timings and generate printable Rx cards.
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenAddMedicine(member.id)}
                      className="h-10 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pill className="w-3.5 h-3.5" />
                      <span>Add First Medicine</span>
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-900/[0.07] dark:divide-[#1F1F1F]">
                    {medicines.map((med) => (
                      <div key={med.id} className="py-3.5 first:pt-1 flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                              {med.name}
                            </h4>
                            <span className="text-xs font-bold text-[#FF6B2B] tabular-nums">
                              {med.strength || med.dose}
                            </span>
                            {med.condition && (
                              <span className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA]">
                                · {med.condition}
                              </span>
                            )}
                          </div>

                          {(med.genericName || (med.composition?.salts && med.composition.salts.length > 0)) && (
                            <p className="text-xs font-medium text-[#0D9488] dark:text-[#2DD4BF]">
                              {med.composition?.salts && med.composition.salts.length > 0
                                ? med.composition.salts.map((s) => `${s.name} ${s.amount}`).join(' + ')
                                : med.genericName}
                            </p>
                          )}

                          <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] flex items-center gap-1.5 tabular-nums">
                            <Clock className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#14B8A6] shrink-0" />
                            <span>
                              {med.times.join(', ')}
                              {med.instructions ? ` · ${med.instructions}` : ''}
                            </span>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleMedTaken(med.id)}
                          aria-label={med.takenToday ? 'Mark as not taken today' : 'Mark as taken today'}
                          className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 ${
                            med.takenToday
                              ? 'bg-[#DCFCE7] dark:bg-[#10B981]/20 text-[#047857] dark:text-[#34D399]'
                              : 'bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{med.takenToday ? 'Taken' : 'Mark'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: PROFILE & DETAILS */}
            {activeTab === 'profile' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-900/[0.07] dark:border-[#1F1F1F] bg-[#F8FAFC] dark:bg-[#141416] divide-y divide-slate-900/[0.06] dark:divide-[#1F1F1F] text-xs">
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#64748B] dark:text-[#A1A1AA]">Date of Birth</span>
                    <span className="font-bold text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums">
                      {member.dob ? `${member.dob}${age !== null ? ` (Age ${age})` : ''}` : 'Not set'}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#64748B] dark:text-[#A1A1AA]">Gender</span>
                    <span className="font-bold text-[#0E1B2C] dark:text-[#F8FAFC] capitalize">
                      {member.gender || 'Not specified'}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#64748B] dark:text-[#A1A1AA]">Height</span>
                    <span className="font-bold text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums">
                      {member.heightCm ? `${member.heightCm} cm` : 'Not set'}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#64748B] dark:text-[#A1A1AA]">Account Access</span>
                    <span
                      className={`font-bold ${
                        member.hasLogin
                          ? 'text-[#047857] dark:text-[#34D399]'
                          : 'text-[#B45309] dark:text-[#FBBF24]'
                      }`}
                    >
                      {member.hasLogin ? 'Has Login' : 'No-Login Elder Profile'}
                    </span>
                  </div>
                  <div className="px-4 py-3">
                    <span className="font-semibold text-[#64748B] dark:text-[#A1A1AA] block mb-1.5">
                      Documented Conditions
                    </span>
                    {member.conditions && member.conditions.length > 0 ? (
                      <p className="font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                        {member.conditions.join(' · ')}
                      </p>
                    ) : (
                      <p className="font-medium text-[#94A3B8] dark:text-[#71717A]">
                        Routine Monitoring (None recorded)
                      </p>
                    )}
                  </div>
                  <div className="px-4 py-3">
                    <span className="font-semibold text-[#64748B] dark:text-[#A1A1AA] block mb-1">
                      Emergency Contact
                    </span>
                    {member.emergencyContact?.phone ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                          {member.emergencyContact.name} ·{' '}
                          <span className="tabular-nums">{member.emergencyContact.phone}</span>
                        </span>
                        <a
                          href={`tel:${member.emergencyContact.phone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-1 text-[#0D9488] dark:text-[#14B8A6] font-bold hover:underline"
                        >
                          <Phone className="w-3 h-3" />
                          <span>Call</span>
                        </a>
                      </div>
                    ) : (
                      <p className="font-medium text-[#94A3B8] dark:text-[#71717A]">Not configured</p>
                    )}
                  </div>
                  {member.notes && (
                    <div className="px-4 py-3">
                      <span className="font-semibold text-[#64748B] dark:text-[#A1A1AA] block mb-1">
                        Care Notes
                      </span>
                      <p className="font-medium text-[#0E1B2C] dark:text-[#F8FAFC] leading-relaxed">
                        {member.notes}
                      </p>
                    </div>
                  )}
                </div>

                {/* Manager Actions */}
                {!hideManagerControls && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
                      Manager Controls
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {!member.hasLogin ? (
                        <button
                          type="button"
                          onClick={() => onOpenCreateLogin(member)}
                          className="min-h-[44px] px-3 rounded-xl bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF] hover:bg-[#D1F2EE] dark:hover:bg-[#0D9488]/30 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <UserPlus className="w-4 h-4" />
                          <span>Create Login</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenResetPassword(member)}
                          className="min-h-[44px] px-3 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC] hover:bg-slate-200/80 dark:hover:bg-[#262629] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <KeyRound className="w-4 h-4" />
                          <span>Reset Password</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          navigate(`/member/${member.id}`);
                        }}
                        className="min-h-[44px] px-3 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC] hover:bg-slate-200/80 dark:hover:bg-[#262629] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>Edit Full Profile</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenDeleteMember(member)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#FEE2E2] dark:bg-[#EF4444]/15 text-[#B91C1C] dark:text-[#FCA5A5] hover:bg-[#FECACA] dark:hover:bg-[#EF4444]/25 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Remove Member</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 5. STICKY DRAWER FOOTER */}
          <div className="px-5 py-3.5 border-t border-slate-900/[0.07] dark:border-[#1F1F1F] bg-white dark:bg-[#0F0F0F] shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(`/track?memberId=${member.id}`);
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#E6F7F5] dark:bg-[#0D9488]/20 hover:bg-[#CCFBF1] dark:hover:bg-[#0D9488]/30 text-[#0D9488] dark:text-[#2DD4BF] font-heading font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition-all"
            >
              <span>Open Full Trends & History</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </aside>
      </div>

      {/* Doctor PDF Modal */}
      {showDoctorReport && (
        <ShareDoctorReport
          member={member}
          readings={readings}
          medicines={medicines}
          onClose={() => setShowDoctorReport(false)}
        />
      )}
    </>
  );
};
