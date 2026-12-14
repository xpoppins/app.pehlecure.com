import {
  ArrowRight,
  Check,
  Download,
  FileText,
  Lightbulb,
  Pill,
  Plus,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AddMedicineModal } from '../components/AddMedicineModal';
import { AddSheet } from '../components/AddSheet';
import { ExportPrescriptionModal } from '../components/ExportPrescriptionModal';
import { FamilyStrip } from '../components/FamilyStrip';
import { HomeVitalsGraph } from '../components/HomeVitalsGraph';
import {
  clearProfilePromptDismissals,
  isDemoUser,
  isMemberProfileIncomplete,
  isProfilePromptDismissedThisSession,
  OnboardingModal,
} from '../components/OnboardingModal';
import { ProSidebar } from '../components/ProSidebar';
import { ScoreRing, StreakMetrics } from '../components/ScoreRing';
import { ShareDoctorReport } from '../components/ShareDoctorReport';
import { TopHeader } from '../components/TopHeader';
import { VitalCard } from '../components/VitalCard';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import { createOrder, getPaymentStatus, openRazorpayCheckout, verifyPayment } from '../services/payments';
import { HealthScoreDetails, HealthStatus, Medicine, Reading } from '../types';
import { readBootCache, writeBootCache } from '../utils/bootCache';
import { bmiInfo, calculateHealthScore } from '../utils/healthRules';

const ACTIVITY_DAYS_STORAGE_KEY = 'pehlecure_activity_days_v1';
const WEEK_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readStoredMemberDays(memberId: string): string[] {
  try {
    const raw = localStorage.getItem(ACTIVITY_DAYS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.[memberId]) ? parsed[memberId] : [];
  } catch {
    return [];
  }
}

