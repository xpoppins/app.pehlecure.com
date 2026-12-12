import {
  Activity,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  Droplets,
  FileText,
  Heart,
  History,
  Loader2,
  MessageCircle,
  Pill,
  Plus,
  Scale,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  Video,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookingConfirmModal,
  ConsultHistoryDrawer,
  DoctorAvatarSvg,
  LiveConsultRoomModal,
} from '../components/ConsultModals';
import { MemberAvatar } from '../components/MemberAvatar';
import { ShareDoctorReport } from '../components/ShareDoctorReport';
import { TopHeader } from '../components/TopHeader';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import {
  Appointment,
  ConsultDoctor,
  DoctorSpecialty,
  Medicine,
  Reading,
} from '../types';
import { bmiInfo, bpStatus, calculateHealthScore, sugarStatus } from '../utils/healthRules';

const SPECIALTY_FILTERS: Array<'All' | DoctorSpecialty> = [
  'All',
  'General Physician',
  'Diabetologist',
  'Cardiologist',
  'Elder Care',
];

interface GenericAlternative {
  medName: string;
  genericLabel: string;
  savingsPct: number;
}

const JAN_AUSHADHI_RULES: Array<{
  keywords: string[];
  genericLabel: string;
  savingsPct: number;
}> = [
  { keywords: ['telma', 'telmisartan', 'tazloc'], genericLabel: 'Telmisartan 40mg (Jan Aushadhi)', savingsPct: 68 },
  { keywords: ['glycomet', 'metformin', 'glucophage'], genericLabel: 'Metformin 500mg SR (Jan Aushadhi)', savingsPct: 65 },
  { keywords: ['amlong', 'amlodipine', 'stamlo'], genericLabel: 'Amlodipine 5mg (Jan Aushadhi)', savingsPct: 72 },
  { keywords: ['atorva', 'lipitor', 'atorvastatin'], genericLabel: 'Atorvastatin 10mg (Jan Aushadhi)', savingsPct: 67 },
  { keywords: ['rosuvas', 'rosuvastatin', 'crestor'], genericLabel: 'Rosuvastatin 10mg (Jan Aushadhi)', savingsPct: 70 },
  { keywords: ['pan-d', 'pan 40', 'pantop', 'pantoprazole'], genericLabel: 'Pantoprazole 40mg (Jan Aushadhi)', savingsPct: 64 },
  { keywords: ['combiflam', 'brufen', 'ibuprofen'], genericLabel: 'Ibuprofen + Paracetamol (Jan Aushadhi)', savingsPct: 67 },
  { keywords: ['dolo', 'calpol', 'crocin', 'paracetamol'], genericLabel: 'Paracetamol 650mg (Jan Aushadhi)', savingsPct: 60 },
  { keywords: ['amaryl', 'glimepiride'], genericLabel: 'Glimepiride 2mg (Jan Aushadhi)', savingsPct: 66 },
  { keywords: ['ecosprin', 'aspirin'], genericLabel: 'Aspirin 75mg (Jan Aushadhi)', savingsPct: 58 },
  { keywords: ['thyronorm', 'eltroxin', 'levothyroxine'], genericLabel: 'Levothyroxine Sodium (Jan Aushadhi)', savingsPct: 62 },
  { keywords: ['losar', 'losartan'], genericLabel: 'Losartan 50mg (Jan Aushadhi)', savingsPct: 69 },
];

function findGenericAlternative(medicines: Medicine[]): GenericAlternative | null {
  for (const med of medicines) {
    const haystack = `${med.name || ''} ${med.genericName || ''}`.toLowerCase();
    for (const rule of JAN_AUSHADHI_RULES) {
      if (rule.keywords.some((kw) => haystack.includes(kw))) {
        return {
          medName: med.name,
          genericLabel: rule.genericLabel,
          savingsPct: rule.savingsPct,
        };
      }
    }
  }
  return null;
}

const ComingSoonIllustration: React.FC = () => (
  <div className="relative w-28 h-28 mx-auto flex items-center justify-center" aria-hidden="true">
    <svg viewBox="0 0 120 120" fill="none" className="w-full h-full">
      <circle cx="60" cy="60" r="52" fill="#14B8A6" fillOpacity="0.10" />
      <circle cx="60" cy="60" r="38" fill="#14B8A6" fillOpacity="0.12" />
      {/* Shield base */}
      <path
        d="M60 22L88 33V58C88 76.5 76 91 60 98C44 91 32 76.5 32 58V33L60 22Z"
        fill="#0D9488"
        fillOpacity="0.16"
        stroke="#14B8A6"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Video camera lens / consult badge */}
      <rect x="43" y="47" width="24" height="18" rx="4.5" fill="#0D9488" />
      <path d="M67 52.5L76.5 47.5V64.5L67 59.5V52.5Z" fill="#14B8A6" />
      {/* Pulse waveform inside video frame */}
      <path
        d="M47 56H51L53 51.5L56 60.5L58.5 54L60.5 56H63"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Warm Proactive Orange accent ring */}
      <circle cx="88" cy="36" r="11" fill="#FF6B2B" />
      <path
        d="M84 36H92M88 32V40"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  </div>
);

