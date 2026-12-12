import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Heart,
  Scale,
  User as UserIcon,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import * as api from '../api/client';
import { BigButton } from '../components/BigButton';
import { MemberAvatar } from '../components/MemberAvatar';
import { NumberPad } from '../components/NumberPad';
import { PaywallSheet } from '../components/PaywallSheet';
import { ProTipRemarksCard } from '../components/ProTipRemarksCard';
import { TopHeader } from '../components/TopHeader';
import { VoiceInput } from '../components/VoiceInput';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { createOrder, openRazorpayCheckout, verifyPayment } from '../services/payments';
import { ReadingType, SugarContext } from '../types';
import { validateInputRange } from '../utils/healthRules';
import { ParsedSpeechData } from '../utils/speechParser';
import {
  formatLiveIST,
  formatStoredToIST,
  getISTDateTimeLocal,
  istDateTimeLocalToISO,
} from '../utils/timeUtils';

export const AddReading: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isManager, members } = useAuth();
  const { language, defaultVitalTab, confirmUnusualReadings, voiceInputEnabled } = usePreferences();

  const queryParams = new URLSearchParams(location.search);
  const initialMemberId = queryParams.get('memberId') || (isManager ? '' : user?.memberId || '');

  const [step, setStep] = useState<number>(initialMemberId ? 2 : 1);
  const [selectedMemberId, setSelectedMemberId] = useState<string>(initialMemberId);
  const [readingType, setReadingType] = useState<ReadingType>(defaultVitalTab || 'bp');

  const [activeBpField, setActiveBpField] = useState<'systolic' | 'diastolic' | 'pulse'>('systolic');
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [pulse, setPulse] = useState('');

  const [sugar, setSugar] = useState('');
  const [sugarContext, setSugarContext] = useState<SugarContext>('fasting');

  const [weightKg, setWeightKg] = useState('');
  const [remark, setRemark] = useState('');

  const [isCustomTime, setIsCustomTime] = useState(false);
  const [liveTime, setLiveTime] = useState<Date>(() => new Date());
  const [takenAt, setTakenAt] = useState<string>(() => getISTDateTimeLocal());
  const [showDatePicker, setShowDatePicker] = useState(false);

  useEffect(() => {
    if (isCustomTime) return;
    const interval = setInterval(() => {
      const now = new Date();
      setLiveTime(now);
      setTakenAt(getISTDateTimeLocal(now));
    }, 1000);
    return () => clearInterval(interval);
  }, [isCustomTime]);

  const [validationWarning, setValidationWarning] = useState<string | null>(null);
  const [warningConfirmed, setWarningConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [paywall, setPaywall] = useState<{
    isOpen: boolean;
    price: { amount: number; offer: boolean; regular: number };
    used: number;
    freeLimit: number;
  }>({ isOpen: false, price: { amount: 0, offer: false, regular: 0 }, used: 0, freeLimit: 5 });
  const [paying, setPaying] = useState(false);

  const currentMember = members.find((m) => m.id === selectedMemberId);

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
        }
      } else if (activeBpField === 'pulse') {
        if (pulse.length < 3) {
          setPulse(pulse + digit);
        }
      }
    } else if (readingType === 'sugar') {
      if (sugar.length < 3) {
        setSugar(sugar + digit);
      }
    } else if (readingType === 'weight') {
      if (digit === '.' && weightKg.includes('.')) return;
      if (weightKg.length < 5) {
        setWeightKg(weightKg + digit);
      }
    }
  };

  const handleBackspace = () => {
    if (readingType === 'bp') {
      if (activeBpField === 'systolic') {
        setSystolic(systolic.slice(0, -1));
      } else if (activeBpField === 'diastolic') {
        if (!diastolic) {
          setActiveBpField('systolic');
        } else {
          setDiastolic(diastolic.slice(0, -1));
        }
      } else if (activeBpField === 'pulse') {
        setPulse(pulse.slice(0, -1));
      }
    } else if (readingType === 'sugar') {
      setSugar(sugar.slice(0, -1));
    } else if (readingType === 'weight') {
      setWeightKg(weightKg.slice(0, -1));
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
    }
  };

  const handleVoiceResult = (data: ParsedSpeechData) => {
    if (data.type) {
      setReadingType(data.type);
    }
    if (data.systolic) setSystolic(data.systolic.toString());
    if (data.diastolic) setDiastolic(data.diastolic.toString());
    if (data.pulse) setPulse(data.pulse.toString());
    if (data.sugar) setSugar(data.sugar.toString());
    if (data.sugarContext) setSugarContext(data.sugarContext);
    if (data.weightKg) setWeightKg(data.weightKg.toString());
  };

  const handlePay = async () => {
    setPaying(true);
    try {
      const order = await createOrder();
      await openRazorpayCheckout(
        { orderId: order.orderId, amount: order.amount, currency: order.currency, keyId: order.keyId },
        { name: user?.name || '', email: user?.email || '' },
        async (resp: any) => {
          await verifyPayment({
            razorpay_order_id: resp.razorpay_order_id,
            razorpay_payment_id: resp.razorpay_payment_id,
            razorpay_signature: resp.razorpay_signature,
          });
          setPaywall((p) => ({ ...p, isOpen: false }));
          handleSave();
        }
      );
    } catch (err) {
      console.error('Payment failed', err);
    } finally {
      setPaying(false);
    }
  };

  const handleSave = async () => {
    setFormError('');

    if (readingType === 'bp') {
      const s = parseInt(systolic, 10);
      const d = parseInt(diastolic, 10);
      const p = pulse ? parseInt(pulse, 10) : undefined;
      if (!s || !d) {
        setFormError(language === 'hi' ? 'कृपया ऊपर और नीचे दोनों संख्याएं दर्ज करें' : 'Please enter both Upper and Lower numbers');
        return;
      }

      if (confirmUnusualReadings && !warningConfirmed) {
        const rangeCheck = validateInputRange('bp', { systolic: s, diastolic: d, pulse: p });
        if (rangeCheck.isUnusual) {
          setValidationWarning(language === 'hi' ? rangeCheck.warningMsgHi || '' : rangeCheck.warningMsg || '');
          return;
        }
      }

      setSaving(true);
      try {
        const created = await api.addReading({
          memberId: selectedMemberId,
          familyId: user?.familyId || 'f1',
          type: 'bp',
          systolic: s,
          diastolic: d,
          pulse: p,
          note: remark.trim(),
          takenAt: isCustomTime ? istDateTimeLocalToISO(takenAt) : new Date().toISOString(),
          addedBy: user?.id,
        });
        navigate('/result', { state: { reading: created, memberName: currentMember?.name } });
      } catch (err: any) {
        if (err.message === 'PAYWALL' || err.message?.includes('Free readings finished')) {
          setPaywall({ isOpen: true, price: err.price || { amount: 11100, offer: true, regular: 59900 }, used: err.used || 5, freeLimit: 5 });
        } else {
          setFormError(err.message || 'Failed to save reading');
        }
      } finally {
        setSaving(false);
      }
    } else if (readingType === 'sugar') {
      const s = parseInt(sugar, 10);
      if (!s) {
        setFormError(language === 'hi' ? 'कृपया शुगर की संख्या दर्ज करें' : 'Please enter the sugar value');
        return;
      }

      if (confirmUnusualReadings && !warningConfirmed) {
        const rangeCheck = validateInputRange('sugar', { sugar: s });
        if (rangeCheck.isUnusual) {
          setValidationWarning(language === 'hi' ? rangeCheck.warningMsgHi || '' : rangeCheck.warningMsg || '');
          return;
        }
      }

      setSaving(true);
      try {
        const created = await api.addReading({
          memberId: selectedMemberId,
          familyId: user?.familyId || 'f1',
          type: 'sugar',
          sugar: s,
          sugarContext,
          note: remark.trim(),
          takenAt: isCustomTime ? istDateTimeLocalToISO(takenAt) : new Date().toISOString(),
          addedBy: user?.id,
        });
        navigate('/result', { state: { reading: created, memberName: currentMember?.name } });
      } catch (err: any) {
        if (err.message === 'PAYWALL' || err.message?.includes('Free readings finished')) {
          setPaywall({ isOpen: true, price: err.price || { amount: 11100, offer: true, regular: 59900 }, used: err.used || 5, freeLimit: 5 });
        } else {
          setFormError(err.message || 'Failed to save reading');
        }
      } finally {
        setSaving(false);
      }
    } else if (readingType === 'weight') {
      const w = parseFloat(weightKg);
      if (!w) {
        setFormError(language === 'hi' ? 'कृपया वज़न दर्ज करें' : 'Please enter weight');
        return;
      }

      if (confirmUnusualReadings && !warningConfirmed) {
        const rangeCheck = validateInputRange('weight', { weightKg: w });
        if (rangeCheck.isUnusual) {
          setValidationWarning(language === 'hi' ? rangeCheck.warningMsgHi || '' : rangeCheck.warningMsg || '');
          return;
        }
      }

      setSaving(true);
      try {
        const created = await api.addReading({
          memberId: selectedMemberId,
          familyId: user?.familyId || 'f1',
          type: 'weight',
          weightKg: w,
          takenAt: isCustomTime ? istDateTimeLocalToISO(takenAt) : new Date().toISOString(),
          addedBy: user?.id,
        });
        navigate('/result', { state: { reading: created, memberName: currentMember?.name } });
      } catch (err: any) {
        if (err.message === 'PAYWALL' || err.message?.includes('Free readings finished')) {
          setPaywall({ isOpen: true, price: err.price || { amount: 11100, offer: true, regular: 59900 }, used: err.used || 5, freeLimit: 5 });
        } else {
          setFormError(err.message || 'Failed to save reading');
        }
      } finally {
        setSaving(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black pb-28 pb-safe transition-colors">
      <TopHeader />

      <main className="max-w-md md:max-w-lg mx-auto px-4 py-5 md:py-7">
        {/* Top Back / Step Tracker */}
        <div className="flex items-center justify-between gap-2 mb-5">
          <button
            type="button"
            onClick={() => {
              if (step === 3) setStep(2);
              else if (step === 2 && isManager) setStep(1);
              else navigate('/');
            }}
            className="inline-flex items-center gap-1.5 text-base font-semibold text-[#0D9488] dark:text-[#2DD4BF] py-2 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>{language === 'hi' ? 'पीछे' : 'Back'}</span>
          </button>

          <span className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF] bg-[#E6F7F5] dark:bg-[#0D9488]/20 px-3.5 py-1.5 rounded-full tabular-nums">
            {language === 'hi' ? `चरण ${step} / 3` : `Step ${step} of 3`}
          </span>
        </div>

        {/* STEP 1: PICK WHO */}
        {step === 1 && isManager && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="text-center">
              <h2 className="text-[28px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight">
                {language === 'hi' ? 'किसके लिए माप दर्ज कर रहे हैं?' : 'Whose reading is this?'}
              </h2>
              <p className="text-sm text-[#64748B] dark:text-[#A1A1AA] font-medium mt-1">
                {language === 'hi' ? 'सदस्य का नाम चुनें' : 'Tap a family member to continue'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              {members.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => {
                    setSelectedMemberId(member.id);
                    setStep(2);
                  }}
                  className={`card-apple p-5 text-center transition-all cursor-pointer active:scale-[0.98] ${
                    selectedMemberId === member.id
                      ? 'ring-2 ring-[#0D9488] border-[#0D9488]'
                      : 'hover:border-[#0D9488]/50'
                  }`}
                >
                  <div className="flex justify-center mb-2.5">
                    <MemberAvatar member={member} size="lg" isSelected={selectedMemberId === member.id} />
                  </div>
                  <h3 className="text-lg font-bold text-[#0E1B2C] dark:text-[#F8FAFC] truncate">
                    {member.name}
                  </h3>
                  <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] truncate mt-0.5">
                    {member.relation}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* STEP 2: THREE GIANT TILES */}
        {step === 2 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="text-center">
              <span className="inline-flex px-3 py-1 rounded-full text-xs font-semibold bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF]">
                {currentMember?.name}
              </span>
              <h2 className="text-[28px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight mt-2">
                {language === 'hi' ? 'क्या नापा है?' : 'What did you check?'}
              </h2>
              <p className="text-sm text-[#64748B] dark:text-[#A1A1AA] font-medium mt-1">
                {language === 'hi' ? 'नीचे से एक विकल्प चुनें' : 'Choose one of the 3 tests below'}
              </p>
            </div>

            <div className="space-y-3.5">
              <button
                type="button"
                onClick={() => {
                  if (readingType !== 'bp') setRemark('');
                  setReadingType('bp');
                  setStep(3);
                }}
                className="card-apple w-full min-h-[92px] p-5 hover:border-[#0D9488] flex items-center gap-4 text-left active:scale-[0.98] transition-all cursor-pointer"
              >
                <div className="w-14 h-14 rounded-2xl bg-[#FEE2E2] dark:bg-[#EF4444]/15 text-[#EF4444] flex items-center justify-center shrink-0">
                  <Heart className="w-7 h-7 fill-current" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                    {language === 'hi' ? 'रक्तचाप (Blood Pressure)' : 'Blood Pressure (BP)'}
                  </h3>
                  <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA]">
                    {language === 'hi' ? 'ऊपर और नीचे की संख्या (उदा. 120/80)' : 'Upper and Lower numbers (e.g. 120 / 80)'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (readingType !== 'sugar') setRemark('');
                  setReadingType('sugar');
                  setStep(3);
                }}
                className="card-apple w-full min-h-[92px] p-5 hover:border-[#0D9488] flex items-center gap-4 text-left active:scale-[0.98] transition-all cursor-pointer"
              >
                <div className="w-14 h-14 rounded-2xl bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
                  <Activity className="w-7 h-7" strokeWidth={2.2} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                    {language === 'hi' ? 'ब्लड शुगर (Blood Sugar)' : 'Blood Sugar'}
                  </h3>
                  <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA]">
                    {language === 'hi' ? 'खाली पेट या खाने के बाद (उदा. 110)' : 'Fasting or After food (e.g. 110 mg/dL)'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (readingType !== 'weight') setRemark('');
                  setReadingType('weight');
                  setStep(3);
                }}
                className="card-apple w-full min-h-[92px] p-5 hover:border-[#0D9488] flex items-center gap-4 text-left active:scale-[0.98] transition-all cursor-pointer"
              >
                <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center shrink-0">
                  <Scale className="w-7 h-7" strokeWidth={2.2} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                    {language === 'hi' ? 'शरीर का वज़न (Weight)' : 'Body Weight'}
                  </h3>
                  <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA]">
                    {language === 'hi' ? 'किलोग्राम में (उदा. 68.5 kg)' : 'In Kilograms (e.g. 68.5 kg)'}
                  </p>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: NUMBER PAD & ENTRY */}
        {step === 3 && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div className="card-apple flex items-center justify-between px-4 py-3">
              <span className="font-bold text-[#0E1B2C] dark:text-[#F8FAFC] text-sm flex items-center gap-2">
                <UserIcon className="w-4 h-4 text-[#0D9488] dark:text-[#14B8A6]" />
                <span>{currentMember?.name}</span>
              </span>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="text-xs font-semibold text-[#FF6B2B] hover:underline cursor-pointer"
              >
                {language === 'hi' ? 'जांच बदलें' : 'Change test'}
              </button>
            </div>

            {formError && (
              <div className="p-3.5 rounded-2xl bg-[#FEE2E2] dark:bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#B91C1C] dark:text-[#FCA5A5] font-semibold text-sm text-center">
                {formError}
              </div>
            )}

            {voiceInputEnabled && (
              <VoiceInput onParsedResult={handleVoiceResult} targetType={readingType} />
            )}

            {/* BP ENTRY */}
            {readingType === 'bp' && (
              <div className="card-apple p-4 sm:p-5 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div
                    onClick={() => setActiveBpField('systolic')}
                    className={`p-3.5 rounded-2xl border-2 text-center cursor-pointer transition-all ${
                      activeBpField === 'systolic'
                        ? 'border-[#0D9488] bg-[#E6F7F5] dark:bg-[#0D9488]/20 ring-4 ring-[#0D9488]/15'
                        : 'border-slate-900/[0.08] dark:border-[#222224] bg-[#F8FAFC] dark:bg-[#141414]'
                    }`}
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
                      {language === 'hi' ? 'ऊपर (Upper)' : 'Upper (Systolic)'}
                    </p>
                    <p className="text-4xl md:text-5xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] h-12 flex items-center justify-center tabular-nums mt-1">
                      {systolic || <span className="opacity-25 font-normal">120</span>}
                    </p>
                    <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">mmHg</span>
                  </div>

                  <div
                    onClick={() => setActiveBpField('diastolic')}
                    className={`p-3.5 rounded-2xl border-2 text-center cursor-pointer transition-all ${
                      activeBpField === 'diastolic'
                        ? 'border-[#FF6B2B] bg-[#FFF3ED] dark:bg-[#FF6B2B]/15 ring-4 ring-[#FF6B2B]/15'
                        : 'border-slate-900/[0.08] dark:border-[#222224] bg-[#F8FAFC] dark:bg-[#141414]'
                    }`}
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
                      {language === 'hi' ? 'नीचे (Lower)' : 'Lower (Diastolic)'}
                    </p>
                    <p className="text-4xl md:text-5xl font-extrabold text-[#FF6B2B] h-12 flex items-center justify-center tabular-nums mt-1">
                      {diastolic || <span className="opacity-25 font-normal">80</span>}
                    </p>
                    <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">mmHg</span>
                  </div>
                </div>

                <div
                  onClick={() => setActiveBpField('pulse')}
                  className={`p-3.5 rounded-2xl border cursor-pointer flex items-center justify-between transition-all ${
                    activeBpField === 'pulse'
                      ? 'border-[#0D9488] bg-[#E6F7F5] dark:bg-[#0D9488]/20 ring-2 ring-[#0D9488]/15'
                      : 'border-slate-900/[0.08] dark:border-[#222224] bg-[#F8FAFC] dark:bg-[#141414]'
                  }`}
                >
                  <span className="text-sm font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                    {language === 'hi' ? 'नाड़ी की गति (Pulse / धड़कन)' : 'Pulse (Heart rate) - Optional'}
                  </span>
                  <span className="text-xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums">
                    {pulse ? `${pulse} bpm` : '---'}
                  </span>
                </div>
              </div>
            )}

            {/* SUGAR ENTRY */}
            {readingType === 'sugar' && (
              <div className="card-apple p-4 sm:p-5 space-y-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2 text-center">
                    {language === 'hi' ? 'कब नापा गया था?' : 'When was this taken?'}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#F2F2F7] dark:bg-[#141414]">
                    {(
                      [
                        { id: 'fasting', en: 'Before food', hi: 'खाली पेट' },
                        { id: 'after_meal', en: 'After food', hi: 'खाने के बाद' },
                        { id: 'random', en: 'Anytime', hi: 'दिन में कभी भी' },
                      ] as const
                    ).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSugarContext(c.id)}
                        className={`min-h-[48px] px-2 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-center transition-all cursor-pointer ${
                          sugarContext === c.id
                            ? 'bg-[#0D9488] text-white shadow-xs'
                            : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                        }`}
                      >
                        {language === 'hi' ? c.hi : c.en}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[#E6F7F5] dark:bg-[#0D9488]/15 border border-[#0D9488]/30 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0D9488] dark:text-[#2DD4BF]">
                    {language === 'hi' ? 'शुगर का स्तर' : 'Blood Sugar Value'}
                  </p>
                  <div className="flex items-baseline justify-center gap-2 my-1">
                    <span className="text-5xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums">
                      {sugar || <span className="opacity-25 font-normal">120</span>}
                    </span>
                    <span className="text-lg font-semibold text-[#0D9488] dark:text-[#2DD4BF]">mg/dL</span>
                  </div>
                </div>
              </div>
            )}

            {/* WEIGHT ENTRY */}
            {readingType === 'weight' && (
              <div className="card-apple p-4 sm:p-5">
                <div className="p-5 rounded-2xl bg-[#E6F7F5] dark:bg-[#0D9488]/15 border border-[#0D9488]/30 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0D9488] dark:text-[#2DD4BF]">
                    {language === 'hi' ? 'वज़न (Weight in kg)' : 'Weight in Kilograms'}
                  </p>
                  <div className="flex items-baseline justify-center gap-2 my-1">
                    <span className="text-5xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums">
                      {weightKg || <span className="opacity-25 font-normal">70.0</span>}
                    </span>
                    <span className="text-lg font-semibold text-[#0D9488] dark:text-[#2DD4BF]">kg</span>
                  </div>
                </div>
              </div>
            )}

            {/* CONTEXTUAL PRO TIP & REMARKS (BP & SUGAR) */}
            {(readingType === 'bp' || readingType === 'sugar') && (
              <ProTipRemarksCard
                type={readingType}
                value={remark}
                onChange={setRemark}
                language={language}
              />
            )}

            {/* DATE & TIME */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">
              <div className="flex items-center gap-1.5 min-w-0 tabular-nums">
                <Clock className="w-4 h-4 text-[#0D9488] dark:text-[#14B8A6] shrink-0" />
                <span className="truncate font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]">
                  {isCustomTime
                    ? formatStoredToIST(takenAt, language)
                    : formatLiveIST(liveTime, language, true)}
                </span>
                {!isCustomTime && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] dark:bg-[#10B981]/20 text-[#047857] dark:text-[#6EE7B7] text-[10px] font-semibold uppercase tracking-wide shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                    <span>LIVE IST</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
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
                    className="text-xs font-semibold text-[#FF6B2B] hover:underline cursor-pointer"
                  >
                    {language === 'hi' ? 'लाइव समय रीसेट करें' : 'Reset to Live'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowDatePicker(!showDatePicker)}
                  className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF] hover:underline cursor-pointer"
                >
                  {showDatePicker
                    ? language === 'hi'
                      ? 'छुपाएं'
                      : 'Hide'
                    : language === 'hi'
                    ? 'तारीख/समय बदलें'
                    : 'Change date/time'}
                </button>
              </div>
            </div>

            {showDatePicker && (
              <div className="card-apple p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="time-picker" className="block text-xs font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]">
                    {language === 'hi' ? 'माप का सही समय चुनें (IST):' : 'Select measurement date & time (IST):'}
                  </label>
                  <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                    IST (UTC+5:30)
                  </span>
                </div>
                <input
                  id="time-picker"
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

            <NumberPad
              onDigit={handleDigit}
              onBackspace={handleBackspace}
              onClear={handleClear}
              allowDecimal={readingType === 'weight'}
            />

            <div className="pt-2">
              <BigButton
                variant="coral"
                loading={saving}
                onClick={handleSave}
                icon={<Check className="w-7 h-7" strokeWidth={2.75} />}
              >
                {language === 'hi' ? 'माप सुरक्षित करें (Save)' : 'Save Reading'}
              </BigButton>
            </div>
          </div>
        )}

        {/* VALIDATION WARNING DIALOG */}
        {validationWarning && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
            <div className="card-apple w-full max-w-sm p-6 shadow-2xl text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#FEF3C7] dark:bg-[#F59E0B]/20 text-[#B45309] dark:text-[#FCD34D] flex items-center justify-center mx-auto mb-3">
                <AlertTriangle className="w-8 h-8" strokeWidth={2.2} />
              </div>
              <h3 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                {language === 'hi' ? 'एक बार जांच लें' : 'Please check the number'}
              </h3>
              <p className="text-base font-semibold text-[#B45309] dark:text-[#FCD34D] mt-2">
                {validationWarning}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-2 font-medium">
                {language === 'hi'
                  ? 'यदि मशीन में यही संख्या दिख रही है, तो आप पुष्टि करके आगे बढ़ सकते हैं।'
                  : 'If this matches your monitor screen exactly, tap confirm to save.'}
              </p>

              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setWarningConfirmed(true);
                    setValidationWarning(null);
                    setTimeout(handleSave, 50);
                  }}
                  className="w-full min-h-[52px] rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-base font-semibold cursor-pointer active:scale-[0.98]"
                >
                  {language === 'hi' ? 'हाँ, यह संख्या सही है' : 'Yes, this number is correct'}
                </button>
                <button
                  type="button"
                  onClick={() => setValidationWarning(null)}
                  className="w-full min-h-[48px] rounded-2xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC] text-sm font-semibold cursor-pointer active:scale-[0.98]"
                >
                  {language === 'hi' ? 'संख्या बदलें' : 'Let me re-enter'}
                </button>
              </div>
            </div>
          </div>
        )}

        <PaywallSheet
          isOpen={paywall.isOpen}
          onClose={() => setPaywall((p) => ({ ...p, isOpen: false }))}
          price={paywall.price}
          used={paywall.used}
          freeLimit={paywall.freeLimit}
          isManager={isManager}
          onPay={handlePay}
          paying={paying}
        />
      </main>
    </div>
  );
};
