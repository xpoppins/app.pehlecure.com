import { AudioLines, Bell, Check, Clock, Pill, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { TopHeader } from '../components/TopHeader';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import { FamilyAlert } from '../types';

export const PehleAI: React.FC = () => {
  const { user, isManager } = useAuth();
  const { language } = usePreferences();

  const storageKey = `pehlecure_ai_waitlist_${user?.id || 'guest'}`;

  const [isWaitlisted, setIsWaitlisted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(storageKey) === 'true';
    } catch {
      return false;
    }
  });
  const [alerts, setAlerts] = useState<FamilyAlert[]>([]);
  const [showAlertsModal, setShowAlertsModal] = useState(false);

  useEffect(() => {
    try {
      setIsWaitlisted(localStorage.getItem(storageKey) === 'true');
    } catch {
      setIsWaitlisted(false);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!isManager) {
      setAlerts([]);
      return;
    }
    api
      .getAlerts()
      .then((list) => setAlerts(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, [isManager]);

  const handleToggleWaitlist = () => {
    const nextState = !isWaitlisted;
    setIsWaitlisted(nextState);
    try {
      if (nextState) {
        localStorage.setItem(storageKey, 'true');
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // Ignore storage write errors in restricted browsing modes
    }
  };

  const userInitials = (user?.name || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const capabilities = [
    {
      id: 'vitals-qa',
      icon: Clock,
      delayClass: '[animation-delay:0ms]',
      labelEn: '24/7 Vitals Q&A',
      labelHi: '24/7 वाइटल्स प्रश्नोत्तर',
    },
    {
      id: 'voice',
      icon: AudioLines,
      delayClass: '[animation-delay:80ms]',
      labelEn: 'Hindi & English Voice',
      labelHi: 'हिंदी और अंग्रेज़ी वॉइस',
    },
    {
      id: 'rx-insights',
      icon: Pill,
      delayClass: '[animation-delay:160ms]',
      labelEn: 'Smart Prescription Insights',
      labelHi: 'स्मार्ट प्रिस्क्रिप्शन जानकारी',
    },
  ];

  return (
    <div className="min-h-screen w-full bg-[#F5F7FA] dark:bg-black flex flex-col">
      {/* Mobile / PWA Sticky Header (shows ← More back button on < 1024px) */}
      <TopHeader />

      {/* Desktop Top Bar — Strictly Inside Main Right-Hand Column (Never fixed/clipped behind sidebar) */}
      <header className="hidden lg:flex sticky top-0 z-20 w-full h-16 px-8 items-center justify-between bg-white/90 dark:bg-[#0A0A0A]/90 backdrop-blur-md border-b border-slate-200/70 dark:border-[#1F1F1F]">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/images/pehleai-icon.png"
            alt="pehleAI"
            width={20}
            height={20}
            className="w-5 h-5 shrink-0 object-contain select-none dark:brightness-125"
          />
          <div className="flex items-center gap-2 font-heading whitespace-nowrap">
            <span className="text-[15px] font-extrabold tracking-tight text-[#0E1B2C] dark:text-white">
              pehleAI
            </span>
            <span className="text-slate-300 dark:text-neutral-700" aria-hidden="true">
              •
            </span>
            <span className="text-sm font-medium text-slate-500 dark:text-neutral-400">
              {language === 'hi' ? 'इनोवेशन लैब' : 'Innovation Lab'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAlertsModal(true)}
            className="relative w-10 h-10 rounded-xl bg-white dark:bg-[#111] border border-slate-200/80 dark:border-[#262626] flex items-center justify-center text-[#0E1B2C] dark:text-neutral-200 hover:border-[#0D9488]/60 transition-colors cursor-pointer"
            title={language === 'hi' ? 'स्वास्थ्य अलर्ट' : 'Family Health Alerts'}
            aria-label={language === 'hi' ? 'स्वास्थ्य अलर्ट देखें' : 'View Family Health Alerts'}
          >
            <Bell className="w-[18px] h-[18px]" strokeWidth={1.9} />
            {alerts.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-white text-[9px] font-bold flex items-center justify-center">
                {alerts.length > 9 ? '9+' : alerts.length}
              </span>
            )}
          </button>

          {user && (
            <div className="h-10 px-3 rounded-xl bg-white dark:bg-[#111] border border-slate-200/80 dark:border-[#262626] flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-slate-200/90 dark:bg-[#262626] text-[#0E1B2C] dark:text-white text-[10px] font-heading font-bold flex items-center justify-center shrink-0">
                {userInitials}
              </span>
              <span className="text-xs font-semibold text-[#0E1B2C] dark:text-neutral-100 whitespace-nowrap">
                {user.name}
                {isManager ? (language === 'hi' ? ' (स्वयं)' : ' (Self)') : ''}
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Main Workspace Container */}
      <main className="p-4 sm:p-8 flex items-center justify-center min-h-[calc(100vh-4rem)] bg-[#F5F7FA] dark:bg-black flex-1">
        <section
          aria-labelledby="pehle-ai-headline"
          className="w-full max-w-[960px] bg-white dark:bg-[#0A0A0A] border border-slate-200/80 dark:border-[#1F1F1F] rounded-[24px] shadow-[0_4px_24px_rgba(15,23,42,0.04)] dark:shadow-none px-6 py-10 sm:px-14 sm:py-12 text-center relative overflow-hidden"
        >
          {/* 1. Shimmering Coming Soon Pill Badge */}
          <div className="flex justify-center mb-4">
            <div className="relative overflow-hidden inline-flex items-center px-4 py-1.5 rounded-full text-[11px] font-heading font-bold tracking-[0.08em] uppercase bg-[#E6F7F5] text-[#0D9488] border border-[#99E2D8] dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800/70">
              <span aria-hidden="true" className="pehle-ai-shimmer-bar" />
              <span className="relative z-10">
                {language === 'hi'
                  ? 'जल्द आ रहा है • कुछ ख़ास आने वाला है'
                  : 'COMING SOON • SOMETHING BIG IS ARRIVING'}
              </span>
            </div>
          </div>

          {/* 2. Animated Namaste Guru Centerpiece (Crisp PNG + Concentric Orange Orbital Rings) */}
          <div className="relative w-[240px] h-[240px] sm:w-[270px] sm:h-[270px] mx-auto flex items-center justify-center my-4 pehle-ai-reveal">
            {/* Layer 1 (Behind): Animated Concentric Proactive Orange Orbital Rings SVG */}
            <svg
              viewBox="0 0 280 280"
              fill="none"
              aria-hidden="true"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              {/* Outer slow clockwise orbital ring + 2 dots */}
              <g className="pehle-ai-orbit-cw">
                <circle
                  cx="140"
                  cy="140"
                  r="130"
                  stroke="#FF6B2B"
                  strokeOpacity="0.30"
                  strokeWidth="1.25"
                  strokeDasharray="245 45 185 45"
                  strokeLinecap="round"
                />
                <circle cx="232" cy="48" r="3.5" fill="#FF6B2B" fillOpacity="0.82" />
                <circle cx="44" cy="228" r="2" fill="#FF6B2B" fillOpacity="0.55" />
              </g>

              {/* Inner slow counter-clockwise orbital arc + orbiting dot */}
              <g className="pehle-ai-orbit-ccw">
                <circle
                  cx="140"
                  cy="140"
                  r="112"
                  stroke="#FF6B2B"
                  strokeOpacity="0.45"
                  strokeWidth="1.25"
                  strokeDasharray="195 55 155 55"
                  strokeLinecap="round"
                />
                <circle cx="252" cy="144" r="2.5" fill="#FF6B2B" fillOpacity="0.85" />
              </g>
            </svg>

            {/* Layer 2: Soft Breathing Aura & Dark-Mode Safe Backdrop Glow */}
            <div
              aria-hidden="true"
              className="absolute inset-6 rounded-full bg-gradient-to-tr from-[#14B8A6]/10 via-transparent to-[#FF6B2B]/12 blur-2xl dark:bg-white/[0.06] dark:blur-xl pehle-ai-glow pointer-events-none"
            />

            {/* Layer 3 (Foreground): Exact Crisp Namaste Guru Artwork (Optimized 41KB WebP + 70KB PNG) */}
            <picture className="relative z-10 w-[86%] h-[86%] flex items-center justify-center">
              <source srcSet="/images/pehleai-guru.webp" type="image/webp" />
              <img
                src="/images/pehleai-guru.png"
                alt="Namaste — pehleAI Wellness Guide"
                width={232}
                height={232}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                className="w-full h-full object-contain select-none mix-blend-multiply dark:mix-blend-normal dark:rounded-[28px] dark:p-1.5 dark:bg-white/95 animate-pehleai-breathe"
              />
            </picture>
          </div>

          {/* 3. Editorial Headline */}
          <h1
            id="pehle-ai-headline"
            className="font-heading text-3xl sm:text-[38px] font-extrabold tracking-[-0.025em] text-[#0E1B2C] dark:text-white mt-2 leading-tight"
          >
            {language === 'hi' ? (
              <>
                नमस्ते। मिलिए <span className="text-[#14B8A6]">pehleAI</span> से।
              </>
            ) : (
              <>
                Namaste. Meet <span className="text-[#14B8A6]">pehleAI.</span>
              </>
            )}
          </h1>

          {/* 4. Concise Subtitle */}
          <p className="max-w-[540px] mx-auto text-[15px] sm:text-base text-slate-600 dark:text-neutral-400 leading-relaxed mt-3">
            {language === 'hi'
              ? 'भारतीय परिवारों के लिए आपका व्यक्तिगत प्रोएक्टिव AI स्वास्थ्य गाइड — तुरंत वाइटल्स मार्गदर्शन, हिंदी और अंग्रेज़ी वॉइस सपोर्ट, और स्मार्ट दैनिक देखभाल सलाह।'
              : 'Your personal proactive AI health guide for Indian families — instant vitals guidance, Hindi & English voice support, and smart daily care advice.'}
          </p>

          {/* 5. Three Crisp Capability Pill Badges */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {capabilities.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.id}
                  className={`pehle-ai-pill ${cap.delayClass} inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-[#111] border border-slate-200/90 dark:border-[#262626] text-[13px] font-medium text-[#0E1B2C] dark:text-neutral-200 shadow-[0_1px_2px_rgba(15,23,42,0.03)]`}
                >
                  <Icon
                    className="w-4 h-4 text-[#0E1B2C] dark:text-teal-400 shrink-0"
                    strokeWidth={1.9}
                  />
                  <span>{language === 'hi' ? cap.labelHi : cap.labelEn}</span>
                </div>
              );
            })}
          </div>

          {/* 6. Primary Orange CTA (Toggles to Medical Teal Confirmed State) */}
          <div className="mt-7 flex justify-center">
            <button
              type="button"
              onClick={handleToggleWaitlist}
              aria-pressed={isWaitlisted}
              className={`font-heading font-semibold text-[15px] px-7 py-3.5 rounded-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer ${
                isWaitlisted
                  ? 'bg-[#0D9488] hover:bg-[#0F766E] dark:bg-teal-600 dark:hover:bg-teal-500 text-white shadow-[0_6px_18px_rgba(13,148,136,0.28)]'
                  : 'bg-[#FF6B2B] hover:bg-[#ea580c] text-white shadow-[0_6px_18px_rgba(255,107,43,0.28)]'
              }`}
            >
              {isWaitlisted ? (
                <>
                  <Check className="w-4.5 h-4.5 shrink-0" strokeWidth={2.5} />
                  <span>
                    {language === 'hi'
                      ? 'आप अर्ली एक्सेस सूची में हैं ✓'
                      : "You're on the Early Access List ✓"}
                  </span>
                </>
              ) : (
                <>
                  <Bell className="w-4.5 h-4.5 shrink-0" strokeWidth={2.1} />
                  <span>
                    {language === 'hi' ? 'लाइव होने पर मुझे सूचित करें' : 'Notify Me When Live'}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* 7. Honest Footer Micro-line */}
          <p className="mt-4 text-xs text-slate-400 dark:text-neutral-500">
            {language === 'hi'
              ? 'अर्ली एक्सेस वेटलिस्ट • pehleCURE परिवारों के लिए शामिल'
              : 'Early Access Waitlist • Included for pehleCURE Families'}
          </p>
        </section>
      </main>

      {/* Alerts Modal for Top Bar Bell Button */}
      {showAlertsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pehleai-alerts-title"
          onClick={() => setShowAlertsModal(false)}
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card-apple p-5 sm:p-6 bg-white dark:bg-[#0D0D0D] max-w-sm w-full shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FEE2E2] dark:bg-red-500/15 text-[#EF4444] flex items-center justify-center shrink-0">
                  <Bell className="w-4.5 h-4.5" />
                </div>
                <h3
                  id="pehleai-alerts-title"
                  className="text-base font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading"
                >
                  {language === 'hi' ? 'स्वास्थ्य अलर्ट' : 'Family Health Alerts'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAlertsModal(false)}
                className="w-8 h-8 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#64748B] flex items-center justify-center cursor-pointer"
                aria-label="Close alerts"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {alerts.length === 0 ? (
                <p className="text-xs text-center py-5 text-[#64748B] dark:text-[#A1A1AA]">
                  {language === 'hi'
                    ? 'कोई सक्रिय अलर्ट नहीं है। सभी माप सामान्य हैं।'
                    : 'No active alerts. All readings are within normal ranges.'}
                </p>
              ) : (
                alerts.map((al) => (
                  <div
                    key={al.id}
                    className="p-3 rounded-xl bg-[#FEE2E2]/70 dark:bg-red-500/15 border border-[#EF4444]/20 text-xs text-left"
                  >
                    <p className="font-bold text-[#B91C1C] dark:text-red-300">{al.message}</p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA] mt-0.5 tabular-nums">
                      {new Date(al.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
