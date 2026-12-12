import {
  AlertTriangle,
  Check,
  Clock,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import { Reading, ReadingType, SugarContext } from '../types';
import {
  bmiInfo,
  bpStatus,
  pulseStatus,
  sugarStatus,
  validateInputRange,
} from '../utils/healthRules';
import { ParsedSpeechData } from '../utils/speechParser';
import {
  formatLiveIST,
  formatStoredToIST,
  getISTDateTimeLocal,
  istDateTimeLocalToISO,
} from '../utils/timeUtils';
import { useBackDismiss } from '../utils/backNavigation';
import { MemberAvatar } from './MemberAvatar';
import { ProTipRemarksCard } from './ProTipRemarksCard';
import { VoiceInput } from './VoiceInput';

interface AddSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (savedReading: Reading, memberName: string) => void;
  defaultMemberId?: string;
}

export const AddSheet: React.FC<AddSheetProps> = ({
  isOpen,
  onClose,
  onSuccess,
  defaultMemberId,
}) => {
  const { user, isManager, members } = useAuth();
  const { language } = usePreferences();

  useBackDismiss(isOpen, onClose);

  const [selectedMemberId, setSelectedMemberId] = useState<string>(() => {
    if (!isManager && user?.memberId) return user.memberId;
    return defaultMemberId || members[0]?.id || '';
  });

  const [readingType, setReadingType] = useState<ReadingType>('bp');
  const [showMemberPicker, setShowMemberPicker] = useState(false);

  const [activeBpField, setActiveBpField] = useState<'systolic' | 'diastolic' | 'pulse'>('systolic');
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [pulse, setPulse] = useState('');

  const [sugar, setSugar] = useState('');
  const [sugarContext, setSugarContext] = useState<SugarContext>('fasting');

  const [weightKg, setWeightKg] = useState('');
  const [pulseOnly, setPulseOnly] = useState('');
  const [remark, setRemark] = useState('');

  const [isCustomTime, setIsCustomTime] = useState(false);
  const [liveTime, setLiveTime] = useState<Date>(() => new Date());
  const [takenAt, setTakenAt] = useState(() => getISTDateTimeLocal());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [warningAccepted, setWarningAccepted] = useState(false);

  // Keep selectedMemberId synced when members load or sheet opens with a defaultMemberId
  useEffect(() => {
    if (!isOpen) return;
    if (!isManager && user?.memberId) {
      setSelectedMemberId(user.memberId);
    } else if (defaultMemberId) {
      setSelectedMemberId(defaultMemberId);
    } else if (!selectedMemberId && members.length > 0) {
      setSelectedMemberId(members[0].id);
    }
    setFormError('');
    setWarningMsg(null);
    setWarningAccepted(false);
  }, [isOpen, defaultMemberId, isManager, user?.memberId, members, selectedMemberId]);

  useEffect(() => {
    if (isCustomTime || !isOpen) return;
    const interval = setInterval(() => {
      const now = new Date();
      setLiveTime(now);
      setTakenAt(getISTDateTimeLocal(now));
    }, 1000);
    return () => clearInterval(interval);
  }, [isCustomTime, isOpen]);

  const currentMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId) || members[0],
    [members, selectedMemberId]
  );

  // Live color-coded clinical feedback bar based on entered numbers
  const liveFeedback = useMemo(() => {
    if (readingType === 'bp') {
      const s = parseInt(systolic, 10);
      const d = parseInt(diastolic, 10);
      if (s >= 60 && d >= 40) {
        const res = bpStatus(s, d);
        return {
          status: res.status,
          label: language === 'hi' ? res.statusWordHi : res.status === 'green' ? 'Optimal' : res.statusWord,
          detail:
            language === 'hi'
              ? `${s}/${d} — ${res.textHi}`
              : `${s}/${d} mmHg • ${res.text}`,
        };
      }
      return null;
    }
    if (readingType === 'sugar') {
      const val = parseInt(sugar, 10);
      if (val >= 30) {
        const res = sugarStatus(val, sugarContext);
        return {
          status: res.status,
          label: language === 'hi' ? res.statusWordHi : res.status === 'green' ? 'Optimal' : res.statusWord,
          detail:
            language === 'hi'
              ? `${val} mg/dL — ${res.textHi}`
              : `${val} mg/dL • ${res.text}`,
        };
      }
      return null;
    }
    if (readingType === 'weight') {
      const w = parseFloat(weightKg);
      if (w >= 15 && currentMember?.heightCm) {
        const res = bmiInfo(w, currentMember.heightCm);
        if (res) {
          return {
            status: res.status,
            label: `BMI ${res.bmi}`,
            detail: language === 'hi' ? res.textHi : res.text,
          };
        }
      }
      return null;
    }
    if (readingType === 'pulse') {
      const p = parseInt(pulseOnly, 10);
      if (p >= 35) {
        const res = pulseStatus(p);
        return {
          status: res.status,
          label: language === 'hi' ? res.statusWordHi : res.status === 'green' ? 'Optimal' : res.statusWord,
          detail: language === 'hi' ? `${p} bpm — ${res.textHi}` : `${p} bpm • ${res.text}`,
        };
      }
      return null;
    }
    return null;
  }, [readingType, systolic, diastolic, sugar, sugarContext, weightKg, pulseOnly, currentMember?.heightCm, language]);

  if (!isOpen) return null;

  const resetInputs = () => {
    setSystolic('');
    setDiastolic('');
    setPulse('');
    setActiveBpField('systolic');
    setSugar('');
    setWeightKg('');
    setPulseOnly('');
    setRemark('');
    setFormError('');
    setWarningMsg(null);
    setWarningAccepted(false);
    setShowMemberPicker(false);
  };

  const handleDigit = (digit: string) => {
    setFormError('');
    if (readingType === 'bp') {
      if (activeBpField === 'systolic') {
        if (systolic.length < 3) {
          const next = systolic + digit;
          setSystolic(next);
          if (next.length === 3 || parseInt(next, 10) >= 140) {
            setActiveBpField('diastolic');
          }
        }
      } else if (activeBpField === 'diastolic') {
        if (diastolic.length < 3) {
          const next = diastolic + digit;
          setDiastolic(next);
          if (next.length === 2 && parseInt(next, 10) >= 40 && parseInt(next, 10) <= 99) {
            // keep allowing 3rd digit if user enters >= 100, user can tap pulse anytime
          }
        }
      } else if (activeBpField === 'pulse') {
        if (pulse.length < 3) {
          setPulse(pulse + digit);
        }
      }
    } else if (readingType === 'sugar') {
      if (sugar.length < 3) setSugar(sugar + digit);
    } else if (readingType === 'weight') {
      if (digit === '.' && weightKg.includes('.')) return;
      if (weightKg.length < 5) setWeightKg(weightKg + digit);
    } else if (readingType === 'pulse') {
      if (pulseOnly.length < 3) setPulseOnly(pulseOnly + digit);
    }
  };

  const handleBackspace = () => {
    if (readingType === 'bp') {
      if (activeBpField === 'systolic') setSystolic(systolic.slice(0, -1));
      else if (activeBpField === 'diastolic') {
        if (!diastolic) setActiveBpField('systolic');
        else setDiastolic(diastolic.slice(0, -1));
      } else if (activeBpField === 'pulse') {
        if (!pulse) setActiveBpField('diastolic');
        else setPulse(pulse.slice(0, -1));
      }
    } else if (readingType === 'sugar') {
      setSugar(sugar.slice(0, -1));
    } else if (readingType === 'weight') {
      setWeightKg(weightKg.slice(0, -1));
    } else if (readingType === 'pulse') {
      setPulseOnly(pulseOnly.slice(0, -1));
    }
  };

  const handleClear = () => {
    if (readingType === 'bp') {
      setSystolic('');
      setDiastolic('');
      setPulse('');
      setActiveBpField('systolic');
    } else if (readingType === 'sugar') {
      setSugar('');
    } else if (readingType === 'weight') {
      setWeightKg('');
    } else if (readingType === 'pulse') {
      setPulseOnly('');
    }
  };

  const handleVoiceData = (data: ParsedSpeechData) => {
    if (data.type) setReadingType(data.type);
    if (data.systolic) setSystolic(data.systolic.toString());
    if (data.diastolic) setDiastolic(data.diastolic.toString());
    if (data.pulse) setPulse(data.pulse.toString());
    if (data.sugar) setSugar(data.sugar.toString());
    if (data.sugarContext) setSugarContext(data.sugarContext);
    if (data.weightKg) setWeightKg(data.weightKg.toString());
  };

  const handleSave = async () => {
    setFormError('');
    const targetMemberId = selectedMemberId || currentMember?.id || '';
    if (!targetMemberId) {
      setFormError(language === 'hi' ? 'कृपया सदस्य चुनें' : 'Please select a family member');
      return;
    }

    if (readingType === 'bp') {
      const s = parseInt(systolic, 10);
      const d = parseInt(diastolic, 10);
      const p = pulse ? parseInt(pulse, 10) : undefined;
      if (!s || !d) {
        setFormError(
          language === 'hi'
            ? 'कृपया ऊपर और नीचे दोनों संख्याएं दर्ज करें'
            : 'Please enter both Upper and Lower numbers'
        );
        return;
      }
      if (!warningAccepted) {
        const v = validateInputRange('bp', { systolic: s, diastolic: d, pulse: p });
        if (v.isUnusual) {
          setWarningMsg(language === 'hi' ? v.warningMsgHi || '' : v.warningMsg || '');
          return;
        }
      }

      setSaving(true);
      try {
        const created = await api.addReading({
          memberId: targetMemberId,
          familyId: user?.familyId || 'f1',
          type: 'bp',
          systolic: s,
          diastolic: d,
          pulse: p,
          note: remark.trim(),
          takenAt: isCustomTime ? istDateTimeLocalToISO(takenAt) : new Date().toISOString(),
          addedByUid: user?.id,
        });
        resetInputs();
        onSuccess(created, currentMember?.name || 'Member');
      } catch (err: any) {
        setFormError(err.message || 'Failed to save');
      } finally {
        setSaving(false);
      }
    } else if (readingType === 'sugar') {
      const s = parseInt(sugar, 10);
      if (!s) {
        setFormError(
          language === 'hi' ? 'कृपया शुगर की संख्या दर्ज करें' : 'Please enter sugar value'
        );
        return;
      }
      if (!warningAccepted) {
        const v = validateInputRange('sugar', { sugar: s });
        if (v.isUnusual) {
          setWarningMsg(language === 'hi' ? v.warningMsgHi || '' : v.warningMsg || '');
          return;
        }
      }

      setSaving(true);
      try {
        const created = await api.addReading({
          memberId: targetMemberId,
          familyId: user?.familyId || 'f1',
          type: 'sugar',
          sugar: s,
          sugarContext,
          note: remark.trim(),
          takenAt: isCustomTime ? istDateTimeLocalToISO(takenAt) : new Date().toISOString(),
          addedByUid: user?.id,
        });
        resetInputs();
        onSuccess(created, currentMember?.name || 'Member');
      } catch (err: any) {
        setFormError(err.message || 'Failed to save');
      } finally {
        setSaving(false);
      }
    } else if (readingType === 'weight') {
      const w = parseFloat(weightKg);
      if (!w) {
        setFormError(language === 'hi' ? 'कृपया वज़न दर्ज करें' : 'Please enter weight in kg');
        return;
      }
      if (!warningAccepted) {
        const v = validateInputRange('weight', { weightKg: w });
        if (v.isUnusual) {
          setWarningMsg(language === 'hi' ? v.warningMsgHi || '' : v.warningMsg || '');
          return;
        }
      }

      setSaving(true);
      try {
        const created = await api.addReading({
          memberId: targetMemberId,
          familyId: user?.familyId || 'f1',
          type: 'weight',
          weightKg: w,
          takenAt: isCustomTime ? istDateTimeLocalToISO(takenAt) : new Date().toISOString(),
          addedByUid: user?.id,
        });
        resetInputs();
        onSuccess(created, currentMember?.name || 'Member');
      } catch (err: any) {
        setFormError(err.message || 'Failed to save');
      } finally {
        setSaving(false);
      }
    } else if (readingType === 'pulse') {
      const p = parseInt(pulseOnly, 10);
      if (!p) {
        setFormError(language === 'hi' ? 'कृपया धड़कन दर्ज करें' : 'Please enter pulse bpm');
        return;
      }

      setSaving(true);
      try {
        const created = await api.addReading({
          memberId: targetMemberId,
          familyId: user?.familyId || 'f1',
          type: 'pulse',
          pulse: p,
          takenAt: isCustomTime ? istDateTimeLocalToISO(takenAt) : new Date().toISOString(),
          addedByUid: user?.id,
        });
        resetInputs();
        onSuccess(created, currentMember?.name || 'Member');
      } catch (err: any) {
        setFormError(err.message || 'Failed to save');
      } finally {
        setSaving(false);
      }
    }
  };

  const feedbackStyle =
    liveFeedback?.status === 'red'
      ? 'bg-[#FEE2E2] dark:bg-red-500/15 text-[#B91C1C] dark:text-red-300 border-[#EF4444]/25'
      : liveFeedback?.status === 'amber'
      ? 'bg-[#FEF3C7] dark:bg-amber-500/15 text-[#B45309] dark:text-amber-300 border-[#F59E0B]/25'
      : 'bg-[#DCFCE7] dark:bg-emerald-500/15 text-[#047857] dark:text-emerald-300 border-[#10B981]/25';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-vitals-sheet-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md md:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-[28px] bg-[#F8FAFC] dark:bg-[#0A0A0A] border-t border-slate-200/80 dark:border-neutral-800 px-4 sm:px-6 pt-3 pb-6 pb-safe shadow-2xl relative animate-in slide-in-from-bottom duration-200"
      >
        {/* Drag Handle */}
        <div className="w-11 h-1.5 rounded-full bg-slate-300 dark:bg-neutral-700 mx-auto mb-3.5" />

        {/* Header: Log Vitals + Active Member Pill + Close X */}
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <h3
            id="add-vitals-sheet-title"
            className="text-xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight shrink-0"
          >
            {language === 'hi' ? 'माप दर्ज करें' : 'Log Vitals'}
          </h3>

          <div className="flex items-center gap-2 min-w-0">
            {currentMember && (
              <button
                type="button"
                onClick={() => {
                  if (isManager && members.length > 1) {
                    setShowMemberPicker((prev) => !prev);
                  }
                }}
                className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-white dark:bg-[#141414] border text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC] max-w-[170px] transition-colors ${
                  isManager && members.length > 1
                    ? 'border-[#0D9488]/40 hover:border-[#0D9488] cursor-pointer'
                    : 'border-slate-200/80 dark:border-neutral-800 cursor-default'
                }`}
                title={isManager ? 'Tap to switch family member' : currentMember.name}
              >
                <MemberAvatar member={currentMember} size="xs" />
                <span className="truncate">
                  {currentMember.name.split(' ')[0]}
                  {currentMember.relation ? ` (${currentMember.relation.split(' / ')[0]})` : ''}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white dark:bg-[#141414] border border-slate-200/80 dark:border-neutral-800 flex items-center justify-center text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white cursor-pointer shrink-0 active:scale-95 transition-transform"
              aria-label="Close add reading sheet"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>

        {/* Collapsible Horizontal Member Strip for Managers */}
        {isManager && members.length > 1 && showMemberPicker && (
          <div className="mb-3.5 animate-in fade-in slide-in-from-top-1 duration-150">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {members.map((m) => {
                const active = selectedMemberId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedMemberId(m.id);
                      setShowMemberPicker(false);
                    }}
                    className={`inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-all cursor-pointer border ${
                      active
                        ? 'bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300 border-[#0D9488]'
                        : 'bg-white dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] border-slate-200/80 dark:border-neutral-800'
                    }`}
                  >
                    <MemberAvatar member={m} size="xs" />
                    <span>{m.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Segmented Vitals Type Bar (Active tab Vibrant Orange matching reference) */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-[#141414] border border-slate-200/70 dark:border-neutral-800 mb-3.5">
          {[
            { id: 'bp', label: language === 'hi' ? 'बीपी' : 'Blood Pressure', short: 'BP' },
            { id: 'sugar', label: language === 'hi' ? 'शुगर' : 'Blood Sugar', short: 'Sugar' },
            { id: 'weight', label: language === 'hi' ? 'वज़न' : 'Weight', short: 'Weight' },
            { id: 'pulse', label: language === 'hi' ? 'धड़कन' : 'Pulse', short: 'Pulse' },
          ].map((t) => {
            const active = readingType === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (readingType !== t.id) setRemark('');
                  setReadingType(t.id as ReadingType);
                  setFormError('');
                }}
                className={`min-h-[38px] px-1.5 py-1.5 rounded-xl font-heading font-bold text-xs transition-all cursor-pointer truncate ${
                  active
                    ? 'bg-[#FF6B2B] text-white shadow-sm'
                    : 'text-[#475569] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                }`}
              >
                <span className="hidden sm:inline">{t.label}</span>
                <span className="sm:hidden">{language === 'hi' ? t.label : t.short}</span>
              </button>
            );
          })}
        </div>

        {formError && (
          <div className="p-2.5 mb-3 bg-[#FEE2E2] dark:bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#B91C1C] dark:text-[#FCA5A5] font-semibold text-xs rounded-xl text-center">
            {formError}
          </div>
        )}

        {/* TYPE-SPECIFIC READOUT CARD + LIVE FEEDBACK BAR */}
        {readingType === 'bp' && (
          <div className="rounded-2xl bg-white dark:bg-[#121214] border border-slate-200/80 dark:border-neutral-800 p-3.5 mb-3 shadow-2xs space-y-2.5">
            <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 text-center">
              {/* Systolic */}
              <button
                type="button"
                onClick={() => setActiveBpField('systolic')}
                className={`py-2 px-1 rounded-xl border-2 transition-all cursor-pointer ${
                  activeBpField === 'systolic'
                    ? 'border-[#FF6B2B] bg-[#FFF5F0] dark:bg-[#FF6B2B]/15'
                    : 'border-transparent hover:bg-slate-50 dark:hover:bg-[#1A1A1D]'
                }`}
              >
                <p className="text-3xl sm:text-4xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tabular-nums leading-none">
                  {systolic || <span className="opacity-25 font-normal">124</span>}
                </p>
                <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] mt-1 block">
                  {language === 'hi' ? 'ऊपर mmHg' : 'mmHg'}
                </span>
              </button>

              <span className="text-2xl font-light text-slate-300 dark:text-neutral-700 select-none">/</span>

              {/* Diastolic */}
              <button
                type="button"
                onClick={() => setActiveBpField('diastolic')}
                className={`py-2 px-1 rounded-xl border-2 transition-all cursor-pointer ${
                  activeBpField === 'diastolic'
                    ? 'border-[#0D9488] bg-[#E6F7F5] dark:bg-teal-950/50'
                    : 'border-transparent hover:bg-slate-50 dark:hover:bg-[#1A1A1D]'
                }`}
              >
                <p className="text-3xl sm:text-4xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tabular-nums leading-none">
                  {diastolic || <span className="opacity-25 font-normal">80</span>}
                </p>
                <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] mt-1 block">
                  {language === 'hi' ? 'नीचे mmHg' : 'mmHg'}
                </span>
              </button>

              <span className="w-px h-9 bg-slate-200 dark:bg-neutral-800 mx-0.5" />

              {/* Pulse (Optional) */}
              <button
                type="button"
                onClick={() => setActiveBpField('pulse')}
                className={`py-2 px-1 rounded-xl border-2 transition-all cursor-pointer ${
                  activeBpField === 'pulse'
                    ? 'border-[#0D9488] bg-[#E6F7F5] dark:bg-teal-950/50'
                    : 'border-transparent hover:bg-slate-50 dark:hover:bg-[#1A1A1D]'
                }`}
              >
                <p className="text-3xl sm:text-4xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tabular-nums leading-none">
                  {pulse || <span className="opacity-25 font-normal">72</span>}
                </p>
                <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] mt-1 block">
                  bpm
                </span>
              </button>
            </div>

            {liveFeedback ? (
              <div
                className={`px-3 py-2 rounded-xl border text-center text-xs font-bold leading-snug ${feedbackStyle}`}
              >
                <span>{liveFeedback.label}</span>
                <span className="mx-1.5 opacity-60">•</span>
                <span className="font-semibold">{liveFeedback.detail}</span>
              </div>
            ) : (
              <div className="px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-[#18181B] text-center text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA]">
                {language === 'hi'
                  ? 'सिस्टोलिक (ऊपर), डायस्टोलिक (नीचे) और वैकल्पिक पल्स दर्ज करें'
                  : 'Enter Systolic / Diastolic (optional Pulse bpm)'}
              </div>
            )}
          </div>
        )}

        {readingType === 'sugar' && (
          <div className="rounded-2xl bg-white dark:bg-[#121214] border border-slate-200/80 dark:border-neutral-800 p-3.5 mb-3 shadow-2xs space-y-2.5">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F2F2F7] dark:bg-[#18181B]">
              {[
                { id: 'fasting', en: 'Fasting', hi: 'खाली पेट' },
                { id: 'after_meal', en: 'After Meal', hi: 'खाने के बाद' },
                { id: 'random', en: 'Anytime', hi: 'कभी भी' },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSugarContext(c.id as SugarContext)}
                  className={`py-1.5 px-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    sugarContext === c.id
                      ? 'bg-[#0D9488] text-white shadow-xs'
                      : 'text-[#64748B] dark:text-[#A1A1AA]'
                  }`}
                >
                  {language === 'hi' ? c.hi : c.en}
                </button>
              ))}
            </div>

            <div className="text-center py-1">
              <div className="flex items-baseline justify-center gap-1.5">
                <span className="text-4xl sm:text-5xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tabular-nums">
                  {sugar || <span className="opacity-25 font-normal">110</span>}
                </span>
                <span className="text-sm font-semibold text-[#64748B] dark:text-[#A1A1AA]">mg/dL</span>
              </div>
            </div>

            {liveFeedback && (
              <div
                className={`px-3 py-2 rounded-xl border text-center text-xs font-bold leading-snug ${feedbackStyle}`}
              >
                <span>{liveFeedback.label}</span>
                <span className="mx-1.5 opacity-60">•</span>
                <span className="font-semibold">{liveFeedback.detail}</span>
              </div>
            )}
          </div>
        )}

        {readingType === 'weight' && (
          <div className="rounded-2xl bg-white dark:bg-[#121214] border border-slate-200/80 dark:border-neutral-800 p-3.5 mb-3 shadow-2xs space-y-2.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
              {language === 'hi' ? 'शरीर का वज़न (किलो)' : 'Body Weight'}
            </p>
            <div className="flex items-baseline justify-center gap-1.5">
              <span className="text-4xl sm:text-5xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tabular-nums">
                {weightKg || <span className="opacity-25 font-normal">70.0</span>}
              </span>
              <span className="text-sm font-semibold text-[#64748B] dark:text-[#A1A1AA]">kg</span>
            </div>
            {liveFeedback && (
              <div
                className={`px-3 py-2 rounded-xl border text-center text-xs font-bold leading-snug ${feedbackStyle}`}
              >
                <span>{liveFeedback.label}</span>
                <span className="mx-1.5 opacity-60">•</span>
                <span className="font-semibold">{liveFeedback.detail}</span>
              </div>
            )}
          </div>
        )}

        {readingType === 'pulse' && (
          <div className="rounded-2xl bg-white dark:bg-[#121214] border border-slate-200/80 dark:border-neutral-800 p-3.5 mb-3 shadow-2xs space-y-2.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
              {language === 'hi' ? 'आराम की धड़कन (पल्स)' : 'Resting Heart Rate'}
            </p>
            <div className="flex items-baseline justify-center gap-1.5">
              <span className="text-4xl sm:text-5xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tabular-nums">
                {pulseOnly || <span className="opacity-25 font-normal">72</span>}
              </span>
              <span className="text-sm font-semibold text-[#64748B] dark:text-[#A1A1AA]">bpm</span>
            </div>
            {liveFeedback && (
              <div
                className={`px-3 py-2 rounded-xl border text-center text-xs font-bold leading-snug ${feedbackStyle}`}
              >
                <span>{liveFeedback.label}</span>
                <span className="mx-1.5 opacity-60">•</span>
                <span className="font-semibold">{liveFeedback.detail}</span>
              </div>
            )}
          </div>
        )}

        {/* Voice Input */}
        <div className="mb-3">
          <VoiceInput onParsedResult={handleVoiceData} targetType={readingType} />
        </div>

        {/* Contextual Pro Tip & Remarks (BP & Sugar) */}
        {(readingType === 'bp' || readingType === 'sugar') && (
          <ProTipRemarksCard
            type={readingType}
            value={remark}
            onChange={setRemark}
            language={language}
            compact
          />
        )}

        {/* Date / Time Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] mb-2.5 tabular-nums">
          <div className="flex items-center gap-1.5 min-w-0">
            <Clock className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#14B8A6] shrink-0" />
            <span className="truncate font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]">
              {isCustomTime
                ? formatStoredToIST(takenAt, language)
                : formatLiveIST(liveTime, language, true)}
            </span>
            {!isCustomTime && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#DCFCE7] dark:bg-[#10B981]/20 text-[#047857] dark:text-[#6EE7B7] text-[9px] font-bold uppercase shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                <span>IST</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isCustomTime && (
              <button
                type="button"
                onClick={() => {
                  setIsCustomTime(false);
                  setShowDatePicker(false);
                  const now = new Date();
                  setLiveTime(now);
                  setTakenAt(getISTDateTimeLocal(now));
                }}
                className="text-[#FF6B2B] font-semibold hover:underline cursor-pointer"
              >
                {language === 'hi' ? 'लाइव' : 'Reset Live'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowDatePicker(!showDatePicker)}
              className="text-[#0D9488] dark:text-[#2DD4BF] font-semibold hover:underline cursor-pointer"
            >
              {showDatePicker
                ? language === 'hi'
                  ? 'छिपाएं'
                  : 'Hide time'
                : language === 'hi'
                ? 'समय बदलें'
                : 'Change time'}
            </button>
          </div>
        </div>

        {showDatePicker && (
          <div className="rounded-2xl bg-white dark:bg-[#121214] border border-slate-200/80 dark:border-neutral-800 p-3 mb-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="sheet-time-picker"
                className="text-xs font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]"
              >
                {language === 'hi' ? 'माप का सही समय (IST):' : 'Select Date & Time (IST):'}
              </label>
              <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                IST (UTC+5:30)
              </span>
            </div>
            <input
              id="sheet-time-picker"
              type="datetime-local"
              value={takenAt}
              max={getISTDateTimeLocal()}
              onChange={(e) => {
                setTakenAt(e.target.value);
                setIsCustomTime(true);
              }}
              className="w-full p-2.5 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] text-sm font-semibold tabular-nums"
            />
          </div>
        )}

        {/* ELDER-FRIENDLY NUMBER PAD */}
        <div className="grid grid-cols-3 gap-2 mb-3.5">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => handleDigit(n.toString())}
              className="numpad-btn !h-[52px] sm:!h-[58px] !text-2xl tabular-nums"
            >
              {n}
            </button>
          ))}
          {readingType === 'weight' ? (
            <button
              type="button"
              onClick={() => handleDigit('.')}
              className="numpad-btn !h-[52px] sm:!h-[58px] !text-2xl"
            >
              •
            </button>
          ) : (
            <button
              type="button"
              onClick={handleClear}
              className="numpad-btn !h-[52px] sm:!h-[58px] !text-sm font-bold text-[#EF4444]"
            >
              {language === 'hi' ? 'साफ़' : 'Clear'}
            </button>
          )}
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="numpad-btn !h-[52px] sm:!h-[58px] !text-2xl tabular-nums"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            className="numpad-btn !h-[52px] sm:!h-[58px] !text-lg font-bold text-[#0E1B2C] dark:text-[#F8FAFC]"
            aria-label="Backspace"
          >
            ⌫
          </button>
        </div>

        {/* FULL-WIDTH VIBRANT ORANGE SAVE CTA */}
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="btn-action-gradient text-base sm:text-lg"
        >
          <Check className="w-5 h-5" strokeWidth={2.75} />
          <span>
            {saving
              ? language === 'hi'
                ? 'सुरक्षित हो रहा है...'
                : 'Saving...'
              : language === 'hi'
              ? 'माप सुरक्षित करें'
              : 'Save Reading'}
          </span>
        </button>

        {/* Warning Alert Modal */}
        {warningMsg && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
            <div className="card-apple p-6 max-w-sm text-center shadow-2xl">
              <div className="w-12 h-12 rounded-2xl bg-[#FEF3C7] dark:bg-[#F59E0B]/20 text-[#F59E0B] flex items-center justify-center mx-auto mb-3">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                {language === 'hi' ? 'संख्या जांचें' : 'Check number'}
              </h4>
              <p className="text-sm font-semibold text-[#B45309] dark:text-[#FCD34D] mt-1">
                {warningMsg}
              </p>
              <div className="mt-5 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setWarningAccepted(true);
                    setWarningMsg(null);
                    setTimeout(handleSave, 50);
                  }}
                  className="w-full py-3 bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-xl font-semibold text-sm cursor-pointer shadow-xs"
                >
                  {language === 'hi' ? 'हां, यह सही है' : 'Yes, this is correct'}
                </button>
                <button
                  type="button"
                  onClick={() => setWarningMsg(null)}
                  className="w-full py-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-xs font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] cursor-pointer"
                >
                  {language === 'hi' ? 'संख्या बदलें' : 'Change number'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
