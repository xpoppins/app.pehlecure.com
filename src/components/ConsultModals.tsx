import {
  Activity,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Heart,
  Mic,
  MicOff,
  PhoneOff,
  Pill,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Appointment, ConsultDoctor, HealthScoreDetails, Member, Medicine } from '../types';
import { BmiResult } from '../utils/healthRules';
import { MemberAvatar } from './MemberAvatar';

export const DoctorAvatarSvg: React.FC<{
  gender?: 'male' | 'female';
  accent?: 'teal' | 'blue' | 'rose';
  size?: 'sm' | 'md' | 'lg';
}> = ({ gender = 'female', accent = 'teal', size = 'md' }) => {
  const sizeClass =
    size === 'sm' ? 'w-11 h-11' : size === 'lg' ? 'w-20 h-20' : 'w-14 h-14';
  const bgClass =
    accent === 'blue'
      ? 'bg-[#E5EFF7] dark:bg-[#14202C]'
      : accent === 'rose'
      ? 'bg-[#F8EAE6] dark:bg-[#2A1B19]'
      : 'bg-[#E2F5F2] dark:bg-[#112624]';

  return (
    <div
      className={`${sizeClass} ${bgClass} rounded-full overflow-hidden flex items-center justify-center shrink-0 ring-1 ring-slate-900/[0.08] dark:ring-white/15`}
      aria-hidden="true"
    >
      {gender === 'male' ? (
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
          {/* White coat */}
          <path d="M11 64C11 52 20.5 45.5 32 45.5C43.5 45.5 53 52 53 64" fill="#FFFFFF" />
          <path d="M25.5 45.5L32 55.5L38.5 45.5" fill="#0D9488" />
          {/* Stethoscope tube */}
          <path
            d="M23 47C23 54 27 57 32 57C37 57 41 54 41 47"
            stroke="#334155"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="41" cy="54.5" r="2.2" fill="#0D9488" stroke="#334155" strokeWidth="1.2" />
          {/* Neck */}
          <rect x="27.5" y="38.5" width="9" height="8.5" rx="4" fill="#D99B74" />
          {/* Ears & Face */}
          <circle cx="19" cy="29.5" r="3.2" fill="#D99B74" />
          <circle cx="45" cy="29.5" r="3.2" fill="#D99B74" />
          <ellipse cx="32" cy="29" rx="12.8" ry="13.8" fill="#EBB38D" />
          {/* Hair */}
          <path
            d="M19 27C19 17.5 24 13 32 13C40 13 45 17.5 45 27C43 21.5 39 18.8 32 18.8C25 18.8 21 21.5 19 27Z"
            fill="#1E293B"
          />
          {/* Glasses */}
          <rect x="22.8" y="25.8" width="7.2" height="5.2" rx="2" stroke="#334155" strokeWidth="1.4" fill="white" fillOpacity="0.25" />
          <rect x="34" y="25.8" width="7.2" height="5.2" rx="2" stroke="#334155" strokeWidth="1.4" fill="white" fillOpacity="0.25" />
          <path d="M30 28.4H34" stroke="#334155" strokeWidth="1.4" />
          <circle cx="26.4" cy="28.4" r="1.2" fill="#0F172A" />
          <circle cx="37.6" cy="28.4" r="1.2" fill="#0F172A" />
          {/* Warm smile */}
          <path d="M28.5 36.2C30.3 37.8 33.7 37.8 35.5 36.2" stroke="#8C4E32" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
          {/* Hair back */}
          <path d="M16 30C16 17.5 22.5 12.5 32 12.5C41.5 12.5 48 17.5 48 30V47C48 49 45 50 42 49H22C19 50 16 49 16 47V30Z" fill="#1E293B" />
          {/* White coat */}
          <path d="M12 64C12 52.5 21 46 32 46C43 46 52 52.5 52 64" fill="#FFFFFF" />
          <path d="M26 46L32 55L38 46" fill="#0D9488" />
          {/* Stethoscope */}
          <path
            d="M23.5 47.5C23.5 54 27 57 32 57C37 57 40.5 54 40.5 47.5"
            stroke="#334155"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="40.5" cy="54.5" r="2.2" fill="#0D9488" stroke="#334155" strokeWidth="1.2" />
          {/* Neck */}
          <rect x="28" y="39" width="8" height="8.5" rx="4" fill="#DFA27C" />
          {/* Face */}
          <ellipse cx="32" cy="29.5" rx="12" ry="13.2" fill="#F1BD9A" />
          {/* Front Hair */}
          <path
            d="M20 27C20.8 19 25.5 15.2 32 15.2C38.5 15.2 43.2 19 44 27C40.6 21.8 36.2 20 32 20C27.8 20 23.4 21.8 20 27Z"
            fill="#1E293B"
          />
          {/* Bindi */}
          <circle cx="32" cy="24.2" r="1.2" fill="#0D9488" />
          {/* Eyes */}
          <circle cx="27" cy="29" r="1.35" fill="#0F172A" />
          <circle cx="37" cy="29" r="1.35" fill="#0F172A" />
          {/* Warm Smile */}
          <path d="M28.4 35.8C30.3 37.6 33.7 37.6 35.6 35.8" stroke="#9A4E37" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
};

interface BookingConfirmModalProps {
  doctor: ConsultDoctor;
  member: Member;
  initialSlotId?: string;
  autoShareSummary: boolean;
  askGenericSwitch: boolean;
  onConfirm: (payload: { notes: string; slotId: string; slotLabel: string }) => Promise<void>;
  onClose: () => void;
  submitting: boolean;
  language: 'en' | 'hi';
}

export const BookingConfirmModal: React.FC<BookingConfirmModalProps> = ({
  doctor,
  member,
  initialSlotId,
  autoShareSummary,
  askGenericSwitch,
  onConfirm,
  onClose,
  submitting,
  language,
}) => {
  const slots =
    doctor.availableSlots && doctor.availableSlots.length > 0
      ? doctor.availableSlots.filter((s) => s.isAvailable !== false)
      : [{ slotId: 'default_1', label: doctor.nextSlotLabel, isAvailable: true }];

  const [selectedSlotId, setSelectedSlotId] = useState<string>(
    initialSlotId && slots.some((s) => s.slotId === initialSlotId)
      ? initialSlotId
      : slots[0]?.slotId || 'default_1'
  );
  const [notes, setNotes] = useState('');

  useEffect(() => {
    const nextSlot =
      initialSlotId && slots.some((s) => s.slotId === initialSlotId)
        ? initialSlotId
        : slots[0]?.slotId || 'default_1';
    setSelectedSlotId(nextSlot);
  }, [doctor.id, initialSlotId]);

  const activeSlot = slots.find((s) => s.slotId === selectedSlotId) || slots[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-consult-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[22px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.08] dark:border-[#1F1F1F] shadow-2xl p-6 space-y-5 my-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#0D9488] dark:text-teal-400">
              {language === 'hi' ? 'वीडियो परामर्श पुष्टि' : 'Video Consult Confirmation'}
            </p>
            <h3
              id="book-consult-title"
              className="text-xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading mt-0.5"
            >
              {language === 'hi' ? 'परामर्श की पुष्टि करें' : 'Confirm Video Consult'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking confirmation"
            className="w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#171719] text-[#64748B] hover:text-[#0E1B2C] dark:hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Doctor + Patient summary */}
        <div className="space-y-3 p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F]">
          <div className="flex items-start gap-3">
            <DoctorAvatarSvg
              gender={doctor.gender}
              accent={doctor.specialty === 'Cardiologist' ? 'rose' : doctor.specialty === 'Diabetologist' ? 'blue' : 'teal'}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#0E1B2C] dark:text-white truncate">{doctor.name}</p>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                {doctor.specialty} · {doctor.qualification}
              </p>
              {doctor.hospitalAffiliation && (
                <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA] mt-0.5 truncate">
                  {doctor.hospitalAffiliation}
                </p>
              )}
              {doctor.nmcRegistrationNo && (
                <p className="text-[11px] font-semibold text-[#0D9488] dark:text-teal-400 mt-0.5 font-mono">
                  Verified · {doctor.nmcRegistrationNo}
                </p>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-900/[0.07] dark:border-[#1F1F1F] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <MemberAvatar member={member} size="sm" />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                  {language === 'hi' ? 'मरीज़ (Patient)' : 'Consulting for'}
                </p>
                <p className="text-sm font-bold text-[#0E1B2C] dark:text-white truncate">
                  {member.name} ({member.relation})
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                {language === 'hi' ? 'शुल्क' : 'Consult Fee'}
              </p>
              <p className="text-base font-extrabold text-[#0E1B2C] dark:text-white tabular-nums">
                ₹{doctor.feeInr}
              </p>
            </div>
          </div>
        </div>

        {/* Selectable Time Slot */}
        <div>
          <p className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA] mb-2">
            {language === 'hi' ? 'परामर्श का समय चुनें' : 'Select Consultation Slot'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {slots.map((slot) => {
              const isSelected = activeSlot?.slotId === slot.slotId;
              return (
                <button
                  key={slot.slotId}
                  type="button"
                  onClick={() => setSelectedSlotId(slot.slotId)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold text-left border transition-all cursor-pointer tabular-nums ${
                    isSelected
                      ? 'bg-[#E6F7F5] dark:bg-teal-950/60 border-[#0D9488] text-[#0D9488] dark:text-teal-300'
                      : 'bg-[#F8FAFC] dark:bg-[#121214] border-slate-900/[0.07] dark:border-[#1F1F1F] text-[#475569] dark:text-[#A1A1AA] hover:border-[#0D9488]/50'
                  }`}
                >
                  {slot.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Attached items */}
        <div className="space-y-2 text-xs">
          <div className="flex items-center gap-2 text-[#0E1B2C] dark:text-slate-200 font-medium">
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                autoShareSummary ? 'text-[#0D9488] dark:text-teal-400' : 'text-slate-400'
              }`}
            />
            <span>
              {autoShareSummary
                ? `Auto-Attached 30-Day Vitals Summary (${member.name})`
                : '30-Day Vitals Summary will not be pre-attached'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[#0E1B2C] dark:text-slate-200 font-medium">
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                askGenericSwitch ? 'text-[#0D9488] dark:text-teal-400' : 'text-slate-400'
              }`}
            />
            <span>
              {askGenericSwitch
                ? 'Doctor prompted to review Jan Aushadhi same-salt generics'
                : 'Generic switch review not requested'}
            </span>
          </div>
        </div>

        {/* Optional Note */}
        <div>
          <label
            htmlFor="consult-symptom-note"
            className="block text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA] mb-1.5"
          >
            {language === 'hi' ? 'लक्षण या सवाल (वैकल्पिक)' : 'Primary concern or question (optional)'}
          </label>
          <textarea
            id="consult-symptom-note"
            rows={2}
            maxLength={400}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              language === 'hi'
                ? 'जैसे: सुबह का बीपी थोड़ा बढ़ा हुआ है, दवाई की खुराक पूछनी है...'
                : 'e.g. Morning BP slightly elevated this week, review dosage...'
            }
            className="w-full rounded-xl bg-[#F2F2F7] dark:bg-black border border-slate-900/[0.08] dark:border-[#222224] px-3.5 py-2.5 text-sm text-[#0E1B2C] dark:text-white placeholder-[#94A3B8] focus:outline-none focus:border-[#0D9488] resize-none"
          />
        </div>

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-12 rounded-xl bg-[#F2F2F7] dark:bg-[#171719] text-[#0E1B2C] dark:text-slate-200 font-semibold text-sm cursor-pointer hover:bg-slate-200/80 dark:hover:bg-[#222226] transition-colors"
          >
            {language === 'hi' ? 'रद्द करें' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() =>
              onConfirm({
                notes,
                slotId: activeSlot?.slotId || 'default_1',
                slotLabel: activeSlot?.label || doctor.nextSlotLabel,
              })
            }
            className="flex-[1.5] h-12 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-[0.98] transition-all disabled:opacity-60"
          >
            <Video className="w-4 h-4" />
            <span>
              {submitting
                ? language === 'hi'
                  ? 'बुक हो रहा है...'
                  : 'Booking...'
                : language === 'hi'
                ? 'पुष्टि करें और कॉल शुरू करें'
                : 'Confirm & Start Consult'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface LiveConsultRoomModalProps {
  appointment: Appointment;
  member: Member;
  avgBpText: string;
  avgFastingText: string;
  bmi: BmiResult | null;
  latestWeight: number | null;
  scoreDetails: HealthScoreDetails;
  medicines: Medicine[];
  onClose: () => void;
}

export const LiveConsultRoomModal: React.FC<LiveConsultRoomModalProps> = ({
  appointment,
  member,
  avgBpText,
  avgFastingText,
  bmi,
  latestWeight,
  scoreDetails,
  medicines,
  onClose,
}) => {
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="consult-room-title"
      className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto"
    >
      <div className="w-full max-w-5xl rounded-[24px] bg-[#0B0F14] border border-white/10 shadow-2xl overflow-hidden flex flex-col lg:grid lg:grid-cols-12 my-auto max-h-[92vh]">
        {/* Left: Video Call Stage */}
        <div className="lg:col-span-8 flex flex-col justify-between p-5 sm:p-6 bg-gradient-to-b from-[#111923] to-[#080B10] min-h-[380px] sm:min-h-[480px] relative">
          {/* Top room bar */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#0D9488]/20 text-[#2DD4BF] flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 id="consult-room-title" className="text-sm font-bold text-white">
                  {appointment.doctorName}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {appointment.specialty || 'Video Consultation'} · Room{' '}
                  <span className="font-mono text-teal-300">{appointment.meetingRoomCode || 'PC-LIVE'}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-semibold tabular-nums">
                In Call · {mins}:{secs}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close room"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Center physician preview */}
          <div className="flex flex-col items-center justify-center text-center py-8 gap-3">
            <div className="relative">
              <DoctorAvatarSvg
                gender={appointment.doctorName.includes('Rajesh') ? 'male' : 'female'}
                size="lg"
              />
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-[#0B0F14]" />
            </div>
            <div>
              <p className="text-lg font-bold text-white font-heading">{appointment.doctorName}</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Encrypted consultation room ready · Reviewing {member.name}&apos;s 30-day vitals
              </p>
            </div>

            {/* Self preview pip */}
            <div className="mt-2 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 flex items-center gap-2.5">
              <MemberAvatar member={member} size="xs" />
              <div className="text-left">
                <p className="text-xs font-semibold text-white">{member.name}</p>
                <p className="text-[10px] text-slate-400">
                  {camOn ? 'Camera preview ready' : 'Camera paused'} · {micOn ? 'Mic active' : 'Muted'}
                </p>
              </div>
            </div>
          </div>

          {/* Bottom media controls */}
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setMicOn((v) => !v)}
              className={`h-11 px-4 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                micOn
                  ? 'bg-white/10 hover:bg-white/15 text-white'
                  : 'bg-red-500/20 text-red-300 border border-red-500/30'
              }`}
            >
              {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span>{micOn ? 'Mute' : 'Unmute'}</span>
            </button>

            <button
              type="button"
              onClick={() => setCamOn((v) => !v)}
              className={`h-11 px-4 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                camOn
                  ? 'bg-white/10 hover:bg-white/15 text-white'
                  : 'bg-red-500/20 text-red-300 border border-red-500/30'
              }`}
            >
              {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
              <span>{camOn ? 'Camera' : 'Camera Off'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="h-11 px-5 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
            >
              <PhoneOff className="w-4 h-4" />
              <span>End Consult</span>
            </button>
          </div>
        </div>

        {/* Right: Patient Live Vitals Sidebar */}
        <div className="lg:col-span-4 bg-[#10141A] border-t lg:border-t-0 lg:border-l border-white/10 p-5 overflow-y-auto space-y-4 text-left">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <MemberAvatar member={member} size="sm" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-teal-400">Live Shared Vitals</p>
                <p className="text-sm font-bold text-white truncate">{member.name}</p>
              </div>
            </div>
            <span className="text-xs font-bold text-emerald-400 tabular-nums shrink-0">
              {scoreDetails.score}/100
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.07]">
              <div className="flex items-center gap-1 text-[11px] text-rose-400 font-semibold">
                <Heart className="w-3 h-3" />
                <span>BP Avg</span>
              </div>
              <p className="text-sm font-extrabold text-white mt-1 tabular-nums">{avgBpText}</p>
            </div>

            <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.07]">
              <div className="flex items-center gap-1 text-[11px] text-teal-400 font-semibold">
                <Activity className="w-3 h-3" />
                <span>Sugar Avg</span>
              </div>
              <p className="text-sm font-extrabold text-white mt-1 tabular-nums">{avgFastingText}</p>
            </div>

            <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.07]">
              <p className="text-[11px] text-sky-400 font-semibold">Asian BMI</p>
              <p className="text-sm font-extrabold text-white mt-1 tabular-nums">
                {bmi ? `${bmi.bmi}` : '--'}
                {latestWeight ? ` · ${latestWeight} kg` : ''}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.07]">
              <p className="text-[11px] text-emerald-400 font-semibold">Summary PDF</p>
              <p className="text-xs font-bold text-white mt-1">
                {appointment.autoShareSummary ? 'Auto-Shared' : 'Manual'}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-400 mb-2 flex items-center gap-1.5">
              <Pill className="w-3.5 h-3.5 text-teal-400" />
              <span>Active Medications ({medicines.length})</span>
            </p>
            <div className="space-y-1.5">
              {medicines.length === 0 ? (
                <p className="text-xs text-slate-500">No active medications logged.</p>
              ) : (
                medicines.slice(0, 5).map((m) => (
                  <div
                    key={m.id}
                    className="px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06] text-xs"
                  >
                    <p className="font-semibold text-white">
                      {m.name} <span className="text-teal-400 font-normal">({m.dose})</span>
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                      {m.times.join(', ')}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ConsultHistoryDrawerProps {
  appointments: Appointment[];
  members: Member[];
  selectedMember: Member | null;
  onJoinRoom: (appointment: Appointment) => void;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
  language: 'en' | 'hi';
}

export const ConsultHistoryDrawer: React.FC<ConsultHistoryDrawerProps> = ({
  appointments,
  members,
  selectedMember,
  onJoinRoom,
  onDelete,
  onClose,
  language,
}) => {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const resolveMemberName = (memberId: string) =>
    members.find((m) => m.id === memberId)?.name || selectedMember?.name || 'Family Member';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="consult-history-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-white dark:bg-[#0A0A0A] border-l border-slate-900/[0.08] dark:border-[#1F1F1F] shadow-2xl flex flex-col"
      >
        <div className="px-5 py-4 border-b border-slate-900/[0.07] dark:border-[#1F1F1F] flex items-center justify-between gap-3">
          <div>
            <h3
              id="consult-history-title"
              className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading"
            >
              {language === 'hi' ? 'परामर्श इतिहास' : 'Consult History'}
            </h3>
            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
              {selectedMember
                ? `${selectedMember.name} · ${appointments.length} recorded`
                : `${appointments.length} consultations`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close consult history"
            className="w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#171719] text-[#64748B] hover:text-[#0E1B2C] dark:hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {appointments.length === 0 ? (
            <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-slate-300 dark:border-[#242428]">
              <Stethoscope className="w-8 h-8 text-[#0D9488] dark:text-teal-400 mx-auto mb-2.5 opacity-80" />
              <p className="text-sm font-bold text-[#0E1B2C] dark:text-white">
                {language === 'hi' ? 'अभी तक कोई परामर्श नहीं' : 'No consultations yet'}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-1">
                {language === 'hi'
                  ? 'बुक किए गए वीडियो परामर्श और डॉक्टर विज़िट यहाँ दिखाई देंगे।'
                  : 'Scheduled video consultations and doctor visits will appear here.'}
              </p>
            </div>
          ) : (
            appointments.map((app) => (
              <div
                key={app.id}
                className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.07] dark:border-[#1F1F1F] space-y-2.5 text-left"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0E1B2C] dark:text-white truncate">
                      {app.doctorName}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                      {app.specialty || 'Consultation'} · {resolveMemberName(app.memberId)}
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold capitalize px-2 py-0.5 rounded-md bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400 shrink-0">
                    {app.status || 'scheduled'}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs text-[#64748B] dark:text-[#A1A1AA] tabular-nums flex-wrap">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{app.date}</span>
                  </span>
                  {app.time && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{app.time}</span>
                    </span>
                  )}
                  {app.feeInr !== undefined && (
                    <span className="font-semibold text-[#0E1B2C] dark:text-slate-200">
                      ₹{app.feeInr}
                    </span>
                  )}
                </div>

                {app.autoShareSummary && (
                  <p className="text-[11px] text-[#0D9488] dark:text-teal-400 font-medium flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>30-day vitals summary attached</span>
                  </p>
                )}

                {app.notes && (
                  <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] italic">{app.notes}</p>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  {app.meetingRoomCode ? (
                    <button
                      type="button"
                      onClick={() => onJoinRoom(app)}
                      className="h-9 px-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>Open Consult Room</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#64748B] dark:text-[#A1A1AA]">
                      {app.clinic || 'Clinic visit'}
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={deletingId === app.id}
                    onClick={async () => {
                      setDeletingId(app.id);
                      try {
                        await onDelete(app.id);
                      } finally {
                        setDeletingId(null);
                      }
                    }}
                    className="h-9 px-2.5 rounded-xl text-xs font-semibold text-[#64748B] hover:text-[#EF4444] dark:text-[#A1A1AA] dark:hover:text-red-400 inline-flex items-center gap-1 cursor-pointer transition-colors"
                    aria-label="Remove consultation"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{deletingId === app.id ? '...' : 'Cancel'}</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