function recordMemberActivityDay(memberId: string, dateKey: string): void {
  try {
    const raw = localStorage.getItem(ACTIVITY_DAYS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const existing = new Set<string>(Array.isArray(parsed?.[memberId]) ? parsed[memberId] : []);
    existing.add(dateKey);
    // Retain up to 90 recent dates per member to keep localStorage lightweight
    parsed[memberId] = Array.from(existing).sort().slice(-90);
    localStorage.setItem(ACTIVITY_DAYS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
}

export const Home: React.FC = () => {
  const navigate = useNavigate();
  const { user, isManager, members } = useAuth();
  const { language } = usePreferences();

  const [bootSnapshot] = useState(() => readBootCache(api.getToken()));

  const [activeMemberId, setActiveMemberId] = useState<string>(() => {
    if (!isManager && user?.memberId) return user.memberId;
    return bootSnapshot?.selectedMemberId || user?.memberId || members[0]?.id || '';
  });

  // Ensure normal members stay strictly locked to their own memberId and activeMemberId stays valid
  useEffect(() => {
    if (!isManager && user?.memberId) {
      if (activeMemberId !== user.memberId) {
        setActiveMemberId(user.memberId);
      }
      return;
    }
    if (members.length > 0 && (!activeMemberId || !members.some((m) => m.id === activeMemberId))) {
      setActiveMemberId(user?.memberId || members[0].id);
    }
  }, [isManager, user?.memberId, members, activeMemberId]);

  const [readings, setReadings] = useState<Reading[]>(
    () => bootSnapshot?.latestVitalsByMember?.[activeMemberId] || []
  );
  const [familyReadings, setFamilyReadings] = useState<Reading[]>(() => {
    if (!bootSnapshot?.latestVitalsByMember) return [];
    return Object.values(bootSnapshot.latestVitalsByMember).flat();
  });
  const [medicines, setMedicines] = useState<Medicine[]>(
    () => bootSnapshot?.activeMedsByMember?.[activeMemberId] || []
  );
  const [checklistItems, setChecklistItems] = useState<api.ChecklistItem[]>(() =>
    api.getTodayChecklist()
  );
  const [refreshTick, setRefreshTick] = useState(0);

  const [isAddSheetOpen, setIsAddSheetOpen] = useState(false);
  const [showDoctorReport, setShowDoctorReport] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const [premiumStatus, setPremiumStatus] = useState<{
    isPremium: boolean;
    premiumUntil: string | null;
    used: number;
    freeLimit: number;
    price: { amount: number; offer: boolean; regular: number };
    lastPayment: { amount: number; paymentId: string; paidAt: string; orderId: string } | null;
    memberSince: string | null;
  }>({
    isPremium: false,
    premiumUntil: null,
    used: 0,
    freeLimit: 5,
    price: { amount: 11100, offer: true, regular: 59900 },
    lastPayment: null,
    memberSince: null,
  });
  const [paying, setPaying] = useState(false);

  const [showAddMedModal, setShowAddMedModal] = useState(false);
  const [medModalMemberId, setMedModalMemberId] = useState<string>(activeMemberId);
  const [showExportRxModal, setShowExportRxModal] = useState(false);
  const [rxModalMemberId, setRxModalMemberId] = useState<string>(activeMemberId);

  const handleUpdatePaymentStatus = (data: any) => {
    if (data && data.price) {
      if (!data.price.amount || data.price.amount === 1100 || data.price.amount < 11100) {
        data.price.amount = 11100;
      }
      data.price.regular = 59900;
      data.price.offer = true;
    }
    setPremiumStatus(data);
  };

  const selfMember = useMemo(
    () => (user?.memberId ? members.find((m) => m.id === user.memberId) || null : null),
    [members, user?.memberId]
  );

  useEffect(() => {
    if (!user) {
      clearProfilePromptDismissals();
      setShowOnboarding(false);
      return;
    }

    const shouldPromptProfile =
      !isDemoUser(user) &&
      !user.onboardingCompleted &&
      Boolean(selfMember) &&
      isMemberProfileIncomplete(selfMember) &&
      !isProfilePromptDismissedThisSession(user.id);

    setShowOnboarding(shouldPromptProfile);
  }, [user, selfMember]);

  useEffect(() => {
    getPaymentStatus().then(handleUpdatePaymentStatus).catch(() => {});
  }, [user]);

  const handlePay = async () => {
    setPaying(true);
    try {
      const order = await createOrder();
      await openRazorpayCheckout(
        { orderId: order.orderId, amount: order.amount, currency: order.currency, keyId: order.keyId },
        { name: user?.name || '', email: user?.email || '' },
        async (resp) => {
          await verifyPayment({
            razorpay_order_id: resp.razorpay_order_id,
            razorpay_payment_id: resp.razorpay_payment_id,
            razorpay_signature: resp.razorpay_signature,
          });
          getPaymentStatus().then(handleUpdatePaymentStatus).catch(() => {});
          window.dispatchEvent(new Event('payment-success'));
        }
      );
    } catch (err) {
      console.error('Payment failed', err);
    } finally {
      setPaying(false);
    }
  };

  const loadData = useCallback(async () => {
    const scopedMemberId = !isManager ? user?.memberId || activeMemberId : activeMemberId;
    if (!scopedMemberId) {
      setReadings([]);
      setMedicines([]);
      return;
    }
    // Instantly show cached vitals/meds when switching members before network settles
    const cached = readBootCache(api.getToken());
    if (cached?.latestVitalsByMember?.[scopedMemberId]) {
      setReadings((prev) => (prev.length === 0 ? cached.latestVitalsByMember[scopedMemberId] : prev));
    }
    if (cached?.activeMedsByMember?.[scopedMemberId]) {
      setMedicines((prev) => (prev.length === 0 ? cached.activeMedsByMember[scopedMemberId] : prev));
    }

    try {
      const [memberReadings, memberMeds] = await Promise.all([
        api.getReadings({ memberId: scopedMemberId }),
        api.getMedicines(scopedMemberId),
      ]);
      const safeReadings = Array.isArray(memberReadings) ? memberReadings : [];
      const safeMeds = Array.isArray(memberMeds) ? memberMeds : [];
      setReadings(safeReadings);
      setMedicines(safeMeds);

      writeBootCache(api.getToken(), {
        selectedMemberId: scopedMemberId,
        latestVitalsForMember: { memberId: scopedMemberId, readings: safeReadings },
        activeMedsForMember: { memberId: scopedMemberId, medicines: safeMeds },
      });

      if (isManager) {
        api.getReadings()
          .then((all) => setFamilyReadings(Array.isArray(all) ? all : []))
          .catch(() => {});
      }
    } catch (err) {
      console.error('Failed to load summary data:', err);
    }
  }, [activeMemberId, isManager, user?.memberId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const onReadingSaved = () => {
      loadData();
      setRefreshTick((t) => t + 1);
    };
    window.addEventListener('pehle-reading-saved', onReadingSaved);
    return () => window.removeEventListener('pehle-reading-saved', onReadingSaved);
  }, [loadData]);

  const handleRefreshAll = () => {
    loadData();
    setRefreshTick((t) => t + 1);
  };

  const handleToggleMedicine = async (medId: string) => {
    const targetMed = medicines.find((m) => m.id === medId);
    const willBeTaken = !targetMed?.takenToday;
    setMedicines((prev) =>
      prev.map((m) => (m.id === medId ? { ...m, takenToday: !m.takenToday } : m))
    );
    if (willBeTaken && activeMemberId) {
      recordMemberActivityDay(activeMemberId, toLocalDateKey(new Date()));
      setRefreshTick((t) => t + 1);
    }
    try {
      const updated = await api.toggleMedicineTaken(medId);
      setMedicines((prev) =>
        prev.map((m) => (m.id === medId ? { ...m, takenToday: updated.takenToday } : m))
      );
    } catch {
      loadData();
    }
  };

  const handleToggleChecklist = (id: string) => {
    const updated = api.toggleChecklistItem(id);
    setChecklistItems(updated);
    if (updated.some((it) => it.completed) && activeMemberId) {
      recordMemberActivityDay(activeMemberId, toLocalDateKey(new Date()));
      setRefreshTick((t) => t + 1);
    }
  };

  const currentMember = members.find((m) => m.id === activeMemberId) || members[0];

  const latestBp = readings.find((r) => r.type === 'bp');
  const latestSugar = readings.find((r) => r.type === 'sugar');
  const latestWeight = readings.find((r) => r.type === 'weight');

  const hasBmiInput = Boolean(
    typeof latestWeight?.weightKg === 'number' &&
      latestWeight.weightKg > 0 &&
      typeof currentMember?.heightCm === 'number' &&
      currentMember.heightCm > 0
  );
  const bmiData = hasBmiInput
    ? bmiInfo(latestWeight!.weightKg!, currentMember!.heightCm!)
    : null;

  // Automatically compute current 7-day cycle (Mon -> Sun, resets every Monday)
  // AND current calendar month streak score from real readings + daily check-ins
  const streakMetrics: StreakMetrics = useMemo(() => {
    const today = new Date();
    const todayKey = toLocalDateKey(today);
    const activeDates = new Set<string>(readStoredMemberDays(activeMemberId));

    // Automatically mark every date where this member has a logged vital reading
    readings.forEach((r) => {
      if (!r.takenAt) return;
      const d = new Date(r.takenAt);
      if (!Number.isNaN(d.getTime())) {
        activeDates.add(toLocalDateKey(d));
      }
    });

    // Automatically mark today if any medicine was taken today
    if (medicines.some((m) => m.takenToday)) {
      activeDates.add(todayKey);
    }

    // Current 7-day cycle: Monday (index 0) -> Sunday (index 6)
    const todayIndex = (today.getDay() + 6) % 7;
    const monday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - todayIndex
    );

    const weekDays = WEEK_LABELS.map((label, idx) => {
      const dayDate = new Date(
        monday.getFullYear(),
        monday.getMonth(),
        monday.getDate() + idx
      );
      const dateKey = toLocalDateKey(dayDate);
      return {
        label,
        dateKey,
        completed: activeDates.has(dateKey),
        isToday: idx === todayIndex,
      };
    });

    const weeklyCompleted = weekDays.filter((d) => d.completed).length;

    // Monthly Streak Score: count unique active dates in the current calendar month
    const year = today.getFullYear();
    const month = today.getMonth();
    const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    let monthlyCompleted = 0;
    activeDates.forEach((key) => {
      if (key.startsWith(monthPrefix)) monthlyCompleted += 1;
    });
    const clampedMonthly = Math.min(daysInMonth, monthlyCompleted);
    const monthlyScorePercent = Math.round(
      (clampedMonthly / Math.max(1, daysInMonth)) * 100
    );
    const monthLabel = today.toLocaleDateString(
      language === 'hi' ? 'hi-IN' : 'en-US',
      { month: 'short' }
    );

    return {
      weekDays,
      weeklyCompleted,
      monthlyCompleted: clampedMonthly,
      daysInMonth,
      monthlyScorePercent,
      monthLabel,
    };
    // refreshTick ensures live re-computation when check-ins update localStorage
  }, [readings, medicines, activeMemberId, language, refreshTick]);

  const scoreDetails: HealthScoreDetails = calculateHealthScore(
    readings,
    streakMetrics.weeklyCompleted
  );

  const memberStatuses: Record<string, HealthStatus> = {};
  const statusPool = isManager && familyReadings.length > 0 ? familyReadings : readings;
  members.forEach((m) => {
    const memberReading = statusPool.find((r) => r.memberId === m.id);
    memberStatuses[m.id] = memberReading ? memberReading.status : 'green';
  });

  const formatTimeAgo = (iso?: string) => {
    if (!iso) return language === 'hi' ? 'कोई रीडिंग नहीं' : 'No readings yet';
    const diffHours = Math.floor((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60));
    if (diffHours < 1) return language === 'hi' ? 'अभी-अभी' : 'Just now';
    if (diffHours < 24) return language === 'hi' ? `${diffHours} घंटे पहले` : `${diffHours} hrs ago`;
    const days = Math.floor(diffHours / 24);
    if (days === 1) return language === 'hi' ? 'कल' : 'Yesterday';
    return language === 'hi' ? `${days} दिन पहले` : `${days} days ago`;
  };

  const bpSparkline = readings
    .filter((r) => r.type === 'bp' && r.systolic)
    .slice(0, 7)
    .map((r) => r.systolic!)
    .reverse();

  const sugarSparkline = readings
    .filter((r) => r.type === 'sugar' && r.sugar)
    .slice(0, 7)
    .map((r) => r.sugar!)
    .reverse();

  const weightSparkline = readings
    .filter((r) => r.type === 'weight' && r.weightKg)
    .slice(0, 7)
    .map((r) => r.weightKg!)
    .reverse();

  const bmiSparkline = readings
    .filter((r) => r.type === 'weight' && r.weightKg && currentMember?.heightCm)
    .slice(0, 7)
    .map((r) => {
      const hM = currentMember!.heightCm! / 100;
      return Number((r.weightKg! / (hM * hM)).toFixed(1));
    })
    .reverse();

  const getGreeting = () => {
    const h = new Date().getHours();
    const displayName = user?.name?.split(' ')[0] || currentMember?.name?.split(' ')[0] || 'there';
    if (language === 'hi') {
      if (h < 12) return `सुप्रभात, ${displayName}`;
      if (h < 17) return `नमस्ते, ${displayName}`;
      return `शुभ संध्या, ${displayName}`;
    }
    if (h < 12) return `Good morning, ${displayName}`;
    if (h < 17) return `Good afternoon, ${displayName}`;
    return `Good evening, ${displayName}`;
  };

  const handleReadingSaved = (newReading: Reading, memberName: string) => {
    setIsAddSheetOpen(false);
    handleRefreshAll();
    navigate('/result', { state: { reading: newReading, memberName } });
  };

  const handleOpenAddMedForMember = (memberId?: string) => {
    setMedModalMemberId(memberId || activeMemberId);
    setShowAddMedModal(true);
  };

  const handleOpenExportRxForMember = (memberId?: string) => {
    setRxModalMemberId(memberId || activeMemberId);
    setShowExportRxModal(true);
  };

  const visibleMedicines = medicines.slice(0, 2);
  const extraMedicinesCount = Math.max(0, medicines.length - visibleMedicines.length);

  const sugarStatusPill = latestSugar
    ? latestSugar.sugarContext === 'fasting'
      ? language === 'hi'
        ? 'फास्टिंग • सामान्य'
        : `Fasting • ${latestSugar.status === 'green' ? 'Optimal' : 'Watch'}`
      : undefined
    : undefined;

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black pb-28 lg:pb-10 transition-colors">
      <TopHeader />

      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5 text-left">
        {/* ROW 1A: Header Row */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3.5">
          <div className="min-w-0">
            <h1 className="text-[26px] sm:text-[32px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-[-0.025em] leading-tight">
              {getGreeting()}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] mt-0.5 truncate">
              {new Date().toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
              {currentMember?.name
                ? ` • ${language === 'hi' ? 'सक्रिय' : 'Active'}: ${currentMember.name}${
                    currentMember.relation ? ` (${currentMember.relation})` : ''
                  }`
                : ''}
            </p>
          </div>

          {/* 3 Clean Action Pills */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 md:overflow-visible md:flex-wrap md:pb-0 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenExportRxForMember(activeMemberId)}
              className="min-h-[40px] py-2 px-3.5 rounded-xl bg-white dark:bg-[#0A0A0A] hover:bg-[#F8FAFC] dark:hover:bg-[#18181B] border border-slate-900/10 dark:border-[#242428] text-[#0E1B2C] dark:text-[#F8FAFC] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-2xs active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
              title={`Export prescription for ${currentMember?.name}`}
            >
              <Download className="w-3.5 h-3.5 text-[#0E1B2C] dark:text-[#CBD5E1]" />
              <span>{language === 'hi' ? 'पर्चा एक्सपोर्ट' : 'Export Rx'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowDoctorReport(true)}
              className="min-h-[40px] py-2 px-3.5 rounded-xl bg-white dark:bg-[#0A0A0A] hover:bg-[#F8FAFC] dark:hover:bg-[#18181B] border border-slate-900/10 dark:border-[#242428] text-[#0E1B2C] dark:text-[#F8FAFC] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-2xs active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5 text-[#0E1B2C] dark:text-[#CBD5E1]" />
              <span>{language === 'hi' ? 'वाइटल्स रिपोर्ट' : 'Vitals Report'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenAddMedForMember(activeMemberId)}
              className="min-h-[40px] py-2 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-xs active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
              title={`Add medicine for ${currentMember?.name}`}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
              <span>{language === 'hi' ? 'दवाई जोड़ें' : 'Add Medicine'}</span>
            </button>
          </div>
        </div>

        {/* ROW 1B: Single-Row Family Switcher Strip (Manager only) */}
        {isManager && (
          <FamilyStrip
            members={members}
            memberStatuses={memberStatuses}
            selectedMemberId={activeMemberId}
            onSelectMember={(id) => setActiveMemberId(id)}
            onAddMember={() => navigate('/family?action=add')}
            refreshKey={refreshTick}
          />
        )}

        {/* ROW 2: 2-Column Hero Bento (Vitality & Streak + Today's Care & Medications) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left (6 cols): Unified Health Vitality & Streak */}
          <div className="lg:col-span-6">
            <ScoreRing
              scoreDetails={scoreDetails}
              streakDays={streakMetrics.weeklyCompleted}
              streakMetrics={streakMetrics}
            />
          </div>

          {/* Right (6 cols): Unified Today's Care & Medications */}
          <div className="lg:col-span-6 rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] shadow-[0_2px_12px_rgba(15,23,42,0.04)] p-5 flex flex-col justify-between gap-4 transition-colors">
            {/* Card Header */}
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] sm:text-base font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                {language === 'hi' ? 'आज की देखभाल और दवाइयाँ' : "Today's Care & Medications"}
              </h2>
              <button
                type="button"
                onClick={() => navigate('/medicines')}
                className="inline-flex items-center gap-1 text-xs sm:text-[13px] font-semibold text-[#0D9488] dark:text-[#14B8A6] hover:text-[#0F766E] dark:hover:text-teal-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{language === 'hi' ? 'पूर्ण कैबिनेट' : 'Full Cabinet'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Active Prescriptions */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#0E1B2C] dark:text-[#E2E8F0]">
                {language === 'hi' ? 'सक्रिय दवाइयाँ' : 'Active Prescriptions'}
              </p>

              {visibleMedicines.length === 0 ? (
                <div className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#121214] border border-dashed border-slate-200 dark:border-[#242428]">
                  <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#A1A1AA] min-w-0">
                    <Pill className="w-4 h-4 text-[#0D9488] dark:text-[#14B8A6] shrink-0" />
                    <span className="truncate">
                      {language === 'hi'
                        ? 'कोई सक्रिय दवाई नहीं जुड़ी है'
                        : 'No active prescriptions scheduled'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenAddMedForMember(activeMemberId)}
                    className="text-xs font-semibold text-[#0D9488] dark:text-[#14B8A6] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                  >
                    + {language === 'hi' ? 'जोड़ें' : 'Add'}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleMedicines.map((med) => {
                    const taken = Boolean(med.takenToday);
                    const timeStr = (med.times || []).join(', ');
                    return (
                      <div
                        key={med.id}
                        className="flex items-start gap-2.5 py-1"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleMedicine(med.id)}
                          aria-pressed={taken}
                          aria-label={
                            taken
                              ? `Mark ${med.name} pending`
                              : `Mark ${med.name} taken`
                          }
                          className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                            taken
                              ? 'bg-[#0D9488] text-white'
                              : 'border-2 border-slate-300 dark:border-[#3A3A3E] hover:border-[#0D9488] bg-white dark:bg-[#0A0A0A]'
                          }`}
                        >
                          {taken && <Check className="w-3 h-3" strokeWidth={3} />}
                        </button>

                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-[13px] font-bold leading-snug truncate ${
                              taken
                                ? 'text-[#475569] dark:text-[#A1A1AA]'
                                : 'text-[#0E1B2C] dark:text-[#F8FAFC]'
                            }`}
                          >
                            {med.name}
                            {timeStr ? ` • ${timeStr}` : ''}
                            {med.instructions ? ` ${med.instructions}` : ''}
                          </p>
                          <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] truncate">
                            {med.dose}
                            {med.condition ? ` • ${med.condition}` : ''}
                          </p>
                        </div>
                      </div>
                    );
                  })}

                  {extraMedicinesCount > 0 && (
                    <button
                      type="button"
                      onClick={() => navigate('/medicines')}
                      className="text-[11px] font-semibold text-[#0D9488] dark:text-[#14B8A6] hover:underline cursor-pointer pl-7"
                    >
                      +{extraMedicinesCount}{' '}
                      {language === 'hi' ? 'और दवाइयाँ कैबिनेट में देखें' : 'more in Cabinet'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Daily Routine Checklist Toggle Chips */}
            <div className="space-y-2 pt-2 border-t border-slate-900/[0.06] dark:border-[#1F1F1F]">
              <p className="text-xs font-bold text-[#0E1B2C] dark:text-[#E2E8F0]">
                {language === 'hi' ? 'दैनिक रूटीन चेकलिस्ट' : 'Daily Routine Checklist'}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                {checklistItems.slice(0, 4).map((item) => {
                  const label =
                    language === 'hi'
                      ? item.textHi || item.titleHi
                      : item.text || item.title;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="switch"
                      aria-checked={item.completed}
                      onClick={() => handleToggleChecklist(item.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer active:scale-[0.98] ${
                        item.completed
                          ? 'bg-[#F0FDFA] dark:bg-teal-950/35 border-[#0D9488]/30 dark:border-teal-800/70 text-[#0E1B2C] dark:text-[#F8FAFC]'
                          : 'bg-white dark:bg-[#121214] border-slate-900/10 dark:border-[#242428] text-[#475569] dark:text-[#A1A1AA] hover:border-[#0D9488]/45'
                      }`}
                    >
                      <span className="truncate max-w-[160px]">{label}</span>
                      {item.completed ? (
                        <Check className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#14B8A6] shrink-0" strokeWidth={2.8} />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-[#3F3F46] shrink-0"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ROW 3: 4-Column Pinned Vitals Strip */}
        <section
          aria-label={language === 'hi' ? 'प्रमुख स्वास्थ्य मापदंड' : 'Pinned Vitals'}
          className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <VitalCard
            type="bp"
            title="Blood Pressure"
            titleHi="रक्तचाप"
            value={latestBp ? `${latestBp.systolic}/${latestBp.diastolic}` : '—'}
            unit="mmHg"
            status={latestBp?.status || 'green'}
            timeAgo={formatTimeAgo(latestBp?.takenAt)}
            sparklineData={bpSparkline}
            onClick={() => navigate('/track?tab=bp')}
            onRecordClick={() => setIsAddSheetOpen(true)}
          />

          <VitalCard
            type="sugar"
            title="Blood Sugar"
            titleHi="ब्लड शुगर"
            value={latestSugar ? `${latestSugar.sugar}` : '—'}
            unit="mg/dL"
            status={latestSugar?.status || 'green'}
            statusText={sugarStatusPill}
            timeAgo={formatTimeAgo(latestSugar?.takenAt)}
            sparklineData={sugarSparkline}
            onClick={() => navigate('/track?tab=sugar')}
            onRecordClick={() => setIsAddSheetOpen(true)}
          />

          <VitalCard
            type="weight"
            title="Weight"
            titleHi="वजन"
            value={latestWeight ? `${latestWeight.weightKg}` : '—'}
            unit="kg"
            status={latestWeight?.status || 'green'}
            statusText={latestWeight ? (language === 'hi' ? 'स्थिर' : 'Stable') : undefined}
            timeAgo={
              latestWeight?.takenAt
                ? formatTimeAgo(latestWeight.takenAt)
                : language === 'hi'
                ? 'कोई वजन रीडिंग नहीं'
                : 'No weight readings yet'
            }
            sparklineData={weightSparkline}
            onClick={() => navigate('/track?tab=weight')}
            onRecordClick={() => setIsAddSheetOpen(true)}
          />

          <VitalCard
            type="bmi"
            title="Asian BMI"
            titleHi="बीएमआई"
            value={bmiData ? `${bmiData.bmi}` : '—'}
            unit="kg/m²"
            status={bmiData?.status || 'green'}
            statusText={bmiData ? bmiData.statusWord : undefined}
            timeAgo={
              bmiData && currentMember?.heightCm
                ? `Height: ${currentMember.heightCm} cm`
                : currentMember?.heightCm && currentMember.heightCm > 0
                ? language === 'hi'
                  ? 'वजन रीडिंग दर्ज करें'
                  : 'Log weight to calculate'
                : language === 'hi'
                ? 'ऊंचाई और वजन जोड़ें'
                : 'Add height & weight'
            }
            sparklineData={bmiSparkline}
            onClick={() => navigate('/me')}
            onRecordClick={() => navigate('/me')}
          />
        </section>

        {/* ROW 4: Bottom 2-Column Bento (Recent Vitals Trend + Daily Tip & Compact Plan Card) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left (7 cols): Recharts Recent Vitals Trend */}
          <div className="lg:col-span-7">
            <HomeVitalsGraph
              readings={readings}
              memberName={currentMember?.name}
              onLogClick={() => setIsAddSheetOpen(true)}
            />
          </div>

          {/* Right (5 cols): Compact Stacked Column */}
          <div className="lg:col-span-5 flex flex-col gap-4 justify-between">
            {/* Soft Teal-Tinted Daily Clinical Tip Card */}
            <div className="rounded-[20px] bg-[#E6F7F5]/75 dark:bg-[#0B1C1B] border border-[#0D9488]/20 dark:border-teal-900/60 p-4 sm:p-5 space-y-1.5 transition-colors">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-[#0D9488] dark:text-[#14B8A6] shrink-0" />
                <h3 className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                  {language === 'hi' ? 'दैनिक स्वास्थ्य टिप' : 'Daily Clinical Tip'}
                </h3>
              </div>
              <p className="text-xs sm:text-[13px] text-[#334155] dark:text-[#CBD5E1] leading-relaxed line-clamp-2">
                {language === 'hi'
                  ? 'बीपी नापने से 5 मिनट पहले आराम से बैठें। दोनों पैर ज़मीन पर रखें।'
                  : 'Rest seated for 5 minutes with feet flat on the floor before checking BP.'}
              </p>
            </div>

            {/* Compact Horizontal Free Trial / PRO Active Card */}
            <ProSidebar
              isPremium={premiumStatus.isPremium}
              premiumUntil={premiumStatus.premiumUntil}
              used={premiumStatus.used}
              freeLimit={premiumStatus.freeLimit}
              price={premiumStatus.price}
              onPay={handlePay}
              paying={paying}
              lastPayment={premiumStatus.lastPayment}
              memberSince={premiumStatus.memberSince}
            />
          </div>
        </section>
      </main>

      <AddSheet
        isOpen={isAddSheetOpen}
        onClose={() => setIsAddSheetOpen(false)}
        onSuccess={handleReadingSaved}
        defaultMemberId={activeMemberId}
      />

      {showDoctorReport && (
        <ShareDoctorReport
          member={currentMember}
          readings={readings}
          medicines={medicines}
          onClose={() => setShowDoctorReport(false)}
        />
      )}

      <AddMedicineModal
        isOpen={showAddMedModal}
        onClose={() => setShowAddMedModal(false)}
        onSuccess={handleRefreshAll}
        initialMemberId={medModalMemberId}
      />

      <ExportPrescriptionModal
        isOpen={showExportRxModal}
        onClose={() => setShowExportRxModal(false)}
        memberId={rxModalMemberId}
        onOpenAddMedicine={handleOpenAddMedForMember}
      />

      <OnboardingModal
        isOpen={showOnboarding}
        member={selfMember}
        onComplete={() => setShowOnboarding(false)}
      />
    </div>
  );
};
