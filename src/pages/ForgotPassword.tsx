import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
  Users,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { usePreferences } from '../context/PreferencesContext';
import {
  requestPasswordReset,
  resetPasswordWithOtp,
  verifyResetOtp,
} from '../services/apiClient';

type Step = 1 | 2 | 3;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_COOLDOWN_SECONDS = 45;

function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0) return trimmed;
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  if (local.length === 1) return `${local}***@${domain}`;
  if (local.length === 2) return `${local[0]}***@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export const ForgotPassword: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { language } = usePreferences();

  const initialEmail = ((location.state as { email?: string } | null)?.email || '').trim();

  const [step, setStep] = useState<Step>(1);
  const [email, setEmail] = useState(initialEmail);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [demoOtpHint, setDemoOtpHint] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (step === 2) {
      window.setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 60);
    }
  }, [step]);

  const normalizedEmail = email.trim().toLowerCase();
  const otpCode = otpDigits.join('');
  const hasMinLength = newPassword.length >= 8;
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      setError(
        language === 'hi'
          ? 'कृपया एक मान्य ईमेल पता दर्ज करें।'
          : 'Please enter a valid email address.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await requestPasswordReset(normalizedEmail);
      setInfoMessage(res.message || 'Verification code sent.');
      setDemoOtpHint(res.demoOtp || null);
      setOtpDigits(['', '', '', '', '', '']);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStep(2);
    } catch (err: any) {
      setError(err.message || 'Could not send verification code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (cooldown > 0 || resending) return;
    setError('');
    setInfoMessage('');
    setResending(true);
    try {
      const res = await requestPasswordReset(normalizedEmail);
      setInfoMessage(
        language === 'hi'
          ? 'नया 6-अंकीय कोड भेजा गया है।'
          : 'A fresh 6-digit verification code has been sent.'
      );
      setDemoOtpHint(res.demoOtp || null);
      setOtpDigits(['', '', '', '', '', '']);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      otpInputRefs.current[0]?.focus();
    } catch (err: any) {
      setError(err.message || 'Could not resend code. Please wait a moment and try again.');
    } finally {
      setResending(false);
    }
  };

  const handleOtpChange = (index: number, rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, '');
    setError('');

    if (!digitsOnly) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    if (digitsOnly.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < digitsOnly.length && index + i < 6; i += 1) {
        next[index + i] = digitsOnly[i];
      }
      setOtpDigits(next);
      const focusIdx = Math.min(index + digitsOnly.length, 5);
      otpInputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = digitsOnly;
    setOtpDigits(next);

    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (otpDigits[index]) {
        const next = [...otpDigits];
        next[index] = '';
        setOtpDigits(next);
      } else if (index > 0) {
        const next = [...otpDigits];
        next[index - 1] = '';
        setOtpDigits(next);
        otpInputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    setError('');
    const focusIdx = Math.min(pasted.length, 5);
    otpInputRefs.current[focusIdx]?.focus();
  };

  const handleFillDemoOtp = () => {
    if (!demoOtpHint) return;
    const digits = demoOtpHint.replace(/\D/g, '').slice(0, 6).split('');
    if (digits.length === 6) {
      setOtpDigits(digits);
      setError('');
      otpInputRefs.current[5]?.focus();
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (otpCode.length !== 6) {
      setError(
        language === 'hi'
          ? 'कृपया पूरा 6-अंकीय कोड दर्ज करें।'
          : 'Please enter all 6 digits of your verification code.'
      );
      return;
    }

    setLoading(true);
    try {
      await verifyResetOtp(normalizedEmail, otpCode);
      setInfoMessage('');
      setStep(3);
    } catch (err: any) {
      setError(err.message || 'Invalid or expired verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!hasMinLength) {
      setError(
        language === 'hi'
          ? 'पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।'
          : 'Password must be at least 8 characters long.'
      );
      return;
    }

    if (!passwordsMatch) {
      setError(
        language === 'hi'
          ? 'दोनों पासवर्ड एक जैसे होने चाहिए।'
          : 'Passwords do not match. Please check and try again.'
      );
      return;
    }

    setLoading(true);
    try {
      await resetPasswordWithOtp(normalizedEmail, otpCode, newPassword);
      navigate('/login', {
        replace: true,
        state: { email: normalizedEmail, resetSuccess: true },
      });
    } catch (err: any) {
      setError(err.message || 'Could not update password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    { num: 1 as Step, label: language === 'hi' ? 'ईमेल' : 'Email' },
    { num: 2 as Step, label: language === 'hi' ? 'कोड सत्यापन' : 'Verify Code' },
    { num: 3 as Step, label: language === 'hi' ? 'नया पासवर्ड' : 'New Password' },
  ];

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black p-4 sm:p-6 flex flex-col justify-center items-center transition-colors">
      <div className="w-full max-w-md card-apple p-6 sm:p-8">
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white py-1 cursor-pointer mb-5 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{language === 'hi' ? 'साइन इन पर वापस जाएं' : 'Back to Sign In'}</span>
        </button>

        <div className="flex justify-center mb-5">
          <BrandLogo variant="stacked" size="md" />
        </div>

        {/* 3-Step Progress Indicator */}
        <div
          aria-label="Password reset progress"
          className="flex items-center justify-between gap-2 mb-6 px-1"
        >
          {steps.map((s, idx) => {
            const isCompleted = step > s.num;
            const isActive = step === s.num;
            return (
              <React.Fragment key={s.num}>
                <div className="flex flex-col items-center gap-1.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold transition-colors ${
                      isCompleted
                        ? 'bg-[#0D9488] text-white'
                        : isActive
                          ? 'bg-[#0D9488] text-white ring-4 ring-[#0D9488]/20 dark:ring-[#14B8A6]/25'
                          : 'bg-[#E5E5EA] dark:bg-[#1A1A1C] text-[#64748B] dark:text-[#71717A]'
                    }`}
                  >
                    {isCompleted ? <Check className="w-4 h-4 stroke-[2.75]" /> : s.num}
                  </div>
                  <span
                    className={`text-[11px] font-bold tracking-[-0.01em] text-center leading-tight ${
                      isActive || isCompleted
                        ? 'text-[#0E1B2C] dark:text-[#F8FAFC]'
                        : 'text-[#94A3B8] dark:text-[#71717A]'
                    }`}
                  >
                    {s.num}. {s.label}
                  </span>
                </div>
                {idx < steps.length - 1 && (
                  <div
                    className={`h-[2px] flex-1 rounded-full -mt-5 transition-colors ${
                      step > s.num
                        ? 'bg-[#0D9488] dark:bg-[#14B8A6]'
                        : 'bg-slate-900/[0.08] dark:bg-[#222224]'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="p-3.5 mb-4 rounded-xl bg-[#FEE2E2] dark:bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#B91C1C] dark:text-[#F87171] font-semibold text-xs leading-relaxed"
          >
            {error}
          </div>
        )}

        {/* STEP 1: ENTER EMAIL */}
        {step === 1 && (
          <div>
            <h2 className="text-2xl sm:text-[26px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-[-0.025em]">
              {language === 'hi' ? 'पासवर्ड रीसेट करें' : 'Reset your password'}
            </h2>
            <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1 mb-6 leading-relaxed">
              {language === 'hi'
                ? 'अपना पंजीकृत ईमेल दर्ज करें और हम आपको 6-अंकीय सत्यापन कोड भेजेंगे।'
                : "Enter your account email and we'll send a 6-digit verification code."}
            </p>

            <form onSubmit={handleSendCode} className="space-y-4">
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5"
                >
                  {language === 'hi' ? 'ईमेल पता' : 'Email Address'}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reset-email"
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="e.g. rakesh@sharma.in"
                    className="w-full min-h-[48px] rounded-xl bg-[#F2F2F7] dark:bg-[#141414] text-[#0E1B2C] dark:text-white border border-slate-900/[0.08] dark:border-[#222224] pl-10 pr-4 font-semibold text-sm focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 outline-none transition-all placeholder-[#94A3B8]"
                  />
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-action-gradient text-base disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>{language === 'hi' ? 'कोड भेजा जा रहा है...' : 'Sending Code...'}</span>
                    </>
                  ) : (
                    <>
                      <Mail className="w-5 h-5" />
                      <span>{language === 'hi' ? '6-अंकीय कोड भेजें' : 'Send 6-Digit Code'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Elder-Friendly Callout */}
            <div className="mt-6 p-4 rounded-2xl bg-[#F2F2F7] dark:bg-[#141414] border border-slate-900/[0.07] dark:border-[#222224] flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#E6F7F5] dark:bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center shrink-0 mt-0.5">
                <Users className="w-4 h-4" />
              </div>
              <p className="text-xs font-medium text-[#475569] dark:text-[#A1A1AA] leading-relaxed">
                {language === 'hi'
                  ? 'वरिष्ठ सदस्य हैं या ईमेल एक्सेस नहीं है? अपने फैमिली मैनेजर से Family Hub से पासवर्ड रीसेट करने के लिए कहें।'
                  : "Elder or don't have email access? Ask your Family Manager to reset your password from Family Hub."}
              </p>
            </div>
          </div>
        )}

        {/* STEP 2: VERIFY 6-DIGIT OTP */}
        {step === 2 && (
          <div>
            <h2 className="text-2xl sm:text-[26px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-[-0.025em]">
              {language === 'hi' ? 'सत्यापन कोड दर्ज करें' : 'Enter verification code'}
            </h2>
            <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1 mb-2 leading-relaxed">
              {language === 'hi' ? '6-अंकीय कोड भेजा गया:' : 'We sent a 6-digit code to'}{' '}
              <span className="font-bold text-[#0E1B2C] dark:text-white">
                {maskEmail(normalizedEmail)}
              </span>
            </p>
            <button
              type="button"
              onClick={() => {
                setError('');
                setInfoMessage('');
                setStep(1);
              }}
              className="text-xs font-bold text-[#0D9488] dark:text-[#14B8A6] hover:underline cursor-pointer mb-5 inline-block"
            >
              {language === 'hi' ? 'ईमेल बदलें' : 'Change email'}
            </button>

            {infoMessage && !error && (
              <div className="p-3 mb-4 rounded-xl bg-[#E6F7F5] dark:bg-[#14B8A6]/15 border border-[#0D9488]/25 text-[#0F766E] dark:text-[#14B8A6] font-semibold text-xs leading-relaxed">
                {infoMessage}
              </div>
            )}

            {demoOtpHint && (
              <div className="p-3.5 mb-4 rounded-xl bg-[#FFF7ED] dark:bg-[#FF6B2B]/15 border border-[#FF6B2B]/30 flex items-center justify-between gap-3">
                <div className="text-xs font-semibold text-[#9A3412] dark:text-[#FDBA74]">
                  Preview Demo OTP:{' '}
                  <span className="font-mono font-extrabold tracking-widest text-sm text-[#0E1B2C] dark:text-white ml-1">
                    {demoOtpHint}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleFillDemoOtp}
                  className="px-2.5 py-1.5 rounded-lg bg-[#FF6B2B] text-white text-xs font-bold cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all shrink-0"
                >
                  Auto-fill
                </button>
              </div>
            )}

            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2.5">
                  {language === 'hi' ? '6-अंकीय कोड' : '6-Digit Verification Code'}
                </label>
                <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                  {otpDigits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        otpInputRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      autoComplete={index === 0 ? 'one-time-code' : 'off'}
                      aria-label={`Digit ${index + 1} of 6`}
                      value={digit}
                      onChange={(e) => handleOtpChange(index, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(index, e)}
                      onPaste={handleOtpPaste}
                      className="w-full min-w-[44px] sm:min-w-[48px] min-h-[56px] text-center text-xl sm:text-2xl font-extrabold font-mono rounded-xl bg-[#F2F2F7] dark:bg-[#141414] text-[#0E1B2C] dark:text-white border border-slate-900/[0.1] dark:border-[#222224] focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/25 outline-none transition-all"
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-semibold pt-0.5">
                <span className="text-[#64748B] dark:text-[#A1A1AA]">
                  {language === 'hi' ? 'कोड नहीं मिला?' : "Didn't receive the code?"}
                </span>
                {cooldown > 0 ? (
                  <span className="text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
                    {language === 'hi'
                      ? `${cooldown} सेकंड में फिर भेजें`
                      : `Resend code in ${cooldown}s`}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={resending}
                    onClick={handleResendCode}
                    className="font-bold text-[#0D9488] dark:text-[#14B8A6] hover:underline cursor-pointer disabled:opacity-50"
                  >
                    {resending
                      ? language === 'hi'
                        ? 'भेज रहे हैं...'
                        : 'Sending...'
                      : language === 'hi'
                        ? 'कोड फिर भेजें'
                        : 'Resend Code'}
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || otpCode.length !== 6}
                className="btn-action-gradient text-base disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>{language === 'hi' ? 'सत्यापन हो रहा है...' : 'Verifying...'}</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-5 h-5" />
                    <span>{language === 'hi' ? 'कोड सत्यापित करें' : 'Verify Code'}</span>
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* STEP 3: SET NEW PASSWORD */}
        {step === 3 && (
          <div>
            <h2 className="text-2xl sm:text-[26px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-[-0.025em]">
              {language === 'hi' ? 'नया पासवर्ड बनाएं' : 'Create new password'}
            </h2>
            <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1 mb-6 leading-relaxed">
              {language === 'hi'
                ? 'अपने pehleCURE खाते के लिए एक मजबूत नया पासवर्ड चुनें।'
                : 'Choose a secure password you can easily remember for your pehleCURE account.'}
            </p>

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div>
                <label
                  htmlFor="new-password"
                  className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5"
                >
                  {language === 'hi' ? 'नया पासवर्ड' : 'New Password'}
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    autoFocus
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Minimum 8 characters"
                    className="w-full min-h-[48px] rounded-xl bg-[#F2F2F7] dark:bg-[#141414] text-[#0E1B2C] dark:text-white border border-slate-900/[0.08] dark:border-[#222224] px-4 pr-12 font-semibold text-sm focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 outline-none transition-all placeholder-[#94A3B8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0E1B2C] dark:hover:text-white cursor-pointer p-1"
                  >
                    {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5"
                >
                  {language === 'hi' ? 'पासवर्ड की पुष्टि करें' : 'Confirm Password'}
                </label>
                <div className="relative">
                  <input
                    id="confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Re-enter new password"
                    className="w-full min-h-[48px] rounded-xl bg-[#F2F2F7] dark:bg-[#141414] text-[#0E1B2C] dark:text-white border border-slate-900/[0.08] dark:border-[#222224] px-4 pr-12 font-semibold text-sm focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 outline-none transition-all placeholder-[#94A3B8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0E1B2C] dark:hover:text-white cursor-pointer p-1"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Live Readable Requirements */}
              <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#141414] border border-slate-900/[0.06] dark:border-[#222224] space-y-2">
                <div
                  className={`flex items-center gap-2 text-xs font-bold transition-colors ${
                    hasMinLength
                      ? 'text-[#059669] dark:text-[#34D399]'
                      : 'text-[#64748B] dark:text-[#A1A1AA]'
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      hasMinLength
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : 'text-[#94A3B8] dark:text-[#52525B]'
                    }`}
                  />
                  <span>
                    {language === 'hi' ? 'कम से कम 8 अक्षर' : 'At least 8 characters'}
                  </span>
                </div>
                <div
                  className={`flex items-center gap-2 text-xs font-bold transition-colors ${
                    passwordsMatch
                      ? 'text-[#059669] dark:text-[#34D399]'
                      : 'text-[#64748B] dark:text-[#A1A1AA]'
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      passwordsMatch
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : 'text-[#94A3B8] dark:text-[#52525B]'
                    }`}
                  />
                  <span>
                    {language === 'hi' ? 'दोनों पासवर्ड मेल खाते हैं' : 'Passwords match'}
                  </span>
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={loading || !hasMinLength || !passwordsMatch}
                  className="btn-action-gradient text-base disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>{language === 'hi' ? 'अपडेट हो रहा है...' : 'Updating Password...'}</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-5 h-5" />
                      <span>{language === 'hi' ? 'पासवर्ड अपडेट करें' : 'Update Password'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
