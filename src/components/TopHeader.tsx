import {
  Bell,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Moon,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { TextSize, usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import { getPaymentStatus } from '../services/payments';
import { FamilyAlert } from '../types';
import { useBackDismiss } from '../utils/backNavigation';
import { readBootCache, writeBootCache } from '../utils/bootCache';
import { BrandLogo } from './BrandLogo';
import { EmergencyButton } from './EmergencyButton';
import { MemberAvatar } from './MemberAvatar';

export const TopHeader: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, currentMember, isManager, logout, syncStatus } = useAuth();
  const { textSize, setTextSize, language, setLanguage, isDarkMode, toggleDarkMode } = usePreferences();
  const [alerts, setAlerts] = useState<FamilyAlert[]>([]);
  const [cachedAlertsCount, setCachedAlertsCount] = useState<number>(
    () => readBootCache(api.getToken())?.unreadAlertsCount || 0
  );
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [showAccountSheet, setShowAccountSheet] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Back-button dismisses open account sheet or alerts drawer before leaving the page
  useBackDismiss(showAccountSheet, () => setShowAccountSheet(false));
  useBackDismiss(showAlertModal, () => setShowAlertModal(false));

  const isStandaloneFlow =
    location.pathname === '/add-reading' || location.pathname === '/result';

  const isSecondaryMoreRoute =
    location.pathname === '/reports' ||
    location.pathname === '/medicines' ||
    location.pathname === '/food-guide' ||
    location.pathname === '/consult' ||
    location.pathname === '/insights' ||
    location.pathname === '/settings' ||
    location.pathname === '/pehle-ai' ||
    location.pathname.startsWith('/member/');

  const userInitials = (user?.name || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  useEffect(() => {
    if (isManager) {
      api
        .getAlerts()
        .then((list) => {
          const safe = Array.isArray(list) ? list : [];
          setAlerts(safe);
          setCachedAlertsCount(safe.length);
          writeBootCache(api.getToken(), { unreadAlertsCount: safe.length });
        })
        .catch(() => {});
    } else {
      setAlerts([]);
      setCachedAlertsCount(0);
    }
    getPaymentStatus().then((s) => setIsPremium(s.isPremium)).catch(() => {});
  }, [isManager]);

  useEffect(() => {
    const handlePaymentSuccess = () => {
      getPaymentStatus().then((s) => setIsPremium(s.isPremium)).catch(() => {});
    };
    window.addEventListener('payment-success', handlePaymentSuccess);
    return () => window.removeEventListener('payment-success', handlePaymentSuccess);
  }, []);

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
    setToastMessage(
      language === 'hi' ? `अक्षर का आकार: ${label}` : `Text Size: ${label}`
    );
    setTimeout(() => setToastMessage(null), 2000);
  };

  const handleLogout = () => {
    logout();
    navigate('/welcome', { replace: true });
  };

  return (
    <>
      {/* Toast Feedback Notification */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-70 px-4 py-2 rounded-full bg-[#0E1B2C] text-white dark:bg-[#F8FAFC] dark:text-[#0E1B2C] text-xs font-bold shadow-lg animate-in fade-in slide-in-from-top-1 duration-200 pointer-events-none">
          {toastMessage}
        </div>
      )}

      {/* Desktop Left Sidebar is persistently mounted via DesktopSidebar in AppLayout */}

      {/* ========================================================
          MOBILE / COMPACT TOP HEADER (< 1024px, or Standalone Flow)
          Sleek Apple Health frosted-glass native app header
          ======================================================== */}
      <header
        className={`${
          isStandaloneFlow ? 'block' : 'lg:hidden'
        } sticky top-0 z-40 w-full bg-white/90 dark:bg-black/90 backdrop-blur-xl border-b border-slate-200/70 dark:border-neutral-800 pt-[env(safe-area-inset-top)] transition-colors`}
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 px-4 py-2.5 min-h-[56px]">
          {/* Left: Back to More on secondary pages, or pehleCURE Brand Lockup on primary tabs */}
          {isSecondaryMoreRoute ? (
            <button
              type="button"
              onClick={() => navigate('/more')}
              className="inline-flex items-center gap-1 -ml-1.5 px-2.5 py-1.5 min-h-[40px] rounded-full text-[#0D9488] dark:text-teal-400 hover:bg-[#E6F7F5] dark:hover:bg-teal-950/40 font-heading font-bold text-sm active:scale-95 transition-all cursor-pointer shrink-0"
              aria-label={language === 'hi' ? 'और मेन्यू पर वापस जाएं' : 'Back to More'}
            >
              <ChevronLeft className="w-5 h-5 -ml-0.5" strokeWidth={2.5} />
              <span>{language === 'hi' ? 'और' : 'More'}</span>
            </button>
          ) : (
            <div
              onClick={() => navigate('/')}
              className="flex items-center gap-2 cursor-pointer shrink-0 min-w-0"
            >
              <BrandLogo size="sm" />
              {isPremium && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0D9488] dark:text-[#14B8A6] bg-[#E6F7F5] dark:bg-[#14B8A6]/15 px-1.5 py-0.5 rounded-full shrink-0">
                  PRO
                </span>
              )}
              {syncStatus !== 'idle' && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                    syncStatus === 'offline'
                      ? 'bg-amber-100/90 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      syncStatus === 'offline'
                        ? 'bg-amber-500'
                        : 'bg-[#0D9488] animate-pulse'
                    }`}
                  />
                  <span>
                    {syncStatus === 'offline'
                      ? language === 'hi'
                        ? 'ऑफ़लाइन'
                        : 'Offline • Saved'
                      : language === 'hi'
                      ? 'सिंक...'
                      : 'Syncing...'}
                  </span>
                </span>
              )}
            </div>
          )}

          {/* Right Action Cluster (Exact 3-item clean cluster: SOS Pill, Alerts Bell, Account Avatar) */}
          <div className="flex items-center gap-2 shrink-0">
            <EmergencyButton variant="compact" />

            <button
              type="button"
              onClick={() => setShowAlertModal(true)}
              className="relative w-9 h-9 rounded-full bg-slate-100/90 dark:bg-[#141414] border border-slate-200/80 dark:border-neutral-800 flex items-center justify-center text-[#0E1B2C] dark:text-[#F8FAFC] active:scale-95 transition-transform cursor-pointer shrink-0"
              title={language === 'hi' ? 'परिवार स्वास्थ्य अलर्ट' : 'Family Health Alerts'}
              aria-label={language === 'hi' ? 'स्वास्थ्य अलर्ट देखें' : 'View Family Health Alerts'}
            >
              <Bell className="w-[18px] h-[18px]" strokeWidth={2} />
              {(alerts.length > 0 || cachedAlertsCount > 0) && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-black">
                  {Math.max(alerts.length, cachedAlertsCount) > 9
                    ? '9+'
                    : Math.max(alerts.length, cachedAlertsCount)}
                </span>
              )}
            </button>

            {user && (
              <button
                type="button"
                onClick={() => setShowAccountSheet(true)}
                className={`w-9 h-9 rounded-full border flex items-center justify-center font-heading font-extrabold text-xs cursor-pointer shrink-0 active:scale-95 transition-all ${
                  showAccountSheet || location.pathname === '/settings'
                    ? 'bg-[#E6F7F5] text-[#0D9488] border-[#0D9488] dark:bg-teal-950/60 dark:text-teal-400 dark:border-teal-600'
                    : 'bg-slate-200/80 dark:bg-[#1A1A1C] border-slate-300/70 dark:border-neutral-700 text-[#0E1B2C] dark:text-[#F8FAFC]'
                }`}
                title={language === 'hi' ? 'खाता और त्वरित सेटिंग्स' : 'Account & Quick Controls'}
                aria-label={language === 'hi' ? 'खाता खोलें' : 'Open Account Menu'}
              >
                {userInitials}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Account Quick Sheet (< 1024px) */}
      {showAccountSheet && user && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-account-sheet-title"
          onClick={() => setShowAccountSheet(false)}
          className="lg:hidden fixed inset-0 z-60 flex items-end justify-center bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[28px] bg-white dark:bg-[#0D0D0D] border-t border-slate-200/80 dark:border-neutral-800 px-5 pt-3 pb-6 pb-safe shadow-2xl animate-in slide-in-from-bottom duration-200"
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-neutral-700 mx-auto mb-4" />

            {/* Profile Header */}
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-neutral-800">
              <div className="flex items-center gap-3 min-w-0">
                <MemberAvatar member={currentMember || { name: user.name }} size="md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3
                      id="mobile-account-sheet-title"
                      className="text-base font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading truncate"
                    >
                      {user.name}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#E6F7F5] text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-400 shrink-0">
                      {isPremium ? 'PRO' : language === 'hi' ? 'फ्री ट्रायल' : 'Free Trial'}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] truncate">
                    {isManager
                      ? language === 'hi'
                        ? 'फैमिली मैनेजर'
                        : 'Family Manager'
                      : language === 'hi'
                      ? 'परिवार सदस्य'
                      : 'Family Member'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAccountSheet(false)}
                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#1A1A1C] text-[#64748B] dark:text-[#A1A1AA] flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Close account sheet"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Accessibility & Display Controls */}
            <div className="py-4 space-y-3">
              {/* Text Size */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                  {language === 'hi' ? 'अक्षर का आकार' : 'Text Size'}
                </span>
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2F2F7] dark:bg-[#161618] border border-slate-200/70 dark:border-neutral-800">
                  {(['A', 'A+', 'A++'] as TextSize[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setTextSize(sz)}
                      className={`min-w-[40px] h-8 px-2.5 rounded-lg text-xs font-heading font-bold transition-all cursor-pointer ${
                        textSize === sz
                          ? 'bg-[#0D9488] text-white shadow-xs'
                          : 'text-[#0E1B2C] dark:text-[#F8FAFC]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              {/* Theme & Language Row */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="min-h-[44px] px-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#161618] border border-slate-200/70 dark:border-neutral-800 flex items-center justify-center gap-2 text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC] cursor-pointer active:scale-[0.98] transition-all"
                >
                  {isDarkMode ? (
                    <>
                      <Sun className="w-4 h-4 text-amber-400" />
                      <span>{language === 'hi' ? 'लाइट मोड' : 'Light Mode'}</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-4 h-4 text-[#64748B]" />
                      <span>{language === 'hi' ? 'डार्क मोड' : 'Dark Mode'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleLanguage}
                  className="min-h-[44px] px-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#161618] border border-slate-200/70 dark:border-neutral-800 flex items-center justify-center gap-2 text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC] cursor-pointer active:scale-[0.98] transition-all"
                >
                  <span className="text-[#0D9488] dark:text-teal-400 font-extrabold">
                    {language === 'en' ? 'अ' : 'A'}
                  </span>
                  <span>{language === 'en' ? 'हिंदी में बदलें' : 'Switch to English'}</span>
                </button>
              </div>
            </div>

            {/* Action Links */}
            <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => {
                  setShowAccountSheet(false);
                  navigate('/settings');
                }}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-[#F2F2F7] dark:bg-[#161618] hover:bg-slate-200/70 dark:hover:bg-[#1E1E22] flex items-center justify-between text-sm font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Settings className="w-4 h-4 text-[#0D9488] dark:text-teal-400" />
                  <span>{language === 'hi' ? 'सेटिंग्स और प्राथमिकताएं' : 'Settings & Preferences'}</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[#64748B]" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAccountSheet(false);
                  handleLogout();
                }}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[#FEE2E2]/70 dark:bg-red-500/15 hover:bg-[#FEE2E2] dark:hover:bg-red-500/20 flex items-center justify-center gap-2 text-sm font-bold text-[#B91C1C] dark:text-red-300 cursor-pointer active:scale-[0.98] transition-all"
              >
                <LogOut className="w-4 h-4" />
                <span>{language === 'hi' ? 'लॉग आउट करें' : 'Log Out'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Alerts Sheet Modal */}
      {showAlertModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="alerts-dialog-title"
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
                <h3 id="alerts-dialog-title" className="text-lg font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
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
                    {language === 'hi' ? 'सभी परिवार के माप सामान्य हैं।' : 'All readings are within normal ranges.'}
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
