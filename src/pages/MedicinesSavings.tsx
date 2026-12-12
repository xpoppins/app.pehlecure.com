import {
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Pill,
  Plus,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AddMedicineModal } from '../components/AddMedicineModal';
import { ExportPrescriptionModal } from '../components/ExportPrescriptionModal';
import { MedicineSearchDirectory } from '../components/MedicineSearchDirectory';
import { TopHeader } from '../components/TopHeader';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import { Medicine } from '../types';

type ActiveTab = 'cabinet' | 'scanner' | 'directory';
type DoseBucket = 'morning' | 'afternoon' | 'night' | 'as_needed';

interface DoseEntry {
  doseKey: string;
  medicine: Medicine;
  bucket: DoseBucket;
  timeLabel: string;
  memberName: string;
}

const NOTIFY_STORAGE_KEY = 'pehleCURE_meds_notify_v1';

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDailyChecklistStorageKey(userId: string): string {
  return `pehleCURE_dose_log_${userId}_${getTodayDateKey()}`;
}

function classifyTimeSlot(timeStr: string, instructions?: string): DoseBucket {
  const raw = `${timeStr || ''} ${instructions || ''}`.toLowerCase();

  if (
    raw.includes('as needed') ||
    raw.includes('sos') ||
    raw.includes('when needed') ||
    raw.includes('if fever') ||
    raw.includes('if pain')
  ) {
    return 'as_needed';
  }

  // Parse explicit HH:MM AM/PM
  const match = raw.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
  if (match) {
    let hr = parseInt(match[1], 10);
    const mer = match[3].toLowerCase();
    if (mer === 'pm' && hr !== 12) hr += 12;
    if (mer === 'am' && hr === 12) hr = 0;
    if (hr >= 4 && hr < 12) return 'morning';
    if (hr >= 12 && hr < 17) return 'afternoon';
    return 'night';
  }

  if (raw.includes('morning') || raw.includes('breakfast') || raw.includes('empty stomach')) {
    return 'morning';
  }
  if (raw.includes('afternoon') || raw.includes('lunch') || raw.includes('noon')) {
    return 'afternoon';
  }
  if (raw.includes('night') || raw.includes('dinner') || raw.includes('bedtime') || raw.includes('evening')) {
    return 'night';
  }
  return 'morning';
}

function formatCompositionSummary(med: Medicine): string {
  if (med.composition?.salts && med.composition.salts.length > 0) {
    return med.composition.salts
      .map((s) => `${s.name}${s.amount ? ` ${s.amount}` : ''}`)
      .join(' + ');
  }
  if (med.genericName && med.genericName.toLowerCase() !== med.name.toLowerCase()) {
    return med.strength ? `${med.genericName} (${med.strength})` : med.genericName;
  }
  return med.dose || med.strength || 'Prescribed dosage';
}