const MiniSparkline: React.FC<{ values: number[]; color: string }> = ({ values, color }) => {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = 64;
  const height = 22;
  const pts = values
    .map((v, idx) => {
      const x = (idx / (values.length - 1)) * width;
      const y = height - 3 - ((v - min) / span) * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-16 h-5.5 shrink-0" aria-hidden="true">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
};

export const DoctorConsult: React.FC = () => {
  const { user, members, currentMember, isManager } = useAuth();
  const { language } = usePreferences();

  const bookingPanelRef = useRef<HTMLDivElement>(null);

  // Role-scoped selectable members: manager sees all family members, normal member sees ONLY themselves
  const selectableMembers = useMemo(() => {
    if (isManager) return members;
    const own = members.find((m) => m.id === user?.memberId) || currentMember;
    return own ? [own] : [];
  }, [isManager, members, user?.memberId, currentMember]);

  const [selectedMemberId, setSelectedMemberId] = useState<string>('');

  // Keep selectedMemberId valid and strictly locked to own profile for non-managers
  useEffect(() => {
    if (!isManager) {
      const ownId = user?.memberId || currentMember?.id || '';
      setSelectedMemberId(ownId);
      return;
    }
    if (
      selectableMembers.length > 0 &&
      !selectableMembers.some((m) => m.id === selectedMemberId)
    ) {
      setSelectedMemberId(currentMember?.id || selectableMembers[0].id);
    }
  }, [isManager, selectableMembers, selectedMemberId, user?.memberId, currentMember?.id]);

  const activeMember = useMemo(() => {
    if (!isManager) {
      return members.find((m) => m.id === user?.memberId) || currentMember || null;
    }
    return members.find((m) => m.id === selectedMemberId) || currentMember || members[0] || null;
  }, [isManager, members, selectedMemberId, user?.memberId, currentMember]);

  // Doctors & Early Access state
  const [doctors, setDoctors] = useState<ConsultDoctor[]>([]);
  const [comingSoon, setComingSoon] = useState<boolean>(true);
  const [earlyAccessJoined, setEarlyAccessJoined] = useState<boolean>(false);
  const [earlyAccessMsg, setEarlyAccessMsg] = useState<string>('');
  const [joiningEarlyAccess, setJoiningEarlyAccess] = useState<boolean>(false);
  const [loadingDoctors, setLoadingDoctors] = useState<boolean>(true);

  // Filters, In-Place Accordion Expansion & Auto-share toggles
  const [selectedSpecialty, setSelectedSpecialty] = useState<'All' | DoctorSpecialty>('All');
  const [expandedDoctorId, setExpandedDoctorId] = useState<string | null>(null);
  const [selectedSlotByDoctor, setSelectedSlotByDoctor] = useState<Record<string, string>>({});
  const [autoShareSummary, setAutoShareSummary] = useState<boolean>(true);
  const [askGenericSwitch, setAskGenericSwitch] = useState<boolean>(true);

  // Real member clinical summary data
  const [readings, setReadings] = useState<Reading[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loadingSummary, setLoadingSummary] = useState<boolean>(true);

  // Modals / drawers
  const [showVitalsReport, setShowVitalsReport] = useState<boolean>(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState<boolean>(false);
  const [bookingDoctor, setBookingDoctor] = useState<ConsultDoctor | null>(null);
  const [submittingBooking, setSubmittingBooking] = useState<boolean>(false);
  const [activeRoomAppointment, setActiveRoomAppointment] = useState<Appointment | null>(null);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    window.setTimeout(() => setFeedbackToast(null), 3200);
  };

  // Load consultation doctors / early access status
  useEffect(() => {
    let active = true;
    const loadDoctors = async () => {
      setLoadingDoctors(true);
      try {
        const res = await api.getConsultDoctors();
        if (!active) return;
        const list = Array.isArray(res.doctors) ? res.doctors : [];
        setDoctors(list);
        setComingSoon(res.comingSoon ?? list.length === 0);
        setEarlyAccessJoined(Boolean(res.earlyAccessJoined));
      } catch (err) {
        if (!active) return;
        console.error('Failed to load consult doctors:', err);
        setDoctors([]);
        setComingSoon(true);
      } finally {
        if (active) setLoadingDoctors(false);
      }
    };
    loadDoctors();
    return () => {
      active = false;
    };
  }, [user?.email]);

  // Load real 30-day vitals, medicines, and appointments for selected member
  useEffect(() => {
    if (!activeMember?.id) {
      setLoadingSummary(false);
      return;
    }
    let active = true;
    const loadMemberSummary = async () => {
      setLoadingSummary(true);
      try {
        const [r, m, a] = await Promise.all([
          api.getReadings({ memberId: activeMember.id, days: 30 }),
          api.getMedicines(activeMember.id),
          api.getAppointments(activeMember.id),
        ]);
        if (!active) return;
        setReadings(Array.isArray(r) ? r : []);
        setMedicines(Array.isArray(m) ? m : []);
        setAppointments(Array.isArray(a) ? a : []);
      } catch (err) {
        if (!active) return;
        console.error('Failed to load member summary for consult:', err);
      } finally {
        if (active) setLoadingSummary(false);
      }
    };
    loadMemberSummary();
    return () => {
      active = false;
    };
  }, [activeMember?.id]);

  // Compute real clinical metrics from selected member's 30-day data
  const metrics = useMemo(() => {
    const bpList = readings.filter((r) => r.type === 'bp' && r.systolic && r.diastolic);
    const avgSys = bpList.length
      ? Math.round(bpList.reduce((acc, r) => acc + (r.systolic || 0), 0) / bpList.length)
      : null;
    const avgDia = bpList.length
      ? Math.round(bpList.reduce((acc, r) => acc + (r.diastolic || 0), 0) / bpList.length)
      : null;
    const bpEval = avgSys && avgDia ? bpStatus(avgSys, avgDia) : null;
    const bpSparkValues = bpList
      .slice(0, 7)
      .reverse()
      .map((r) => r.systolic || 120);

    const sugarList = readings.filter((r) => r.type === 'sugar' && r.sugar);
    const fastingList = sugarList.filter((r) => r.sugarContext === 'fasting');
    const targetSugarList = fastingList.length > 0 ? fastingList : sugarList;
    const avgSugar = targetSugarList.length
      ? Math.round(
          targetSugarList.reduce((acc, r) => acc + (r.sugar || 0), 0) / targetSugarList.length
        )
      : null;
    const sugarIsFasting = fastingList.length > 0 || sugarList.length === 0;
    const sugarEval = avgSugar
      ? sugarStatus(avgSugar, sugarIsFasting ? 'fasting' : 'random')
      : null;

    const weightList = readings.filter((r) => r.type === 'weight' && r.weightKg);
    const latestWeight = weightList.length > 0 ? weightList[0].weightKg || null : null;
    const bmi = bmiInfo(latestWeight || undefined, activeMember?.heightCm);

    const scoreDetails = calculateHealthScore(readings);
    const genericMatch = findGenericAlternative(medicines);

    return {
      bpCount: bpList.length,
      avgSys,
      avgDia,
      bpEval,
      bpSparkValues,
      avgSugar,
      sugarIsFasting,
      sugarEval,
      latestWeight,
      bmi,
      scoreDetails,
      genericMatch,
    };
  }, [readings, medicines, activeMember?.heightCm]);

  const filteredDoctors = useMemo(() => {
    if (selectedSpecialty === 'All') return doctors;
    return doctors.filter((d) => d.specialty === selectedSpecialty);
  }, [doctors, selectedSpecialty]);

  // Expand first visible physician when the filtered list changes; never override manual collapse
  useEffect(() => {
    if (filteredDoctors.length === 0) {
      setExpandedDoctorId(null);
      return;
    }
    setExpandedDoctorId((prev) =>
      prev && filteredDoctors.some((d) => d.id === prev) ? prev : filteredDoctors[0].id
    );
    setSelectedSlotByDoctor((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const doc of filteredDoctors) {
        const slots = doc.availableSlots || [];
        if (slots.length > 0 && (!next[doc.id] || !slots.some((s) => s.slotId === next[doc.id]))) {
          next[doc.id] = slots[0].slotId;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [filteredDoctors]);

  const activeExpandedDoctor = useMemo(
    () => filteredDoctors.find((d) => d.id === expandedDoctorId) || null,
    [filteredDoctors, expandedDoctorId]
  );

  const getSelectedSlotForDoctor = (doc: ConsultDoctor) =>
    selectedSlotByDoctor[doc.id] || doc.availableSlots?.[0]?.slotId || 'default_1';

  const handleToggleDoctor = (doc: ConsultDoctor) => {
    setExpandedDoctorId((prev) => (prev === doc.id ? null : doc.id));
  };

  const handleOpenBookingForDoctor = (doc: ConsultDoctor) => {
    setExpandedDoctorId(doc.id);
    setBookingDoctor(doc);
  };

  const handleJoinEarlyAccess = async () => {
    if (joiningEarlyAccess) return;
    setJoiningEarlyAccess(true);
    try {
      const res = await api.joinConsultEarlyAccess();
      setEarlyAccessJoined(Boolean(res.joined));
      setEarlyAccessMsg(res.message || "You're on the Early Access List — We'll notify you first");
      showToast(res.message || "You're on the Early Access list!");
    } catch (err: any) {
      showToast(err?.message || 'Could not join early access right now.');
    } finally {
      setJoiningEarlyAccess(false);
    }
  };

  const handleConfirmBooking = async (payload: {
    notes: string;
    slotId: string;
    slotLabel: string;
  }) => {
    if (!bookingDoctor || !activeMember) return;
    setSubmittingBooking(true);
    try {
      const res = await api.createConsultBooking({
        memberId: activeMember.id,
        doctorId: bookingDoctor.id,
        slotId: payload.slotId,
        slotLabel: payload.slotLabel,
        date: new Date().toISOString().split('T')[0],
        notes: payload.notes.trim(),
        autoShareSummary,
        askGenericSwitch,
        clinicalSnapshot: {
          bpAvg:
            metrics.avgSys && metrics.avgDia
              ? `${metrics.avgSys}/${metrics.avgDia} mmHg`
              : '',
          sugarAvg: metrics.avgSugar ? `${metrics.avgSugar} mg/dL` : '',
          bmi: metrics.bmi ? String(metrics.bmi.bmi) : '',
          vitalityScore: metrics.scoreDetails.score,
          activeMedications: medicines.map((m) => `${m.name} (${m.dose})`),
        },
      });
      const created: Appointment = res?.appointment || res?.consultation || res;
      setAppointments((prev) => [created, ...prev]);
      setBookingDoctor(null);
      setActiveRoomAppointment(created);
      showToast(`Video consultation booked with ${bookingDoctor.name}`);
    } catch (err: any) {
      showToast(err?.message || 'Could not schedule consultation.');
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleDeleteAppointment = async (id: string) => {
    await api.deleteAppointment(id);
    setAppointments((prev) => prev.filter((a) => a.id !== id));
    showToast('Consultation removed from history');
  };

  const handleHeaderBookClick = () => {
    bookingPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const targetDoc = activeExpandedDoctor || filteredDoctors[0];
    if (!comingSoon && targetDoc) {
      setExpandedDoctorId(targetDoc.id);
      setBookingDoctor(targetDoc);
    }
  };

  // Build safe WhatsApp share URL for selected member's 30-day summary
  const whatsappShareUrl = useMemo(() => {
    const memberLabel = activeMember
      ? `${activeMember.name} (${activeMember.relation})`
      : 'Family Member';
    const bpLine =
      metrics.avgSys && metrics.avgDia
        ? `${metrics.avgSys}/${metrics.avgDia} mmHg (${metrics.bpCount} logs)`
        : 'No readings yet';
    const sugarLine = metrics.avgSugar
      ? `${metrics.avgSugar} mg/dL (${metrics.sugarIsFasting ? 'Fasting avg' : 'Average'})`
      : 'No readings yet';
    const bmiLine = metrics.bmi
      ? `${metrics.bmi.bmi} (${metrics.latestWeight} kg)`
      : metrics.latestWeight
      ? `${metrics.latestWeight} kg`
      : 'Not recorded';
    const medsLine =
      medicines.length > 0
        ? medicines.map((m) => `${m.name} ${m.dose} (${m.times.join(', ')})`).join('; ')
        : 'None recorded';

    const text = [
      `pehleCURE 30-Day Vitals Summary — ${memberLabel}`,
      `BP Average: ${bpLine}`,
      `Blood Sugar: ${sugarLine}`,
      `Asian BMI / Weight: ${bmiLine}`,
      `Vitality Score: ${metrics.scoreDetails.score}/100 (${metrics.scoreDetails.category})`,
      `Active Medications: ${medsLine}`,
      `Shared via pehleCURE Family Wellness`,
    ].join('\n');

    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [activeMember, metrics, medicines]);

  const sanitizedReportFilename = useMemo(() => {
    const clean = (activeMember?.name || 'Member').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
    return `pehleCURE_${clean || 'Member'}_30Day_Report.pdf`;
  }, [activeMember?.name]);

  const statusTone = (status?: string) => {
    if (status === 'green') {
      return 'text-[#047857] dark:text-emerald-400 bg-[#DCFCE7] dark:bg-emerald-500/15';
    }
    if (status === 'amber' || status === 'yellow') {
      return 'text-[#B45309] dark:text-amber-400 bg-[#FEF3C7] dark:bg-amber-500/15';
    }
    if (status === 'red') {
      return 'text-[#B91C1C] dark:text-red-400 bg-[#FEE2E2] dark:bg-red-500/15';
    }
    return 'text-[#64748B] dark:text-[#A1A1AA] bg-[#F1F5F9] dark:bg-[#1A1A1C]';
  };

  const scoreCircumference = 2 * Math.PI * 22;
  const scoreStrokeOffset =
    scoreCircumference - (Math.max(0, Math.min(100, metrics.scoreDetails.score)) / 100) * scoreCircumference;

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black pb-28 lg:pb-12 transition-colors">
      <TopHeader />

      {/* Toast Notification */}
      {feedbackToast && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-70 px-4 py-2.5 rounded-full bg-[#0E1B2C] text-white dark:bg-white dark:text-[#0E1B2C] text-xs font-semibold shadow-xl flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
          <span>{feedbackToast}</span>
        </div>
      )}

      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 text-left">
        {/* A. PAGE HEADER ROW */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[28px] sm:text-[34px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-[-0.025em] leading-tight">
              {language === 'hi' ? 'डॉक्टर परामर्श' : 'Doctor Consult'}
            </h1>
            <p className="text-xs sm:text-[13px] font-semibold text-[#64748B] dark:text-[#A1A1AA] mt-1 tracking-[0.03em]">
              {language === 'hi'
                ? 'इन-ऐप वीडियो परामर्श · 30-दिन के वाइटल्स और दवाइयाँ ऑटो-शेयर'
                : 'In-App Video Consultations · 30-Day Vitals & Prescriptions Auto-Shared'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => setShowHistoryDrawer(true)}
              className="min-h-[44px] px-4 py-2 rounded-full bg-white dark:bg-[#0A0A0A] border border-slate-900/10 dark:border-[#1F1F1F] text-[#0E1B2C] dark:text-[#F8FAFC] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#F8FAFC] dark:hover:bg-[#141416] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              <History className="w-4 h-4 text-[#0D9488] dark:text-teal-400" />
              <span className="tabular-nums">
                {language === 'hi'
                  ? `परामर्श इतिहास (${appointments.length})`
                  : `Consult History (${appointments.length})`}
              </span>
            </button>

            <button
              type="button"
              onClick={handleHeaderBookClick}
              className="min-h-[44px] px-4 py-2 rounded-full bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-[#FF6B2B]/25 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              <span>
                {language === 'hi' ? 'तुरंत परामर्श बुक करें' : 'Book Instant Consult'}
              </span>
            </button>
          </div>
        </div>

        {/* CONSULTING FOR MEMBER STRIP */}
        <section
          aria-label="Select patient profile"
          className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] px-4 sm:px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
        >
          <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
            <p className="text-xs font-bold text-[#64748B] dark:text-[#A1A1AA]">
              {language === 'hi' ? 'परामर्श किसके लिए:' : 'Consulting for:'}
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
              {isManager
                ? language === 'hi'
                  ? 'किसी भी परिवार के सदस्य का प्रोफ़ाइल चुनें'
                  : 'Select any family member to switch patient context'
                : language === 'hi'
                ? 'आप केवल अपने प्रोफ़ाइल के लिए परामर्श कर सकते हैं'
                : 'Personal consultation profile'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
            {selectableMembers.map((member) => {
              const isSelected = activeMember?.id === member.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => {
                    if (isManager) setSelectedMemberId(member.id);
                  }}
                  aria-pressed={isSelected}
                  className={`flex items-center gap-2.5 pl-2 pr-3.5 py-1.5 rounded-full border transition-all shrink-0 ${
                    isManager ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    isSelected
                      ? 'bg-[#E6F7F5] dark:bg-teal-950/60 border-[#0D9488] dark:border-teal-700/70 text-[#0E1B2C] dark:text-white'
                      : 'bg-[#F8FAFC] dark:bg-[#121214] border-slate-900/[0.07] dark:border-[#1F1F1F] text-[#475569] dark:text-[#A1A1AA] hover:border-[#0D9488]/50'
                  }`}
                >
                  <MemberAvatar member={member} size="sm" isSelected={isSelected} />
                  <div className="text-left leading-tight">
                    <p className="text-xs sm:text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] whitespace-nowrap">
                      {member.name.split(' ')[0]}
                      {member.id === user?.memberId ? ' (You)' : ''}
                    </p>
                    <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] whitespace-nowrap">
                      {member.relation}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* TWO-COLUMN MAIN SPLIT (58% Left / 42% Right on Desktop) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* B. LEFT COLUMN (7 / 12 ≈ 58%) — DYNAMIC STATE SWITCH */}
          <div ref={bookingPanelRef} className="lg:col-span-7 space-y-5">
            {loadingDoctors ? (
              <div className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-8 flex flex-col items-center justify-center min-h-[380px] gap-3">
                <Loader2 className="w-7 h-7 animate-spin text-[#0D9488] dark:text-teal-400" />
                <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA]">
                  Loading specialist availability...
                </p>
              </div>
            ) : comingSoon || doctors.length === 0 ? (
              /* STATE 1: NO DOCTORS ONBOARDED YET — COMING SOON & EARLY ACCESS */
              <section className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-6 sm:p-10 shadow-[0_1px_2px_rgba(15,23,42,0.04)] text-center">
                <div className="max-w-lg mx-auto space-y-5">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E6F7F5] dark:bg-teal-950/60 border border-[#0D9488]/15 dark:border-teal-800/50 text-[#0D9488] dark:text-teal-400 text-xs font-bold tracking-[0.04em]">
                    <Stethoscope className="w-3.5 h-3.5" />
                    <span>TELEMEDICINE ROLLOUT</span>
                  </div>

                  <ComingSoonIllustration />

                  <div className="space-y-2.5">
                    <h2 className="text-2xl sm:text-[28px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-[-0.02em] leading-snug [text-wrap:balance]">
                      Doctors Coming Soon to Consult You
                    </h2>
                    <p className="text-sm sm:text-[15px] leading-relaxed text-[#64748B] dark:text-[#A1A1AA]">
                      In-app video consultations with verified specialists will be available shortly.
                      You can still export or WhatsApp your auto-attached health summary anytime.
                    </p>
                  </div>

                  {/* Interactive Early Access CTA / Confirmed Pill */}
                  <div className="pt-2 flex flex-col items-center gap-2">
                    {earlyAccessJoined ? (
                      <div className="w-full sm:w-auto min-h-[52px] px-6 py-3 rounded-full bg-[#DCFCE7] dark:bg-emerald-950/60 border border-emerald-500/30 text-[#047857] dark:text-emerald-300 font-bold text-sm inline-flex items-center justify-center gap-2 transition-all">
                        <CheckCircle2 className="w-5 h-5 shrink-0" />
                        <span>
                          {earlyAccessMsg ||
                            "You're on the Early Access List — We'll notify you first"}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={joiningEarlyAccess}
                        onClick={handleJoinEarlyAccess}
                        className="w-full sm:w-auto min-h-[52px] px-8 py-3 rounded-full bg-[#FF6B2B] hover:bg-[#EA580C] text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow-md shadow-[#FF6B2B]/25 hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
                      >
                        {joiningEarlyAccess ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                        <span>{joiningEarlyAccess ? 'Joining...' : 'Join Early Access'}</span>
                      </button>
                    )}
                    <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                      Priority notification for {user?.email}
                    </p>
                  </div>

                  {/* 3 Calm Preview Capabilities */}
                  <div className="pt-5 border-t border-slate-900/[0.07] dark:border-[#1F1F1F] grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
                    <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.05] dark:border-[#1F1F1F]">
                      <FileText className="w-4 h-4 text-[#0D9488] dark:text-teal-400 mb-1.5" />
                      <p className="text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                        30-Day Vitals Auto-Shared
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                        BP, sugar & meds arrive before the call starts.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.05] dark:border-[#1F1F1F]">
                      <Pill className="w-4 h-4 text-[#0D9488] dark:text-teal-400 mb-1.5" />
                      <p className="text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                        Confirm Same-Salt Generics
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                        Doctor-approved Jan Aushadhi switches.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.05] dark:border-[#1F1F1F]">
                      <Video className="w-4 h-4 text-[#FF6B2B] mb-1.5" />
                      <p className="text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                        Zero Clinic Waiting Rooms
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                        Elder-friendly video consults from home.
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            ) : (
              /* STATE 2: VERIFIED INDIAN PHYSICIANS (ACTIVE FOR rakesh@sharma.in & ONBOARDED DOCTORS) */
              <section className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                      Verified Indian Physicians
                    </h2>
                    <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#A1A1AA]">
                      Online now for instant video consultation
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857] dark:text-emerald-400 shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                    <span>MCI / NMC Verified</span>
                  </div>
                </div>

                {/* Specialty Filter Tabs */}
                <div
                  role="tablist"
                  aria-label="Filter physicians by specialty"
                  className="flex items-center gap-2 overflow-x-auto pb-1"
                >
                  {SPECIALTY_FILTERS.map((spec) => {
                    const active = selectedSpecialty === spec;
                    return (
                      <button
                        key={spec}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedSpecialty(spec)}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#0D9488] text-white shadow-xs'
                            : 'bg-[#F2F2F7] dark:bg-[#141416] text-[#475569] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white border border-slate-900/[0.06] dark:border-[#1F1F1F]'
                        }`}
                      >
                        {spec}
                      </button>
                    );
                  })}
                </div>

                {filteredDoctors.length === 0 ? (
                  <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-slate-300 dark:border-[#242428]">
                    <p className="text-sm font-bold text-[#0E1B2C] dark:text-white">
                      No {selectedSpecialty} physicians online right now
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-1">
                      Switch back to All specialties to view available doctors.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedSpecialty('All')}
                      className="mt-3 px-4 py-2 rounded-xl bg-[#0D9488] text-white text-xs font-semibold cursor-pointer"
                    >
                      View All Physicians
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredDoctors.map((doc) => {
                      const isExpanded = expandedDoctorId === doc.id;
                      const activeSlotId = getSelectedSlotForDoctor(doc);
                      const avatarAccent =
                        doc.specialty === 'Cardiologist'
                          ? 'rose'
                          : doc.specialty === 'Diabetologist'
                          ? 'blue'
                          : 'teal';

                      return (
                        <div
                          key={doc.id}
                          className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                            isExpanded
                              ? 'bg-[#F0FDFA] dark:bg-teal-950/25 border-[#0D9488]/35 dark:border-teal-800/70 shadow-xs'
                              : 'bg-[#F8FAFC] dark:bg-[#111113] border-slate-900/[0.07] dark:border-[#1F1F1F] hover:border-[#0D9488]/30 dark:hover:border-teal-800/60'
                          }`}
                        >
                          {/* Always-Visible Clickable Profile Header (Expands / Contracts In-Place) */}
                          <div
                            role="button"
                            tabIndex={0}
                            aria-expanded={isExpanded}
                            onClick={() => handleToggleDoctor(doc)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleToggleDoctor(doc);
                              }
                            }}
                            className="w-full p-4 flex items-center justify-between gap-3 cursor-pointer select-none transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <DoctorAvatarSvg
                                gender={doc.gender}
                                accent={avatarAccent}
                                size={isExpanded ? 'md' : 'sm'}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h3 className="text-sm sm:text-base font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading truncate">
                                    {doc.name}
                                  </h3>
                                  <span
                                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                                      doc.isOnlineNow
                                        ? 'bg-[#DCFCE7] text-[#047857] dark:bg-emerald-500/20 dark:text-emerald-300'
                                        : 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-300'
                                    }`}
                                  >
                                    {doc.isOnlineNow ? 'Online Now' : doc.nextSlotLabel}
                                  </span>
                                </div>

                                <p className="text-xs font-semibold text-[#0D9488] dark:text-teal-400 truncate mt-0.5">
                                  {doc.specialty}
                                  <span className="font-medium text-[#64748B] dark:text-[#A1A1AA]">
                                    {' '}
                                    · {doc.experienceYears} yrs exp · ₹{doc.feeInr}
                                  </span>
                                </p>

                                {!isExpanded && (
                                  <div className="flex items-center gap-2 mt-1 text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
                                    <span className="inline-flex items-center gap-0.5 text-[#0E1B2C] dark:text-[#E2E8F0] font-semibold">
                                      <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                                      {doc.rating.toFixed(1)}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="truncate">{doc.qualification}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {!isExpanded && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenBookingForDoctor(doc);
                                  }}
                                  className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#1A1A1D] hover:bg-[#0D9488] hover:text-white dark:hover:bg-[#0D9488] text-[#0E1B2C] dark:text-[#F8FAFC] border border-slate-900/[0.08] dark:border-[#26262A] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  Book
                                </button>
                              )}
                              <span
                                aria-hidden="true"
                                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 ${
                                  isExpanded
                                    ? 'bg-[#0D9488]/15 text-[#0D9488] dark:bg-teal-500/20 dark:text-teal-300 rotate-180'
                                    : 'bg-slate-900/[0.04] dark:bg-white/[0.06] text-[#64748B] dark:text-[#A1A1AA]'
                                }`}
                              >
                                <ChevronDown className="w-4 h-4" />
                              </span>
                            </div>
                          </div>

                          {/* Smooth In-Place Expand / Contract Body */}
                          <div
                            className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
                              isExpanded
                                ? 'grid-rows-[1fr] opacity-100'
                                : 'grid-rows-[0fr] opacity-0'
                            }`}
                          >
                            <div className="overflow-hidden">
                              <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-1 space-y-4 border-t border-[#0D9488]/15 dark:border-teal-800/40">
                                {/* Credentials, Hospital, Rating & Next Slot */}
                                <div className="space-y-1.5 pt-2">
                                  <p className="text-xs sm:text-sm font-medium text-[#475569] dark:text-[#CBD5E1]">
                                    {doc.qualification}
                                    {doc.nmcRegistrationNo ? ` · ${doc.nmcRegistrationNo}` : ''} ·{' '}
                                    {doc.languages.join(', ')}
                                  </p>

                                  {doc.hospitalAffiliation && (
                                    <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] inline-flex items-center gap-1.5">
                                      <Building2 className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
                                      <span>{doc.hospitalAffiliation}</span>
                                    </p>
                                  )}

                                  <div className="flex items-center gap-3 text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA] flex-wrap tabular-nums">
                                    <span className="inline-flex items-center gap-1 text-[#0E1B2C] dark:text-white">
                                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                                      <span>{doc.rating.toFixed(1)}</span>
                                      <span className="font-medium text-[#64748B] dark:text-[#A1A1AA]">
                                        ({doc.consultCount.toLocaleString()}+ consults)
                                      </span>
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1 text-[#0D9488] dark:text-teal-400">
                                      <Clock className="w-3.5 h-3.5" />
                                      <span>Next Slot: {doc.nextSlotLabel}</span>
                                    </span>
                                  </div>
                                </div>

                                {doc.bio && (
                                  <p className="text-xs sm:text-[13px] leading-relaxed text-[#475569] dark:text-[#CBD5E1] bg-white/75 dark:bg-black/40 rounded-xl px-3.5 py-2.5 border border-[#0D9488]/10 dark:border-teal-900/40">
                                    {doc.bio}
                                  </p>
                                )}

                                {/* Interactive Time Slot Picker */}
                                {doc.availableSlots && doc.availableSlots.length > 0 && (
                                  <div className="space-y-2">
                                    <p className="text-xs font-bold text-[#475569] dark:text-[#A1A1AA]">
                                      Choose Available Slot
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                      {doc.availableSlots.map((slot) => {
                                        const isSlotActive = activeSlotId === slot.slotId;
                                        return (
                                          <button
                                            key={slot.slotId}
                                            type="button"
                                            onClick={() =>
                                              setSelectedSlotByDoctor((prev) => ({
                                                ...prev,
                                                [doc.id]: slot.slotId,
                                              }))
                                            }
                                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer tabular-nums ${
                                              isSlotActive
                                                ? 'bg-[#0D9488] text-white border-[#0D9488] shadow-xs'
                                                : 'bg-white dark:bg-[#0D0D0F] text-[#334155] dark:text-[#CBD5E1] border-slate-900/[0.08] dark:border-[#242428] hover:border-[#0D9488]'
                                            }`}
                                          >
                                            {slot.label}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}

                                {/* Closed-Loop Auto-Share Controls */}
                                <div className="space-y-2.5 pt-3 border-t border-[#0D9488]/15 dark:border-teal-800/40">
                                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                                    <span className="text-xs sm:text-sm font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]">
                                      Auto-Share {activeMember?.name?.split(' ')[0] || 'Member'}&apos;s
                                      30-Day Vitals &amp; Vitals Report PDF
                                    </span>
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={autoShareSummary}
                                      onClick={() => setAutoShareSummary((v) => !v)}
                                      className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                                        autoShareSummary
                                          ? 'bg-[#0D9488]'
                                          : 'bg-slate-300 dark:bg-[#2C2C2E]'
                                      }`}
                                    >
                                      <span
                                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform mt-0.5 ${
                                          autoShareSummary ? 'translate-x-5.5' : 'translate-x-0.5'
                                        }`}
                                      />
                                    </button>
                                  </label>

                                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                                    <span className="text-xs sm:text-sm font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]">
                                      Ask About Jan Aushadhi Generic Switches
                                    </span>
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={askGenericSwitch}
                                      onClick={() => setAskGenericSwitch((v) => !v)}
                                      className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                                        askGenericSwitch
                                          ? 'bg-[#0D9488]'
                                          : 'bg-slate-300 dark:bg-[#2C2C2E]'
                                      }`}
                                    >
                                      <span
                                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform mt-0.5 ${
                                          askGenericSwitch ? 'translate-x-5.5' : 'translate-x-0.5'
                                        }`}
                                      />
                                    </button>
                                  </label>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleOpenBookingForDoctor(doc)}
                                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-sm sm:text-[15px] flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all cursor-pointer tabular-nums"
                                >
                                  <Video className="w-4 h-4" />
                                  <span>
                                    Book Video Consult with {doc.name.split(' ').slice(0, 2).join(' ')} · ₹
                                    {doc.feeInr}
                                  </span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* C. RIGHT COLUMN (5 / 12 ≈ 42%) — ALWAYS-LIVE AUTO-ATTACHED CLINICAL SUMMARY */}
          <aside className="lg:col-span-5 space-y-4">
            <div className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-5">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading leading-tight">
                    Auto-Attached Clinical Summary
                  </h2>
                  <p className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA] mt-1">
                    {activeMember?.name || 'Member'} · Past 30 Days
                  </p>
                </div>
                {activeMember && <MemberAvatar member={activeMember} size="sm" />}
              </div>

              {/* Top 2-Button Action Row: Export PDF & Share WhatsApp */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!activeMember}
                  onClick={() => setShowVitalsReport(true)}
                  className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>Export PDF</span>
                </button>

                <a
                  href={whatsappShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#121214] hover:bg-[#F8FAFC] dark:hover:bg-[#1B1B1E] border border-slate-900/12 dark:border-[#242428] text-[#0E1B2C] dark:text-[#F8FAFC] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 shrink-0" />
                  <span>Share WhatsApp</span>
                </a>
              </div>

              {/* 2x2 Live Metric Tiles */}
              {loadingSummary ? (
                <div className="grid grid-cols-2 gap-3">
                  {[0, 1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="h-28 rounded-2xl bg-[#F2F2F7] dark:bg-[#141416] animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {/* Tile 1: BP Average */}
                  <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#DC2626] dark:text-rose-400">
                        <Heart className="w-3.5 h-3.5 fill-current" />
                        <span>BP Average</span>
                      </span>
                      <MiniSparkline values={metrics.bpSparkValues} color="#14B8A6" />
                    </div>
                    <div>
                      <p className="text-lg sm:text-xl font-extrabold text-[#0E1B2C] dark:text-white font-heading tabular-nums leading-tight">
                        {metrics.avgSys && metrics.avgDia
                          ? `${metrics.avgSys}/${metrics.avgDia}`
                          : '--'}
                        <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] ml-1">
                          mmHg
                        </span>
                      </p>
                      <span
                        className={`inline-block mt-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-md ${statusTone(
                          metrics.bpEval?.status
                        )}`}
                      >
                        {metrics.bpEval
                          ? metrics.bpEval.status === 'green'
                            ? 'Optimal'
                            : metrics.bpEval.statusWord
                          : 'No logs'}
                      </span>
                    </div>
                  </div>

                  {/* Tile 2: Fasting Sugar */}
                  <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] flex flex-col justify-between gap-2">
                    <div className="flex items-center gap-1 text-xs font-bold text-[#0D9488] dark:text-teal-400">
                      <Droplets className="w-3.5 h-3.5" />
                      <span>{metrics.sugarIsFasting ? 'Fasting Sugar' : 'Blood Sugar'}</span>
                    </div>
                    <div>
                      <p className="text-lg sm:text-xl font-extrabold text-[#0E1B2C] dark:text-white font-heading tabular-nums leading-tight">
                        {metrics.avgSugar ?? '--'}
                        <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] ml-1">
                          mg/dL
                        </span>
                      </p>
                      <span
                        className={`inline-block mt-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-md ${statusTone(
                          metrics.sugarEval?.status
                        )}`}
                      >
                        {metrics.sugarEval
                          ? metrics.sugarEval.status === 'green'
                            ? 'Optimal'
                            : metrics.sugarEval.statusWord
                          : 'No logs'}
                      </span>
                    </div>
                  </div>

                  {/* Tile 3: Asian BMI */}
                  <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] flex flex-col justify-between gap-2">
                    <div className="flex items-center gap-1 text-xs font-bold text-[#2563EB] dark:text-sky-400">
                      <Scale className="w-3.5 h-3.5" />
                      <span>Asian BMI</span>
                    </div>
                    <div>
                      <p className="text-lg sm:text-xl font-extrabold text-[#0E1B2C] dark:text-white font-heading tabular-nums leading-tight">
                        {metrics.bmi ? metrics.bmi.bmi : '--'}
                        <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] ml-1">
                          {metrics.latestWeight ? `${metrics.latestWeight} kg` : 'kg/m²'}
                        </span>
                      </p>
                      <span
                        className={`inline-block mt-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-md ${statusTone(
                          metrics.bmi?.status
                        )}`}
                      >
                        {metrics.bmi
                          ? metrics.bmi.status === 'green'
                            ? 'Normal'
                            : metrics.bmi.statusWord
                          : 'Add weight'}
                      </span>
                    </div>
                  </div>

                  {/* Tile 4: Vitality Score */}
                  <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-xs font-bold text-[#0D9488] dark:text-teal-400">
                        <Activity className="w-3.5 h-3.5" />
                        <span>Vitality</span>
                      </div>
                      <p className="text-lg sm:text-xl font-extrabold text-[#0E1B2C] dark:text-white font-heading mt-1 tabular-nums">
                        {metrics.scoreDetails.score}
                        <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                          /100
                        </span>
                      </p>
                      <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] truncate">
                        {metrics.scoreDetails.category}
                      </p>
                    </div>

                    <svg viewBox="0 0 56 56" className="w-12 h-12 -rotate-90 shrink-0" aria-hidden="true">
                      <circle
                        cx="28"
                        cy="28"
                        r="22"
                        stroke="currentColor"
                        className="text-slate-200 dark:text-[#222224]"
                        strokeWidth="5"
                        fill="none"
                      />
                      <circle
                        cx="28"
                        cy="28"
                        r="22"
                        stroke="#14B8A6"
                        strokeWidth="5"
                        strokeLinecap="round"
                        fill="none"
                        strokeDasharray={scoreCircumference}
                        strokeDashoffset={scoreStrokeOffset}
                      />
                    </svg>
                  </div>
                </div>
              )}

              {/* Active Medications List */}
              <div className="pt-3 border-t border-slate-900/[0.07] dark:border-[#1F1F1F] space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#64748B] dark:text-[#A1A1AA]">
                    Active Medications
                  </h3>
                  <span className="text-xs font-semibold text-[#0E1B2C] dark:text-slate-200 tabular-nums">
                    {medicines.length} active
                  </span>
                </div>

                {medicines.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] py-2">
                    No active medications recorded for {activeMember?.name || 'this member'}.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-900/[0.06] dark:divide-[#1F1F1F]">
                    {medicines.slice(0, 4).map((med) => (
                      <div key={med.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] truncate">
                            {med.name}{' '}
                            <span className="font-semibold text-[#0D9488] dark:text-teal-400">
                              {med.dose}
                            </span>
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA] mt-0.5 truncate">
                            {med.times.join(', ')}
                            {med.instructions ? ` · ${med.instructions}` : ''}
                          </p>
                        </div>
                        {med.condition && (
                          <span className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] shrink-0 max-w-[110px] truncate">
                            {med.condition}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Generic Switch Confirmation Banner (Soft Emerald Box) */}
              {metrics.genericMatch ? (
                <div className="p-3.5 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/35 border border-emerald-500/25 text-left">
                  <p className="text-xs font-bold text-[#047857] dark:text-emerald-300">
                    Flagged for Doctor Confirmation
                  </p>
                  <p className="text-xs text-[#065F46] dark:text-emerald-200/90 mt-0.5 leading-relaxed">
                    Switch <strong>{metrics.genericMatch.medName}</strong> to{' '}
                    <strong>{metrics.genericMatch.genericLabel}</strong> (Save up to{' '}
                    <span className="tabular-nums font-bold">{metrics.genericMatch.savingsPct}%</span>)
                  </p>
                </div>
              ) : medicines.length > 0 ? (
                <div className="p-3.5 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/35 border border-emerald-500/25 text-left">
                  <p className="text-xs font-bold text-[#047857] dark:text-emerald-300">
                    Same-Salt Generic Review Ready
                  </p>
                  <p className="text-xs text-[#065F46] dark:text-emerald-200/90 mt-0.5 leading-relaxed">
                    Ask your consulting physician to confirm Jan Aushadhi generic equivalents for{' '}
                    {activeMember?.name?.split(' ')[0] || 'this member'}&apos;s prescriptions.
                  </p>
                </div>
              ) : null}

              {/* Bottom Attachment Chip */}
              <button
                type="button"
                disabled={!activeMember}
                onClick={() => setShowVitalsReport(true)}
                className="w-full p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#121214] hover:bg-[#F1F5F9] dark:hover:bg-[#18181B] border border-slate-900/[0.07] dark:border-[#1F1F1F] flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer disabled:opacity-50"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC] truncate font-mono">
                      {sanitizedReportFilename}
                    </p>
                    <p className="text-[11px] text-[#047857] dark:text-emerald-400 font-semibold">
                      Ready for call
                    </p>
                  </div>
                </div>
                <CheckCircle2 className="w-4.5 h-4.5 text-[#10B981] shrink-0" />
              </button>
            </div>
          </aside>
        </div>
      </main>

      {/* Vitals Report PDF Export Modal */}
      {showVitalsReport && activeMember && (
        <ShareDoctorReport
          member={activeMember}
          readings={readings}
          medicines={medicines}
          onClose={() => setShowVitalsReport(false)}
        />
      )}

      {/* Consult History Drawer */}
      {showHistoryDrawer && (
        <ConsultHistoryDrawer
          appointments={appointments}
          members={selectableMembers}
          selectedMember={activeMember}
          onJoinRoom={(app) => {
            setShowHistoryDrawer(false);
            setActiveRoomAppointment(app);
          }}
          onDelete={handleDeleteAppointment}
          onClose={() => setShowHistoryDrawer(false)}
          language={language}
        />
      )}

      {/* Booking Confirmation Modal */}
      {bookingDoctor && activeMember && (
        <BookingConfirmModal
          doctor={bookingDoctor}
          member={activeMember}
          initialSlotId={getSelectedSlotForDoctor(bookingDoctor)}
          autoShareSummary={autoShareSummary}
          askGenericSwitch={askGenericSwitch}
          onConfirm={handleConfirmBooking}
          onClose={() => setBookingDoctor(null)}
          submitting={submittingBooking}
          language={language}
        />
      )}

      {/* Simulated In-App Video Consultation Room Modal */}
      {activeRoomAppointment && activeMember && (
        <LiveConsultRoomModal
          appointment={activeRoomAppointment}
          member={activeMember}
          avgBpText={
            metrics.avgSys && metrics.avgDia ? `${metrics.avgSys}/${metrics.avgDia} mmHg` : '--'
          }
          avgFastingText={metrics.avgSugar ? `${metrics.avgSugar} mg/dL` : '--'}
          bmi={metrics.bmi}
          latestWeight={metrics.latestWeight}
          scoreDetails={metrics.scoreDetails}
          medicines={medicines}
          onClose={() => setActiveRoomAppointment(null)}
        />
      )}
    </div>
  );
};
