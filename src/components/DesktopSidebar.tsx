import {
  Activity,
  Bell,
  FileText,
  GitFork,
  Home,
  LogOut,
  Menu,
  Moon,
  Pill,
  Plus,
  Settings,
  Sparkles,
  Stethoscope,
  Sun,
  User as UserIcon,
  Utensils,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { TextSize, usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import { getPaymentStatus } from '../services/payments';
import { FamilyAlert } from '../types';
import { EmergencyButton } from './EmergencyButton';

const SIDEBAR_PIN_STORAGE_KEY = 'pehlecure_desktop_sidebar_pinned';

function readInitialPinnedState(): boolean {
  try {
    const stored = localStorage.getItem(SIDEBAR_PIN_STORAGE_KEY);
    if (stored === 'false') return false;
    if (stored === 'true') return true;
  } catch {
    // Ignore storage read restrictions
  }
  return true;
}

export const DesktopSidebar: React.FC = () => {
  const navigate = useNavigate();
  const { user, isManager, logout } = useAuth();
  const { textSize, setTextSize, language, setLanguage, isDarkMode, toggleDarkMode } =
    usePreferences();

  // Exact Sidebar State Machine: Pinned Open / Collapsed Icon Rail / Hover-to-Expand
  const [isPinnedOpen, setIsPinnedOpen] = useState<boolean>(readInitialPinnedState);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [suppressHoverUntilLeave, setSuppressHoverUntilLeave] = useState<boolean>(false);
  const hoverTimerRef = useRef<number | null>(null);

  const [alerts, setAlerts] = useState<FamilyAlert[]>([]);
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isExpanded = isPinnedOpen || (isHovered && !suppressHoverUntilLeave);
  const isFloatingHover = !isPinnedOpen && isHovered && !suppressHoverUntilLeave;

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_PIN_STORAGE_KEY, String(isPinnedOpen));
    } catch {
      // Ignore storage write restrictions
    }
  }, [isPinnedOpen]);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) {
        window.clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (isManager) {
      api
        .getAlerts()
        .then((list) => setAlerts(Array.isArray(list) ? list : []))
        .catch(() => {});
    } else {
      setAlerts([]);
    }
    getPaymentStatus()
      .then((s) => setIsPremium(s.isPremium))
      .catch(() => {});
  }, [isManager]);

  useEffect(() => {
    const handlePaymentSuccess = () => {
      getPaymentStatus()
        .then((s) => setIsPremium(s.isPremium))
        .catch(() => {});
    };
    window.addEventListener('payment-success', handlePaymentSuccess);
    return () => window.removeEventListener('payment-success', handlePaymentSuccess);
  }, []);

  const handleTogglePin = () => {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (isPinnedOpen) {
      // Immediately collapse to icon-only rail even while cursor remains over button
      setIsPinnedOpen(false);
      setIsHovered(false);
      setSuppressHoverUntilLeave(true);
    } else {
      // Lock sidebar fixed open
      setIsPinnedOpen(true);
      setSuppressHoverUntilLeave(false);
    }
  };

  const handleMouseEnter = () => {
    if (isPinnedOpen || suppressHoverUntilLeave) return;
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
    }
    hoverTimerRef.current = window.setTimeout(() => {
      setIsHovered(true);
      hoverTimerRef.current = null;
    }, 60);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setIsHovered(false);
    setSuppressHoverUntilLeave(false);
  };

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'hi' : 'en');
  };

  const handleCycleTextSize = () => {
    let nextSize: TextSize = 'A';
    if (textSize === 'A') nextSize = 'A+';
    else if (textSize === 'A+') nextSize = 'A++';
    else nextSize = 'A';
    setTextSize(nextSize);
    const label =
      nextSize === 'A'
        ? 'Standard (A)'
        : nextSize === 'A+'
        ? 'Large (A+)'
        : 'Extra Large (A++)';
    setToastMessage(language === 'hi' ? `अक्षर का आकार: ${label}` : `Text Size: ${label}`);
    window.setTimeout(() => setToastMessage(null), 2000);
  };

  const handleLogout = () => {
    logout();
    navigate('/welcome', { replace: true });
  };

  const userRoleSubtitle = user
    ? `${user.name.split(' ')[0].toUpperCase()} • ${
        isManager
          ? language === 'hi'
            ? 'फैमिली मैनेजर'
            : 'Family Manager'
          : language === 'hi'
          ? 'सदस्य'
          : 'Member'
      }`
    : undefined;

  const navItems = [
    {
      to: '/',
      end: true,
      icon: Home,
      label: language === 'hi' ? 'सारांश (Summary)' : 'Summary',
    },
    {
      to: '/family',
      icon: GitFork,
      label: language === 'hi' ? 'परिवार (Family Tree)' : 'Family Tree',
    },
    ...(!isManager
      ? [
          {
            to: '/me',
            icon: UserIcon,
            label: language === 'hi' ? 'मेरी सेहत' : 'My Health',
          },
        ]
      : []),
    {
      to: '/track',
      icon: Activity,
      label: language === 'hi' ? 'ट्रैक व रुझान' : 'Vitals & Trends',
    },
    {
      to: '/reports',
      icon: FileText,
      label: language === 'hi' ? 'रिपोर्ट्स' : 'Reports',
    },
    {
      to: '/medicines',
      icon: Pill,
      label: language === 'hi' ? 'दवाइयाँ व बचत' : 'Medicines & Savings',
    },
    {
      to: '/food-guide',
      icon: Utensils,
      label: language === 'hi' ? 'भोजन गाइड' : 'Food Guide',
    },
    {
      to: '/consult',
      icon: Stethoscope,
      label: language === 'hi' ? 'डॉक्टर परामर्श' : 'Doctor Consult',
    },
    {
      to: '/insights',
      icon: Sparkles,
      label: language === 'hi' ? 'स्वास्थ्य सलाह' : 'Insights',
    },
    {
      to: '/settings',
      icon: Settings,
      label: language === 'hi' ? 'सेटिंग्स' : 'Settings',
    },
  ];

  return (
    <>
      {toastMessage && (
        <div className="hidden lg:block fixed top-4 left-1/2 -translate-x-1/2 z-70 px-4 py-2 rounded-full bg-[#0E1B2C] text-white dark:bg-[#F8FAFC] dark:text-[#0E1B2C] text-xs font-bold shadow-lg animate-in fade-in slide-in-from-top-1 duration-200 pointer-events-none">
          {toastMessage}
        </div>
      )}

      {/* Desktop Spacer + Fixed Collapsible Sidebar Wrapper (>= 1024px ONLY) */}
      <div
        className={`hidden lg:block relative shrink-0 transition-[width] duration-200 ease-out ${
          isPinnedOpen ? 'w-[248px] min-w-[248px]' : 'w-[72px] min-w-[72px]'
        }`}
      >
        {/* Layout Spacer: reflects ONLY pinned width so hover-expand causes ZERO layout jump */}
        <div
          aria-hidden="true"
          className="w-full h-px"
        />

        {/* Actual Floating/Docked Desktop Sidebar */}
        <aside
          aria-label="Primary desktop navigation"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className={`fixed top-0 left-0 bottom-0 z-40 flex flex-col bg-white dark:bg-[#0A0A0A] border-r border-slate-200/80 dark:border-[#1F1F1F] transition-[width,box-shadow] duration-200 ease-out overflow-hidden select-none ${
            isExpanded ? 'w-[248px]' : 'w-[72px]'
          } ${
            isFloatingHover
              ? 'shadow-[8px_0_30px_rgba(15,23,42,0.12)] dark:shadow-[8px_0_30px_rgba(0,0,0,0.75)]'
              : 'shadow-none'
          }`}
        >
          {/* Top Brand Header + Fixed-Position Hamburger Toggle (≡) */}
          <div className="pt-4 pb-3 px-3 shrink-0">
            <div className="flex items-center min-h-[44px]">
              {/* Fixed-X Toggle Button centered inside the 72px rail (12px pad + 48px box) */}
              <div className="w-12 h-11 shrink-0 flex items-center justify-center">
                <button
                  type="button"
                  onClick={handleTogglePin}
                  aria-label={isPinnedOpen ? 'Collapse sidebar' : 'Pin sidebar open'}
                  title={
                    isPinnedOpen
                      ? language === 'hi'
                        ? 'साइडबार छोटा करें'
                        : 'Collapse sidebar'
                      : language === 'hi'
                      ? 'साइडबार खुला रखें'
                      : 'Pin sidebar open'
                  }
                  className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-neutral-900 text-slate-600 dark:text-neutral-300 transition-colors cursor-pointer active:scale-95"
                >
                  <Menu className="w-5 h-5" strokeWidth={2} />
                </button>
              </div>

              {/* Expanded Brand Lockup beside ≡ */}
              <div
                onClick={() => navigate('/')}
                className={`flex items-center gap-2 min-w-0 cursor-pointer overflow-hidden transition-opacity duration-150 ${
                  isExpanded
                    ? 'opacity-100 flex-1 pl-1'
                    : 'opacity-0 w-0 pointer-events-none'
                }`}
              >
                <div className="w-8 h-8 shrink-0 flex items-center justify-center">
                  <img
                    src="/brand/mark-light.png"
                    alt="pehleCURE logo"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain block dark:hidden"
                  />
                  <img
                    src="/brand/mark-dark.png"
                    alt="pehleCURE logo"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain hidden dark:block"
                  />
                </div>
                <div className="leading-none min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <div className="text-[18px] font-heading font-extrabold tracking-[-0.03em] whitespace-nowrap">
                      <span className="text-[#09131C] dark:text-white">pehle</span>
                      <span className="text-[#10B09B] dark:text-[#14B8A6]">CURE</span>
                    </div>
                    {isPremium && (
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#0D9488] dark:text-[#14B8A6] bg-[#E6F7F5] dark:bg-[#14B8A6]/15 px-1.5 py-0.5 rounded-full shrink-0">
                        PRO
                      </span>
                    )}
                  </div>
                  {userRoleSubtitle && (
                    <p className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] truncate mt-1 whitespace-nowrap">
                      {userRoleSubtitle}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Shrunk Mode: Compact Centered pehleCURE Emblem right below ≡ */}
            {!isExpanded && (
              <div className="mt-2 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  title="pehleCURE — Summary"
                  aria-label="pehleCURE Summary"
                  className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
                >
                  <img
                    src="/brand/mark-light.png"
                    alt="pehleCURE"
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 object-contain block dark:hidden"
                  />
                  <img
                    src="/brand/mark-dark.png"
                    alt="pehleCURE"
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 object-contain hidden dark:block"
                  />
                </button>
              </div>
            )}
          </div>

          {/* Primary Navigation Items (Consistent 48px fixed left icon column -> zero X-axis jump) */}
          <nav className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-3 py-1.5 space-y-1 font-heading">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={!isExpanded ? item.label : undefined}
                  aria-label={item.label}
                  className={({ isActive }) =>
                    `h-11 rounded-xl flex items-center text-sm transition-all duration-150 ${
                      isActive
                        ? 'bg-teal-50 text-[#0D9488] dark:bg-teal-950/50 dark:text-teal-400 font-semibold'
                        : 'text-[#475569] dark:text-[#A1A1AA] hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05] hover:text-[#0E1B2C] dark:hover:text-[#F8FAFC] font-semibold'
                    }`
                  }
                >
                  <span className="w-12 h-11 shrink-0 flex items-center justify-center">
                    <Icon className="w-[18px] h-[18px]" strokeWidth={1.9} />
                  </span>
                  <span
                    className={`whitespace-nowrap overflow-hidden transition-opacity duration-150 ${
                      isExpanded ? 'opacity-100 pr-3' : 'opacity-0 w-0'
                    }`}
                  >
                    {item.label}
                  </span>
                </NavLink>
              );
            })}

            {/* Vibrant Orange + Log Vitals CTA */}
            <div className="pt-2.5">
              <button
                type="button"
                onClick={() => navigate('/add-reading')}
                title={!isExpanded ? (language === 'hi' ? 'नया माप जोड़ें' : 'Log Vitals') : undefined}
                aria-label={language === 'hi' ? 'नया माप जोड़ें' : 'Log Vitals'}
                className={`h-11 rounded-xl bg-[#FF6B2B] hover:bg-[#ea580c] text-white font-heading font-semibold text-sm flex items-center justify-center shadow-sm shadow-[#FF6B2B]/25 active:scale-[0.98] transition-all cursor-pointer ${
                  isExpanded ? 'w-full px-4 gap-2' : 'w-11 mx-auto px-0'
                }`}
              >
                <Plus className="w-5 h-5 shrink-0" strokeWidth={2.5} />
                {isExpanded && (
                  <span className="whitespace-nowrap">
                    {language === 'hi' ? 'नया माप जोड़ें' : 'Log Vitals'}
                  </span>
                )}
              </button>
            </div>
          </nav>

          {/* Bottom Pinned pehleAI, SOS & Utility Controls */}
          <div className="shrink-0 pt-3 pb-4 border-t border-slate-200/80 dark:border-[#1F1F1F] space-y-2.5">
            {/* pehleAI (Coming Soon) Entry — Strictly Directly Above Emergency SOS */}
            <div className={isExpanded ? 'px-3' : 'px-2 flex justify-center'}>
              {isExpanded ? (
                <NavLink
                  to="/pehle-ai"
                  onClick={() => {
                    if (!isPinnedOpen) {
                      setIsHovered(false);
                      setSuppressHoverUntilLeave(true);
                    }
                  }}
                  className={({ isActive }) =>
                    `h-11 px-3 rounded-xl border flex items-center justify-between transition-all duration-150 ${
                      isActive
                        ? 'ring-1 ring-[#14B8A6] bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700'
                        : 'bg-teal-50/70 hover:bg-teal-50 dark:bg-teal-950/30 dark:hover:bg-teal-950/50 border-teal-200/80 dark:border-teal-800/60'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <img
                      src="/images/pehleai-icon.png"
                      alt="pehleAI"
                      width={24}
                      height={24}
                      className="w-6 h-6 shrink-0 object-contain select-none dark:brightness-125"
                    />
                    <span className="font-heading font-bold text-sm tracking-tight whitespace-nowrap">
                      <span className="text-[#0E1B2C] dark:text-white">pehle</span>
                      <span className="text-[#0D9488] dark:text-teal-400">AI</span>
                    </span>
                  </span>
                  <span className="bg-orange-50 dark:bg-orange-950/50 text-[#FF6B2B] border border-orange-200/70 dark:border-orange-800/50 text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">
                    {language === 'hi' ? 'जल्द' : 'Soon'}
                  </span>
                </NavLink>
              ) : (
                <NavLink
                  to="/pehle-ai"
                  title="pehleAI — Coming Soon"
                  aria-label="pehleAI Coming Soon"
                  className={({ isActive }) =>
                    `relative w-11 h-11 mx-auto rounded-xl border flex items-center justify-center transition-all duration-150 ${
                      isActive
                        ? 'ring-1 ring-[#14B8A6] bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700'
                        : 'bg-teal-50/70 hover:bg-teal-50 dark:bg-teal-950/30 dark:hover:bg-teal-950/50 border-teal-200/80 dark:border-teal-800/60'
                    }`
                  }
                >
                  <img
                    src="/images/pehleai-icon.png"
                    alt="pehleAI"
                    width={24}
                    height={24}
                    className="w-6 h-6 shrink-0 object-contain select-none dark:brightness-125"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#FF6B2B] ring-2 ring-teal-50 dark:ring-[#0A0A0A]"
                  />
                </NavLink>
              )}
            </div>

            <div className={isExpanded ? 'px-3' : 'px-2 flex justify-center'}>
              <EmergencyButton variant="sidebar" collapsed={!isExpanded} />
            </div>

            {isExpanded ? (
              <div className="px-3 flex items-center justify-between gap-1.5">
                {alerts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAlertModal(true)}
                    className="relative flex-1 h-9 rounded-xl bg-[#FEE2E2] dark:bg-red-500/15 text-[#EF4444] flex items-center justify-center cursor-pointer transition-colors hover:opacity-90"
                    title="View Family Health Alerts"
                    aria-label="View Family Health Alerts"
                  >
                    <Bell className="w-4 h-4" />
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#EF4444] text-white text-[9px] font-bold flex items-center justify-center">
                      {alerts.length}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCycleTextSize}
                  className="flex-1 h-9 rounded-xl bg-[#F2F2F7] dark:bg-[#141414] border border-slate-900/[0.06] dark:border-[#222224] text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center font-heading font-bold text-xs cursor-pointer hover:border-[#0D9488] transition-colors"
                  title={
                    language === 'hi'
                      ? `अक्षर का आकार: ${textSize}`
                      : `Text Size: ${textSize}`
                  }
                  aria-label="Change Text Size"
                >
                  {textSize}
                </button>

                <button
                  type="button"
                  onClick={toggleLanguage}
                  className="flex-1 h-9 rounded-xl bg-[#F2F2F7] dark:bg-[#141414] border border-slate-900/[0.06] dark:border-[#222224] text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center font-heading font-bold text-xs cursor-pointer hover:border-[#0D9488] transition-colors"
                  title={language === 'en' ? 'हिंदी में बदलें' : 'Switch to English'}
                  aria-label={language === 'en' ? 'Switch to Hindi' : 'Switch to English'}
                >
                  {language === 'en' ? 'हिं' : 'EN'}
                </button>

                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="flex-1 h-9 rounded-xl bg-[#F2F2F7] dark:bg-[#141414] border border-slate-900/[0.06] dark:border-[#222224] text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center cursor-pointer hover:border-[#0D9488] transition-colors"
                  title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  aria-label="Toggle theme"
                >
                  {isDarkMode ? (
                    <Sun className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 text-[#64748B]" />
                  )}
                </button>

                {user && (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex-1 h-9 rounded-xl bg-[#F2F2F7] dark:bg-[#141414] border border-slate-900/[0.06] dark:border-[#222224] text-[#64748B] hover:text-[#EF4444] dark:hover:text-red-400 flex items-center justify-center cursor-pointer transition-colors"
                    title="Log Out"
                    aria-label="Log Out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              /* Compact 2x2 Icon-Only Utility Grid for 72px rail (zero clipping/overflow) */
              <div className="px-2.5 space-y-1.5">
                {alerts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAlertModal(true)}
                    className="relative w-full h-8 rounded-lg bg-[#FEE2E2] dark:bg-red-500/15 text-[#EF4444] flex items-center justify-center cursor-pointer hover:opacity-90"
                    title={`Family Health Alerts (${alerts.length})`}
                    aria-label="View Family Health Alerts"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#EF4444] text-white text-[8px] font-bold flex items-center justify-center">
                      {alerts.length}
                    </span>
                  </button>
                )}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleCycleTextSize}
                    className="h-8 rounded-lg bg-[#F2F2F7] dark:bg-[#141414] border border-slate-900/[0.06] dark:border-[#222224] text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center font-heading font-bold text-[10px] cursor-pointer hover:border-[#0D9488] transition-colors"
                    title={`Text Size: ${textSize}`}
                    aria-label="Change Text Size"
                  >
                    {textSize}
                  </button>

                  <button
                    type="button"
                    onClick={toggleLanguage}
                    className="h-8 rounded-lg bg-[#F2F2F7] dark:bg-[#141414] border border-slate-900/[0.06] dark:border-[#222224] text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center font-heading font-bold text-[10px] cursor-pointer hover:border-[#0D9488] transition-colors"
                    title={language === 'en' ? 'हिंदी में बदलें' : 'Switch to English'}
                    aria-label={language === 'en' ? 'Switch to Hindi' : 'Switch to English'}
                  >
                    {language === 'en' ? 'अ' : 'EN'}
                  </button>

                  <button
                    type="button"
                    onClick={toggleDarkMode}
                    className="h-8 rounded-lg bg-[#F2F2F7] dark:bg-[#141414] border border-slate-900/[0.06] dark:border-[#222224] text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center cursor-pointer hover:border-[#0D9488] transition-colors"
                    title={isDarkMode ? 'Light Mode' : 'Dark Mode'}
                    aria-label="Toggle theme"
                  >
                    {isDarkMode ? (
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-[#64748B]" />
                    )}
                  </button>

                  {user && (
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="h-8 rounded-lg bg-[#F2F2F7] dark:bg-[#141414] border border-slate-900/[0.06] dark:border-[#222224] text-[#64748B] hover:text-[#EF4444] dark:hover:text-red-400 flex items-center justify-center cursor-pointer transition-colors"
                      title="Log Out"
                      aria-label="Log Out"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Desktop Family Alerts Modal */}
      {showAlertModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="desktop-alerts-dialog-title"
          onClick={() => setShowAlertModal(false)}
          className="fixed inset-0 w-screen h-screen z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card-apple p-5 sm:p-6 bg-white dark:bg-[#0D0D0D] max-w-sm w-full shadow-2xl relative my-auto animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FEE2E2] dark:bg-red-500/15 text-[#EF4444] flex items-center justify-center shrink-0">
                  <Bell className="w-4.5 h-4.5" />
                </div>
                <h3
                  id="desktop-alerts-dialog-title"
                  className="text-lg font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading"
                >
                  {language === 'hi' ? 'स्वास्थ्य अलर्ट' : 'Family Health Alerts'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAlertModal(false)}
                className="w-8 h-8 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#64748B] hover:text-[#0E1B2C] dark:hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mb-4">
              {language === 'hi'
                ? 'रेड या एम्बर रीडिंग्स पर ट्रिगर किए गए रियल-टाइम अलर्ट।'
                : 'Real-time alerts triggered by red or amber readings.'}
            </p>

            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-0.5">
              {alerts.length === 0 ? (
                <div className="text-center py-6 text-[#64748B] dark:text-[#A1A1AA]">
                  <p className="text-xs font-semibold">
                    {language === 'hi' ? 'कोई सक्रिय अलर्ट नहीं है' : 'No active alerts'}
                  </p>
                  <p className="text-[11px] mt-0.5">
                    {language === 'hi'
                      ? 'सभी परिवार के माप सामान्य हैं।'
                      : 'All readings are within normal ranges.'}
                  </p>
                </div>
              ) : (
                alerts.map((al) => (
                  <div
                    key={al.id}
                    className="p-3.5 rounded-2xl bg-[#FEE2E2]/70 dark:bg-red-500/15 border border-[#EF4444]/20 text-xs text-left"
                  >
                    <p className="font-bold text-[#B91C1C] dark:text-red-300">{al.message}</p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA] mt-1 tabular-nums">
                      {new Date(al.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowAlertModal(false)}
              className="mt-4 w-full py-3 rounded-xl bg-[#0E1B2C] dark:bg-[#F8FAFC] text-white dark:text-[#0E1B2C] font-semibold text-sm cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all"
            >
              {language === 'hi' ? 'अलर्ट बंद करें' : 'Close Alerts'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