export const MedicinesSavings: React.FC = () => {
  const { user, members, currentMember, isManager } = useAuth();
  const { language } = usePreferences();

  const [activeTab, setActiveTab] = useState<ActiveTab>('cabinet');

  // Role-scoped member filter: Manager can pick 'all' or any member; Member strictly locked to own memberId
  const [selectedMemberFilter, setSelectedMemberFilter] = useState<string>(
    isManager ? 'all' : user?.memberId || currentMember?.id || ''
  );

  useEffect(() => {
    if (!isManager) {
      setSelectedMemberFilter(user?.memberId || currentMember?.id || '');
    }
  }, [isManager, user?.memberId, currentMember?.id]);

  // Real medicines state
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedMedicineId, setSelectedMedicineId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  // Modals
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [addModalMemberId, setAddModalMemberId] = useState<string | undefined>(undefined);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [exportMemberId, setExportMemberId] = useState<string | undefined>(undefined);

  // Daily taken checklist state (persisted per user per day)
  const [takenMap, setTakenMap] = useState<Record<string, boolean>>(() => {
    try {
      const stored = localStorage.getItem(getDailyChecklistStorageKey(user?.id || 'guest'));
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  // Early-access notification preferences for Coming Soon tools
  const [notifyPrefs, setNotifyPrefs] = useState<{
    scanner: boolean;
    compare: boolean;
    directory: boolean;
  }>(() => {
    try {
      const saved = localStorage.getItem(NOTIFY_STORAGE_KEY);
      return saved ? JSON.parse(saved) : { scanner: false, compare: false, directory: false };
    } catch {
      return { scanner: false, compare: false, directory: false };
    }
  });

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2800);
  };

  const handleNotifyToggle = (key: 'scanner' | 'compare' | 'directory') => {
    setNotifyPrefs((prev) => {
      const next = { ...prev, [key]: true };
      try {
        localStorage.setItem(NOTIFY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota issues
      }
      return next;
    });
    showToast(
      language === 'hi'
        ? 'हम लॉन्च होते ही आपको सबसे पहले सूचित करेंगे'
        : "You'll be notified first when this feature launches"
    );
  };

  // Load real prescriptions strictly respecting role privacy
  const fetchMedicines = useCallback(async () => {
    setLoading(true);
    try {
      const targetMemberId = !isManager
        ? user?.memberId || currentMember?.id
        : selectedMemberFilter === 'all'
        ? undefined
        : selectedMemberFilter;

      const list = await api.getMedicines(targetMemberId);
      const safeList: Medicine[] = Array.isArray(list) ? list : [];

      // Client-side defense-in-depth for normal members
      const scopedList = !isManager
        ? safeList.filter((m) => m.memberId === (user?.memberId || currentMember?.id))
        : safeList;

      setMedicines(scopedList);
      setSelectedMedicineId((prev) => {
        if (prev && scopedList.some((m) => m.id === prev)) return prev;
        return scopedList[0]?.id || null;
      });
    } catch (err) {
      console.error('Failed to fetch medicines:', err);
      setMedicines([]);
    } finally {
      setLoading(false);
    }
  }, [isManager, selectedMemberFilter, user?.memberId, currentMember?.id]);

  useEffect(() => {
    fetchMedicines();
  }, [fetchMedicines]);

  // Member lookup map
  const memberNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of members) {
      map[m.id] = m.name.split(' ')[0];
    }
    return map;
  }, [members]);

  // Expand each active medicine into its scheduled daily dose timeline entries
  const doseEntries = useMemo<DoseEntry[]>(() => {
    const entries: DoseEntry[] = [];
    for (const med of medicines) {
      const times = Array.isArray(med.times) && med.times.length > 0 ? med.times : ['08:00 AM'];
      const memberName = memberNameMap[med.memberId] || user?.name?.split(' ')[0] || 'Member';
      times.forEach((timeLabel, idx) => {
        const bucket = classifyTimeSlot(timeLabel, med.instructions || med.usageTiming);
        entries.push({
          doseKey: `${med.id}__${idx}`,
          medicine: med,
          bucket,
          timeLabel: timeLabel || 'Daily',
          memberName,
        });
      });
    }
    return entries;
  }, [medicines, memberNameMap, user?.name]);

  const isDoseTaken = useCallback(
    (entry: DoseEntry): boolean => {
      if (entry.doseKey in takenMap) {
        return Boolean(takenMap[entry.doseKey]);
      }
      // Fall back to server takenToday boolean if user hasn't toggled local slot today
      return Boolean(entry.medicine.takenToday);
    },
    [takenMap]
  );

  const handleToggleDose = async (entry: DoseEntry) => {
    const nextValue = !isDoseTaken(entry);
    const updatedMap = { ...takenMap, [entry.doseKey]: nextValue };
    setTakenMap(updatedMap);
    try {
      localStorage.setItem(getDailyChecklistStorageKey(user?.id || 'guest'), JSON.stringify(updatedMap));
    } catch {
      // ignore storage errors
    }

    // Keep single-dose medicine backend flag synced gracefully
    const medTimesCount = entry.medicine.times?.length || 1;
    if (medTimesCount === 1 && Boolean(entry.medicine.takenToday) !== nextValue) {
      try {
        const updated = await api.toggleMedicineTaken(entry.medicine.id);
        setMedicines((prev) =>
          prev.map((m) => (m.id === entry.medicine.id ? { ...m, takenToday: updated.takenToday } : m))
        );
      } catch {
        // local state already updated cleanly
      }
    }
  };

  // Bucketed timeline sections & adherence math
  const groupedDoses = useMemo(() => {
    const buckets: Record<DoseBucket, DoseEntry[]> = {
      morning: [],
      afternoon: [],
      night: [],
      as_needed: [],
    };
    for (const entry of doseEntries) {
      buckets[entry.bucket].push(entry);
    }
    return buckets;
  }, [doseEntries]);

  const adherenceStats = useMemo(() => {
    const scheduled = doseEntries.filter((d) => d.bucket !== 'as_needed');
    const totalDue = scheduled.length;
    const totalTaken = scheduled.filter((d) => isDoseTaken(d)).length;
    const pct = totalDue > 0 ? Math.round((totalTaken / totalDue) * 100) : 0;

    const bucketStats = (b: DoseBucket) => {
      const list = groupedDoses[b];
      const taken = list.filter((d) => isDoseTaken(d)).length;
      return { total: list.length, taken };
    };

    return {
      totalDue,
      totalTaken,
      pct,
      morning: bucketStats('morning'),
      afternoon: bucketStats('afternoon'),
      night: bucketStats('night'),
    };
  }, [doseEntries, groupedDoses, isDoseTaken]);

  const selectedMedicine = useMemo(
    () => medicines.find((m) => m.id === selectedMedicineId) || medicines[0] || null,
    [medicines, selectedMedicineId]
  );

  const uniqueMembersInCabinet = useMemo(() => {
    return new Set(medicines.map((m) => m.memberId)).size;
  }, [medicines]);

  const handleDeleteMedicine = async (id: string) => {
    setDeleting(true);
    try {
      await api.deleteMedicine(id);
      setConfirmDeleteId(null);
      showToast(language === 'hi' ? 'दवाई हटा दी गई' : 'Prescription removed from cabinet');
      await fetchMedicines();
    } catch (err) {
      console.error('Failed to delete medicine:', err);
      showToast('Could not remove medicine. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const openExportFor = (memberId?: string) => {
    if (!isManager) {
      setExportMemberId(user?.memberId || currentMember?.id);
    } else if (memberId) {
      setExportMemberId(memberId);
    } else if (selectedMemberFilter !== 'all') {
      setExportMemberId(selectedMemberFilter);
    } else {
      setExportMemberId(selectedMedicine?.memberId || members[0]?.id);
    }
    setShowExportModal(true);
  };

  const defaultAddMemberId = !isManager
    ? user?.memberId || currentMember?.id
    : selectedMemberFilter !== 'all'
    ? selectedMemberFilter
    : currentMember?.id || members[0]?.id;

  const openAddFor = (memberId?: string) => {
    if (!isManager) {
      setAddModalMemberId(user?.memberId || currentMember?.id);
    } else {
      setAddModalMemberId(memberId || defaultAddMemberId);
    }
    setShowAddModal(true);
  };

  const BUCKET_META: Array<{ id: DoseBucket; label: string; labelHi: string; timeHint: string }> = [
    { id: 'morning', label: 'MORNING', labelHi: 'सुबह (MORNING)', timeHint: '07:00 – 11:30 AM' },
    { id: 'afternoon', label: 'AFTERNOON', labelHi: 'दोपहर (AFTERNOON)', timeHint: '12:00 – 04:30 PM' },
    { id: 'night', label: 'NIGHT', labelHi: 'रात (NIGHT)', timeHint: '05:00 – 11:00 PM' },
    { id: 'as_needed', label: 'AS NEEDED', labelHi: 'आवश्यकतानुसार (SOS)', timeHint: 'When required' },
  ];

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black pb-28 lg:pb-12 transition-colors">
      <TopHeader />

      {/* Lightweight Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-70 px-4 py-2.5 rounded-full bg-[#0E1B2C] text-white dark:bg-white dark:text-[#0E1B2C] text-xs font-semibold shadow-xl flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 text-left">
        {/* A. PAGE HEADER ROW */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[28px] sm:text-[34px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-[-0.025em] leading-tight">
              {language === 'hi' ? 'दवाइयाँ और बचत' : 'Medicines & Savings'}
            </h1>
            <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mt-1">
              {language === 'hi'
                ? 'परिवार का दवा कैबिनेट • दैनिक खुराक • जेनेरिक बचत'
                : 'FAMILY CABINET • DAILY DOSAGE • SAME-SALT SAVINGS'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => openExportFor()}
              className="min-h-[48px] px-4 py-2 rounded-xl bg-white dark:bg-[#0A0A0A] border border-slate-900/10 dark:border-[#1F1F1F] hover:border-[#0D9488] text-[#0E1B2C] dark:text-[#F8FAFC] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-2xs active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4 text-[#0D9488] dark:text-teal-400" />
              <span>{language === 'hi' ? 'पर्चा एक्सपोर्ट करें' : 'Export Rx'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="min-h-[48px] px-5 py-2 rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-sm shadow-[#FF6B2B]/25 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" strokeWidth={2.6} />
              <span>{language === 'hi' ? 'दवाई जोड़ें' : 'Add Medicine'}</span>
            </button>
          </div>
        </div>

        {/* B. SUB-HEADER CONTROLS ROW: 3-Tab Segmented Switcher + Role-Scoped Member Filter */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Apple-Style 3-Tab Segmented Control */}
          <div
            role="tablist"
            aria-label="Medicines and savings workspace views"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#E5E5EA]/70 dark:bg-neutral-900 border border-slate-900/[0.05] dark:border-[#1F1F1F] overflow-x-auto max-w-full"
          >
            {(
              [
                {
                  id: 'cabinet',
                  label: language === 'hi' ? 'परिवार कैबिनेट व शेड्यूल' : 'Family Cabinet & Schedule',
                },
                {
                  id: 'scanner',
                  label: language === 'hi' ? 'AI स्कैन व प्राइस तुलना' : 'AI Rx Scan & Price Compare',
                },
                {
                  id: 'directory',
                  label: language === 'hi' ? 'सॉल्ट डायरेक्टरी' : 'Salt Directory',
                },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs sm:text-[13px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-white dark:bg-[#0A0A0A] text-[#0E1B2C] dark:text-[#F8FAFC] shadow-xs'
                      : 'text-[#475569] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Member Filter Pills (Manager Only) OR Personal Profile Label (Normal Member) */}
          {isManager ? (
            <div
              role="group"
              aria-label="Filter prescriptions by family member"
              className="flex items-center gap-2 overflow-x-auto pb-0.5"
            >
              <button
                type="button"
                onClick={() => setSelectedMemberFilter('all')}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedMemberFilter === 'all'
                    ? 'bg-[#0E1B2C] text-white dark:bg-white dark:text-[#0E1B2C]'
                    : 'bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.08] dark:border-[#1F1F1F] text-[#475569] dark:text-[#A1A1AA] hover:border-[#0D9488]'
                }`}
              >
                {language === 'hi' ? 'पूरा परिवार' : 'All Family'}
              </button>

              {members.map((member) => {
                const isSelected = selectedMemberFilter === member.id;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setSelectedMemberFilter(member.id)}
                    className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#0D9488] text-white shadow-2xs'
                        : 'bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.08] dark:border-[#1F1F1F] text-[#475569] dark:text-[#A1A1AA] hover:border-[#0D9488]'
                    }`}
                  >
                    {member.name.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] text-xs font-semibold text-[#475569] dark:text-[#A1A1AA] self-start">
              <ShieldCheck className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
              <span>
                {language === 'hi' ? 'व्यक्तिगत दवा कैबिनेट:' : 'Personal Cabinet:'}{' '}
                <strong className="text-[#0E1B2C] dark:text-white">
                  {user?.name?.split(' ')[0] || 'You'}
                </strong>
              </span>
            </div>
          )}
        </div>

        {/* ================================================================
            TAB 1: FAMILY CABINET & SCHEDULE (100% LIVE)
           ================================================================ */}
        {activeTab === 'cabinet' && (
          <div className="space-y-5">
            {/* Top 2-Column Summary Bento */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
              {/* Card 1: Today's Adherence */}
              <div className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs sm:text-sm font-bold text-[#475569] dark:text-[#A1A1AA]">
                    {language === 'hi' ? 'आज की खुराक प्रगति' : "Today's Adherence"}
                  </p>
                  <span className="text-xs font-bold text-[#0D9488] dark:text-teal-400 tabular-nums">
                    {adherenceStats.pct}%
                  </span>
                </div>

                <div>
                  <p className="text-2xl sm:text-[28px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tabular-nums tracking-tight">
                    {adherenceStats.totalDue === 0
                      ? language === 'hi'
                        ? 'कोई खुराक निर्धारित नहीं'
                        : '0 Scheduled Doses'
                      : language === 'hi'
                      ? `${adherenceStats.totalDue} में से ${adherenceStats.totalTaken} खुराक ली गई`
                      : `${adherenceStats.totalTaken} of ${adherenceStats.totalDue} Doses Taken`}
                  </p>

                  {/* Medical Teal Progress Bar */}
                  <div className="h-3 w-full rounded-full bg-[#E5E5EA] dark:bg-[#1C1C1E] overflow-hidden mt-3">
                    <div
                      className="h-full rounded-full bg-[#0D9488] transition-all duration-300"
                      style={{ width: `${adherenceStats.pct}%` }}
                    />
                  </div>
                </div>

                {/* Morning / Afternoon / Night Breakdown */}
                <div className="flex items-center gap-4 flex-wrap text-xs font-medium text-[#475569] dark:text-[#A1A1AA] tabular-nums pt-0.5">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        adherenceStats.morning.total > 0 &&
                        adherenceStats.morning.taken === adherenceStats.morning.total
                          ? 'text-[#0D9488] dark:text-teal-400'
                          : 'text-[#94A3B8]'
                      }`}
                    />
                    <span>
                      Morning: {adherenceStats.morning.taken} of {adherenceStats.morning.total} taken
                    </span>
                  </span>

                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        adherenceStats.afternoon.total > 0 &&
                        adherenceStats.afternoon.taken === adherenceStats.afternoon.total
                          ? 'text-[#0D9488] dark:text-teal-400'
                          : 'text-[#94A3B8]'
                      }`}
                    />
                    <span>
                      Afternoon: {adherenceStats.afternoon.taken} of {adherenceStats.afternoon.total}{' '}
                      taken
                    </span>
                  </span>

                  <span className="inline-flex items-center gap-1.5">
                    <Clock
                      className={`w-3.5 h-3.5 ${
                        adherenceStats.night.total > 0 &&
                        adherenceStats.night.taken === adherenceStats.night.total
                          ? 'text-[#0D9488] dark:text-teal-400'
                          : 'text-[#94A3B8]'
                      }`}
                    />
                    <span>
                      Night: {adherenceStats.night.taken} of {adherenceStats.night.total}{' '}
                      {adherenceStats.night.taken < adherenceStats.night.total ? 'pending' : 'taken'}
                    </span>
                  </span>
                </div>
              </div>

              {/* Card 2: Active Family Cabinet + Coming Soon Savings Teaser */}
              <div className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-[#475569] dark:text-[#A1A1AA]">
                      {language === 'hi' ? 'सक्रिय परिवार कैबिनेट' : 'Active Family Cabinet'}
                    </p>
                    <p className="text-2xl sm:text-[28px] font-extrabold text-[#0D9488] dark:text-teal-400 font-heading tabular-nums tracking-tight mt-1">
                      {medicines.length}{' '}
                      <span className="text-lg sm:text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                        {medicines.length === 1 ? 'Active Prescription' : 'Active Prescriptions'}
                      </span>
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-1">
                      {isManager && selectedMemberFilter === 'all'
                        ? `Tracked across ${uniqueMembersInCabinet || 0} family ${
                            uniqueMembersInCabinet === 1 ? 'member' : 'members'
                          }`
                        : `Active daily schedule for ${
                            memberNameMap[selectedMemberFilter] ||
                            user?.name?.split(' ')[0] ||
                            'selected profile'
                          }`}
                    </p>
                  </div>

                  <div className="w-11 h-11 rounded-2xl bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400 flex items-center justify-center shrink-0">
                    <Pill className="w-5 h-5" />
                  </div>
                </div>

                {/* Clickable Teaser Pill linking to Tab 2 */}
                <button
                  type="button"
                  onClick={() => setActiveTab('scanner')}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#E6F7F5]/85 hover:bg-[#CCFBF1]/80 dark:bg-teal-950/40 dark:hover:bg-teal-950/60 border border-[#0D9488]/20 dark:border-teal-800/60 text-[#0F766E] dark:text-teal-300 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 min-w-0 truncate">
                    <Sparkles className="w-4 h-4 shrink-0 text-[#0D9488] dark:text-teal-400" />
                    <span className="truncate">
                      Same-Salt Savings &amp; Price Compare — Coming Soon
                    </span>
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </section>

            {/* Main 2-Column Workspace: Dosage Timeline (Left) + Medicine Details & Safety (Right) */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
              {/* Left Card (7/12): Today's Dosage Timeline */}
              <div className="lg:col-span-7 rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                      {language === 'hi' ? 'आज की खुराक समय-सारणी' : "Today's Dosage Timeline"}
                    </h2>
                    <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                      Tap a medicine to inspect details, or tap the checkmark when taken
                    </p>
                  </div>
                </div>

                {loading ? (
                  <div className="py-12 text-center text-sm font-medium text-[#64748B] dark:text-[#A1A1AA]">
                    Loading prescriptions...
                  </div>
                ) : medicines.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#242428] bg-[#F8FAFC] dark:bg-[#121214] p-8 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400 flex items-center justify-center mx-auto">
                      <Pill className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                      {language === 'hi' ? 'अभी कोई दवाई नहीं जुड़ी है' : 'No medicines in this cabinet yet'}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#A1A1AA] max-w-sm mx-auto">
                      Add daily prescriptions to track Morning, Afternoon, and Night doses and export
                      clean doctor Rx sheets.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowAddModal(true)}
                      className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm cursor-pointer"
                    >
                      <Plus className="w-4 h-4" strokeWidth={2.5} />
                      <span>{language === 'hi' ? 'पहली दवाई जोड़ें' : 'Add First Medicine'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {BUCKET_META.map((bucketInfo) => {
                      const items = groupedDoses[bucketInfo.id];
                      if (items.length === 0) return null;

                      return (
                        <div key={bucketInfo.id} className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 px-0.5">
                            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.07em] text-[#64748B] dark:text-[#A1A1AA]">
                              {language === 'hi' ? bucketInfo.labelHi : bucketInfo.label}
                              <span className="font-semibold text-[#94A3B8] dark:text-[#71717A]">
                                {' '}
                                • {bucketInfo.timeHint}
                              </span>
                            </h3>
                            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
                              {items.filter((i) => isDoseTaken(i)).length}/{items.length}
                            </span>
                          </div>

                          <div className="space-y-2.5">
                            {items.map((entry) => {
                              const taken = isDoseTaken(entry);
                              const isSelected = selectedMedicine?.id === entry.medicine.id;
                              const saltSub = formatCompositionSummary(entry.medicine);

                              return (
                                <div
                                  key={entry.doseKey}
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => setSelectedMedicineId(entry.medicine.id)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      setSelectedMedicineId(entry.medicine.id);
                                    }
                                  }}
                                  className={`rounded-2xl border p-3.5 sm:p-4 flex items-center justify-between gap-3 transition-all cursor-pointer ${
                                    isSelected
                                      ? 'bg-[#F0FDFA] dark:bg-teal-950/25 border-[#0D9488] dark:border-teal-600/80 shadow-2xs'
                                      : 'bg-[#F8FAFC] dark:bg-[#111113] border-slate-900/[0.07] dark:border-[#1F1F1F] hover:border-[#0D9488]/50'
                                  }`}
                                >
                                  <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <p
                                        className={`text-sm sm:text-[15px] font-extrabold font-heading truncate ${
                                          taken
                                            ? 'text-[#475569] dark:text-[#A1A1AA]'
                                            : 'text-[#0E1B2C] dark:text-[#F8FAFC]'
                                        }`}
                                      >
                                        {entry.medicine.name}
                                      </p>
                                      <span className="text-xs font-semibold text-[#0D9488] dark:text-teal-400 tabular-nums">
                                        {entry.timeLabel}
                                      </span>
                                    </div>

                                    <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] truncate">
                                      {saltSub} · <strong className="font-semibold text-[#475569] dark:text-[#CBD5E1]">{entry.memberName}</strong>
                                      {entry.medicine.instructions
                                        ? ` · ${entry.medicine.instructions}`
                                        : ''}
                                    </p>
                                  </div>

                                  {/* Large Elder-Friendly 48px Touch Target Checkmark Button */}
                                  <button
                                    type="button"
                                    aria-pressed={taken}
                                    aria-label={
                                      taken
                                        ? `Mark ${entry.medicine.name} as pending`
                                        : `Mark ${entry.medicine.name} as taken`
                                    }
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleToggleDose(entry);
                                    }}
                                    className="w-12 h-12 -mr-1.5 flex items-center justify-center shrink-0 cursor-pointer group"
                                  >
                                    <span
                                      className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all ${
                                        taken
                                          ? 'bg-[#0D9488] border-[#0D9488] text-white shadow-xs'
                                          : 'bg-white dark:bg-[#0A0A0A] border-slate-300 dark:border-[#3A3A3E] text-transparent group-hover:border-[#0D9488]'
                                      }`}
                                    >
                                      <Check className="w-4.5 h-4.5" strokeWidth={2.8} />
                                    </span>
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right Card (5/12): Medicine Details & Safety Panel */}
              <div className="lg:col-span-5 rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-5">
                {!selectedMedicine ? (
                  <div className="py-10 text-center space-y-2">
                    <Pill className="w-8 h-8 text-[#94A3B8] mx-auto" />
                    <h2 className="text-base font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                      Medicine Details &amp; Safety
                    </h2>
                    <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                      Select any prescription from the timeline to inspect composition, timing, and
                      safety actions.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-[#0D9488] dark:text-teal-400">
                        Medicine Details &amp; Safety
                      </p>
                      <h2 className="text-lg sm:text-xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading leading-snug">
                        {selectedMedicine.name}
                      </h2>
                      <p className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                        Prescribed for{' '}
                        <strong className="text-[#0E1B2C] dark:text-white">
                          {memberNameMap[selectedMedicine.memberId] || user?.name?.split(' ')[0]}
                        </strong>
                        {selectedMedicine.dosageForm ? ` · ${selectedMedicine.dosageForm}` : ''}
                      </p>
                    </div>

                    {/* Structured Composition, Condition & Timing Metadata */}
                    <div className="space-y-3 pt-3 border-t border-slate-900/[0.07] dark:border-[#1F1F1F]">
                      <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] p-3.5 space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#64748B] dark:text-[#A1A1AA]">
                          Active Composition / Strength
                        </p>
                        <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                          {formatCompositionSummary(selectedMedicine)}
                        </p>
                        {selectedMedicine.dose && (
                          <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                            Dose: {selectedMedicine.dose}
                            {selectedMedicine.condition ? ` · ${selectedMedicine.condition}` : ''}
                          </p>
                        )}
                      </div>

                      <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] p-3.5 space-y-1.5">
                        <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#64748B] dark:text-[#A1A1AA]">
                          Dosage Timing &amp; Meal Instructions
                        </p>
                        <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-1.5 tabular-nums">
                          <Clock className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
                          <span>{(selectedMedicine.times || []).join(', ') || 'Daily'}</span>
                        </p>
                        <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                          {selectedMedicine.instructions ||
                            selectedMedicine.usageTiming ||
                            'Take as directed on your doctor prescription.'}
                        </p>
                      </div>

                      {selectedMedicine.precautions && selectedMedicine.precautions.length > 0 && (
                        <div className="rounded-xl bg-[#FFFBEB] dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/50 p-3.5 space-y-1">
                          <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#B45309] dark:text-amber-400">
                            Safety Reminder
                          </p>
                          <p className="text-xs text-[#92400E] dark:text-amber-200/90 leading-relaxed">
                            {selectedMedicine.precautions[0]}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Action Row: Export Rx & Safe Two-Step Delete */}
                    <div className="flex items-center gap-2.5 flex-wrap pt-1">
                      <button
                        type="button"
                        onClick={() => openExportFor(selectedMedicine.memberId)}
                        className="flex-1 min-h-[48px] px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-2xs cursor-pointer whitespace-nowrap"
                      >
                        <FileText className="w-4 h-4" />
                        <span>Export Rx</span>
                      </button>

                      {confirmDeleteId === selectedMedicine.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deleting}
                            onClick={() => handleDeleteMedicine(selectedMedicine.id)}
                            className="min-h-[48px] px-4 py-2 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            {deleting ? 'Removing...' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[48px] px-3 py-2 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1D] text-xs font-bold text-[#475569] dark:text-[#A1A1AA] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(selectedMedicine.id)}
                          className="min-h-[48px] px-4 py-2 rounded-xl bg-[#FEE2E2]/80 hover:bg-[#FEE2E2] dark:bg-red-500/15 dark:hover:bg-red-500/25 text-[#B91C1C] dark:text-red-300 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>

                    {/* Bottom Subtle Price Compare — Coming Soon Callout */}
                    <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.08] dark:border-[#1F1F1F] p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400" />
                          <span>Price Compare — Coming Soon</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('scanner')}
                          className="text-xs font-bold text-[#0D9488] dark:text-teal-400 hover:underline cursor-pointer"
                        >
                          Preview
                        </button>
                      </div>
                      <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] leading-relaxed">
                        Compare Branded vs. Jan Aushadhi &amp; online pharmacy prices soon. Always
                        confirm any switch with your doctor.
                      </p>
                    </div>
                  </>
                )}
              </div>
            </section>
          </div>
        )}

        {/* ================================================================
            TAB 2: AI RX SCAN & PRICE COMPARE (COMING SOON PANELS)
           ================================================================ */}
        {activeTab === 'scanner' && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            {/* Left Card: AI Prescription Scanner */}
            <div className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-6 sm:p-8 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400 text-[11px] font-extrabold tracking-[0.06em]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>COMING SOON</span>
                </div>

                {/* Clean Dashed Medical Teal Scan-Frame Illustration */}
                <div className="rounded-2xl border-2 border-dashed border-[#0D9488]/35 dark:border-teal-800/70 bg-[#F0FDFA]/60 dark:bg-teal-950/20 px-6 py-10 flex flex-col items-center justify-center text-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#0D0D0F] border border-[#0D9488]/20 dark:border-teal-800/60 text-[#0D9488] dark:text-teal-400 flex items-center justify-center shadow-xs">
                    <ScanLine className="w-7 h-7" />
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] dark:text-teal-300">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Snap Prescription • Auto-Extract &amp; Verify</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight [text-wrap:balance]">
                    AI Prescription Scanner — Coming Soon
                  </h2>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-[#64748B] dark:text-[#A1A1AA]">
                    Soon you’ll be able to snap a photo of any prescription to automatically add
                    medicines and find same-salt Jan Aushadhi savings.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 flex-wrap pt-2">
                {notifyPrefs.scanner ? (
                  <div className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#DCFCE7] dark:bg-emerald-950/50 border border-emerald-500/25 text-[#047857] dark:text-emerald-300 text-sm font-bold inline-flex items-center gap-2">
                    <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />
                    <span>You&apos;ll be notified first</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleNotifyToggle('scanner')}
                    className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-bold inline-flex items-center gap-2 shadow-xs active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Notify Me When Live</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] hover:bg-[#E5E5EA] dark:hover:bg-[#1F1F23] text-[#0E1B2C] dark:text-[#F8FAFC] text-sm font-semibold cursor-pointer"
                >
                  + Add Manually Now
                </button>
              </div>
            </div>

            {/* Right Card: Online Price Compare */}
            <div className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-6 sm:p-8 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF7ED] dark:bg-orange-950/50 text-[#C2410C] dark:text-orange-400 text-[11px] font-extrabold tracking-[0.06em]">
                  <Tag className="w-3.5 h-3.5" />
                  <span>COMING SOON</span>
                </div>

                <div className="space-y-2">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight [text-wrap:balance]">
                    Online Price Compare — Coming Soon
                  </h2>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-[#64748B] dark:text-[#A1A1AA]">
                    Soon you’ll be able to compare indicative prices across Jan Aushadhi and leading
                    online pharmacies to save up to 67% on exact same-salt generics.
                  </p>
                </div>

                {/* Tasteful Non-Interactive Preview Skeleton Bars */}
                <div
                  aria-label="Preview of upcoming price comparison layout"
                  className="rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-4 sm:p-5 space-y-4 select-none"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#475569] dark:text-[#A1A1AA]">
                      Same-Salt Comparison Preview
                    </span>
                    <span className="text-[11px] font-bold text-[#0D9488] dark:text-teal-400">
                      Launching Soon
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#475569] dark:text-[#A1A1AA]">
                        <span>Branded Avg. MRP</span>
                        <span className="tabular-nums text-[#64748B] dark:text-[#71717A]">
                          Indicative 100%
                        </span>
                      </div>
                      <div className="h-3 w-full rounded-full bg-slate-200 dark:bg-[#242428] overflow-hidden">
                        <div className="h-full w-full rounded-full bg-slate-400/70 dark:bg-slate-600" />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold text-[#047857] dark:text-emerald-400">
                        <span>Jan Aushadhi Same-Salt</span>
                        <span className="tabular-nums">Up to 67% less</span>
                      </div>
                      <div className="h-3 w-full rounded-full bg-[#DCFCE7] dark:bg-emerald-950/60 overflow-hidden">
                        <div className="h-full w-[33%] rounded-full bg-[#0D9488]" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {notifyPrefs.compare ? (
                  <div className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#DCFCE7] dark:bg-emerald-950/50 border border-emerald-500/25 text-[#047857] dark:text-emerald-300 text-sm font-bold inline-flex items-center gap-2">
                    <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />
                    <span>You&apos;ll be notified first</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleNotifyToggle('compare')}
                    className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-sm font-bold inline-flex items-center gap-2 shadow-xs active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <span>Notify Me When Live</span>
                  </button>
                )}

                <p className="text-xs text-[#64748B] dark:text-[#71717A]">
                  Always confirm any medicine switch with your doctor or pharmacist.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* ================================================================
            TAB 3: SALT DIRECTORY (CLINICAL MEDICINE & DRUG DIRECTORY)
           ================================================================ */}
        {activeTab === 'directory' && (
          <MedicineSearchDirectory
            onAddMedicineToMember={(_med, memId) => openAddFor(memId)}
          />
        )}
      </main>

      {/* Existing AddMedicineModal */}
      <AddMedicineModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={() => {
          setShowAddModal(false);
          fetchMedicines();
          showToast(language === 'hi' ? 'दवाई सफलतापूर्वक जोड़ी गई' : 'Medicine added to cabinet');
        }}
        initialMemberId={addModalMemberId || defaultAddMemberId}
      />

      {/* Existing ExportPrescriptionModal */}
      <ExportPrescriptionModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        memberId={exportMemberId}
        onOpenAddMedicine={() => {
          setShowExportModal(false);
          openAddFor(exportMemberId);
        }}
      />
    </div>
  );
};
