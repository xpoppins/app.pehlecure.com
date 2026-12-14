import {
  Activity,
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  Download,
  FileText,
  Globe,
  HelpCircle,
  KeyRound,
  LogOut,
  MessageCircle,
  Mic,
  Monitor,
  Moon,
  PhoneCall,
  RefreshCw,
  Scale,
  Shield,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Wind,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '../api/client';
import { MemberAvatar } from '../components/MemberAvatar';
import { NotificationSettingsCard } from '../components/NotificationSettingsCard';
import {
  BillingHistoryModal,
  DeleteAccountModal,
  EmergencyContactEditModal,
  ExportDataModal,
  HelpSupportModal,
  InstallGuideModal,
  LegalPolicyModal,
  LogoutConfirmModal,
  RegenerateInviteModal,
} from '../components/SettingsModals';
import { ShareDoctorReport } from '../components/ShareDoctorReport';
import { TopHeader } from '../components/TopHeader';
import { useAuth } from '../context/AuthContext';
import {
  DefaultVitalTab,
  SugarUnit,
  TextSize,
  ThemeMode,
  usePreferences,
  WeightUnit,
} from '../context/PreferencesContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { forceCheckAndApplyUpdate, getAppVersion } from '../utils/pwaUpdater';
import {
  createOrder,
  getPaymentStatus,
  openRazorpayCheckout,
  verifyPayment,
} from '../services/payments';
import { Medicine, Reading } from '../types';

type SettingsFilter =
  | 'all'
  | 'accessibility'
  | 'alerts'
  | 'units'
  | 'plan'
  | 'account';

interface AppleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}

const AppleSwitch: React.FC<AppleSwitchProps> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors cursor-pointer ${
      checked ? 'bg-[#0D9488]' : 'bg-[#CBD5E1] dark:bg-[#2A2A2E]'
    }`}
  >
    <span
      className={`inline-block h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
        checked ? 'translate-x-6' : 'translate-x-0'
      }`}
    />
  </button>
);

export const Settings: React.FC = () => {
  const navigate = useNavigate();
  const { user, family, members, currentMember, isManager, logout, refreshMembers, refreshFamily } =
    useAuth();
  const {
    textSize,
    setTextSize,
    language,
    setLanguage,
    themeMode,
    setThemeMode,
    voiceInputEnabled,
    setVoiceInputEnabled,
    reducedMotion,
    setReducedMotion,
    redZoneAlertsEnabled,
    setRedZoneAlertsEnabled,
    confirmUnusualReadings,
    setConfirmUnusualReadings,
    reminderMorning,
    setReminderMorning,
    reminderEvening,
    setReminderEvening,
    weightUnit,
    setWeightUnit,
    sugarUnit,
    setSugarUnit,
    defaultVitalTab,
    setDefaultVitalTab,
    hydrateFromServer,
  } = usePreferences();

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  // Filter pill state
  const [activeFilter, setActiveFilter] = useState<SettingsFilter>('all');
  // Collapsible More Options disclosure (collapsed by default on mobile to keep Settings short)
  const [showMoreOptions, setShowMoreOptions] = useState<boolean>(false);

  // Toast feedback
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2800);
  };

  // Hydrate server-saved preferences once available
  useEffect(() => {
    if (user?.preferences && Object.keys(user.preferences).length > 0) {
      hydrateFromServer(user.preferences);
    }
  }, [user?.id, hydrateFromServer]);

  // Browser Web Speech API & Notification API capability detection
  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  }, []);

  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
  });

  // Payment / PRO status
  const [premiumStatus, setPremiumStatus] = useState<{
    isPremium: boolean;
    premiumUntil: string | null;
    used: number;
    freeLimit: number;
    price: { amount: number; offer: boolean; regular: number };
    lastPayment?: {
      amount?: number;
      orderId?: string;
      paymentId?: string;
      paidAt?: string;
    } | null;
  }>({
    isPremium: false,
    premiumUntil: null,
    used: 0,
    freeLimit: 5,
    price: { amount: 11100, offer: true, regular: 59900 },
    lastPayment: null,
  });
  const [paying, setPaying] = useState(false);

  const applyPaymentStatus = (data: any) => {
    if (!data) return;
    if (data.price) {
      if (!data.price.amount || data.price.amount === 1100 || data.price.amount < 11100) {
        data.price.amount = 11100;
      }
      data.price.regular = 59900;
      data.price.offer = true;
    }
    setPremiumStatus((prev) => ({
      ...prev,
      ...data,
      used: typeof data.used === 'number' ? data.used : prev.used,
      freeLimit: typeof data.freeLimit === 'number' ? data.freeLimit : 5,
    }));
  };

  useEffect(() => {
    getPaymentStatus().then(applyPaymentStatus).catch(() => {});
  }, [user?.id]);

  // Modals state
  const [showEmergencyEdit, setShowEmergencyEdit] = useState(false);
  const [showRegenModal, setShowRegenModal] = useState(false);
  const [regeneratingCode, setRegeneratingCode] = useState(false);
  const [showBillingModal, setShowBillingModal] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportingJson, setExportingJson] = useState(false);
  const [showLegalModal, setShowLegalModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Doctor PDF Report launcher state
  const [showDoctorReport, setShowDoctorReport] = useState(false);
  const [reportReadings, setReportReadings] = useState<Reading[]>([]);
  const [reportMedicines, setReportMedicines] = useState<Medicine[]>([]);

  // Self member profile
  const selfMember = useMemo(() => {
    return (
      members.find((m) => m.id === user?.memberId) ||
      currentMember ||
      members[0] ||
      null
    );
  }, [members, user?.memberId, currentMember]);

  // Primary Emergency Contact (synced with EmergencyButton + Member profile)
  const [activeSosContact, setActiveSosContact] = useState<{
    name: string;
    phone: string;
    relation: string;
  }>({ name: '', phone: '', relation: '' });

  useEffect(() => {
    const readSos = () => {
      try {
        const stored = localStorage.getItem('meditree_active_emergency_contact');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed?.phone && !String(parsed.phone).includes('98765 43210')) {
            setActiveSosContact({
              name: parsed.name || '',
              phone: parsed.phone || '',
              relation: parsed.relation || '',
            });
            return;
          }
        }
      } catch {}
      if (selfMember?.emergencyContact?.phone) {
        setActiveSosContact({
          name: selfMember.emergencyContact.name || selfMember.name,
          phone: selfMember.emergencyContact.phone,
          relation: selfMember.emergencyContact.relation || 'Emergency Contact',
        });
      } else {
        setActiveSosContact({ name: '', phone: '', relation: '' });
      }
    };
    readSos();
    window.addEventListener('emergency-contact-updated', readSos);
    return () => window.removeEventListener('emergency-contact-updated', readSos);
  }, [selfMember]);

  const handleSaveEmergencyContact = async (contact: {
    name: string;
    phone: string;
    relation: string;
  }) => {
    const targetId = selfMember?.id || user?.memberId;
    if (targetId) {
      await api.updateMember(targetId, {
        emergencyContact: contact,
      });
    }
    try {
      localStorage.setItem(
        'meditree_active_emergency_contact',
        JSON.stringify({
          id: targetId,
          ...contact,
        })
      );
    } catch {}
    setActiveSosContact(contact);
    await refreshMembers().catch(() => {});
    window.dispatchEvent(new Event('emergency-contact-updated'));
    showToast(language === 'hi' ? 'आपातकालीन संपर्क अपडेट हो गया' : 'Emergency SOS contact updated');
  };

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Browser notifications are not supported on this device');
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setNotifPermission(result);
      if (result === 'granted') {
        showToast('Daily check-in & medicine notifications enabled');
      } else {
        showToast('Notifications blocked in browser settings');
      }
    } catch {
      showToast('Could not request notification permission');
    }
  };

  const handleCopyInviteCode = async () => {
    if (!family?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(family.inviteCode);
      showToast('Copied ✓');
    } catch {
      showToast(`Invite Code: ${family.inviteCode}`);
    }
  };

  const handleRegenerateInvite = async () => {
    setRegeneratingCode(true);
    try {
      await api.regenerateInviteCode();
      await refreshFamily();
      setShowRegenModal(false);
      showToast('New family invite code generated');
    } catch (err: any) {
      showToast(err?.message || 'Could not regenerate invite code');
    } finally {
      setRegeneratingCode(false);
    }
  };

  const handlePay = async () => {
    setPaying(true);
    try {
      const order = await createOrder();
      await openRazorpayCheckout(
        {
          orderId: order.orderId,
          amount: order.amount,
          currency: order.currency,
          keyId: order.keyId,
        },
        { name: user?.name || '', email: user?.email || '' },
        async (resp) => {
          await verifyPayment({
            razorpay_order_id: resp.razorpay_order_id,
            razorpay_payment_id: resp.razorpay_payment_id,
            razorpay_signature: resp.razorpay_signature,
          });
          const latest = await getPaymentStatus();
          applyPaymentStatus(latest);
          window.dispatchEvent(new Event('payment-success'));
          showToast('pehleCURE PRO is now active for your entire family!');
        }
      );
    } catch (err: any) {
      console.error('Payment failed:', err);
      showToast(err?.message || 'Could not start UPI checkout');
    } finally {
      setPaying(false);
    }
  };

  const handleInstallPwaClick = async () => {
    if (isInstalled) {
      showToast('pehleCURE is already installed on this device');
      return;
    }
    if (isInstallable) {
      const accepted = await install();
      if (accepted) showToast('pehleCURE installed on your device!');
      return;
    }
    setShowInstallGuide(true);
  };

  const androidApkUrl = (import.meta.env.VITE_ANDROID_APK_URL || '').trim();

  const handleDownloadApk = () => {
    if (androidApkUrl && /^https?:\/\//i.test(androidApkUrl)) {
      const link = document.createElement('a');
      link.href = androidApkUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
      return;
    }
    showToast('Android APK — Coming Soon');
  };

  const [updateStatus, setUpdateStatus] = useState<'idle' | 'checking' | 'updating' | 'up-to-date'>('idle');
  const appVersion = getAppVersion();

  const handleCheckForUpdate = async () => {
    if (updateStatus === 'checking' || updateStatus === 'updating') return;
    setUpdateStatus('checking');
    const result = await forceCheckAndApplyUpdate();
    if (result === 'updated') {
      setUpdateStatus('updating');
      return;
    }
    setUpdateStatus('up-to-date');
    window.setTimeout(() => {
      setUpdateStatus((prev) => (prev === 'up-to-date' ? 'idle' : prev));
    }, 5000);
  };

  const handleClearLocalCache = () => {
    try {
      const preservedKeys = new Set([
        'hn_jwt_token_v5',
        'fht_theme',
        'fht_text_size',
        'fht_language',
        'fht_user_prefs_v2',
        'meditree_active_emergency_contact',
      ]);
      const keysToDelete: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k && !preservedKeys.has(k)) {
          keysToDelete.push(k);
        }
      }
      keysToDelete.forEach((k) => localStorage.removeItem(k));
    } catch {}
    showToast('Local cache cleared safely — you remain signed in');
  };

  const handleDownloadJson = async (scope: 'family' | 'self') => {
    setExportingJson(true);
    try {
      const bundle = await api.exportMyHealthData(scope);
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pehleCURE-health-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setShowExportModal(false);
      showToast('Health data JSON exported successfully');
    } catch (err: any) {
      showToast(err?.message || 'Could not export health data');
    } finally {
      setExportingJson(false);
    }
  };

  const handleOpenDoctorPdf = async () => {
    const targetMemberId = selfMember?.id || user?.memberId;
    if (!targetMemberId) {
      showToast('No member profile found for report');
      return;
    }
    try {
      const [rds, meds] = await Promise.all([
        api.getReadings({ memberId: targetMemberId }),
        api.getMedicines(targetMemberId),
      ]);
      setReportReadings(Array.isArray(rds) ? rds : []);
      setReportMedicines(Array.isArray(meds) ? meds : []);
      setShowDoctorReport(true);
    } catch {
      showToast('Could not prepare Vitals Report right now');
    }
  };

  const handleConfirmLogout = () => {
    setShowLogoutModal(false);
    logout();
    navigate('/welcome', { replace: true });
  };

  const handleConfirmDeleteAccount = async (payload: {
    password?: string;
    confirmation: string;
  }) => {
    await api.deleteMyAccount(payload);
    try {
      localStorage.clear();
    } catch {}
    logout();
    navigate('/welcome', { replace: true });
  };

  const profileEditRoute = selfMember?.id ? `/member/${selfMember.id}` : '/me';

  const daysRemaining = premiumStatus.premiumUntil
    ? Math.max(0, Math.ceil((new Date(premiumStatus.premiumUntil).getTime() - Date.now()) / 86400000))
    : null;

  const validUntilLabel = premiumStatus.premiumUntil
    ? new Date(premiumStatus.premiumUntil).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

  const whatsappInviteHref = family?.inviteCode
    ? `https://wa.me/?text=${encodeURIComponent(
        `Join ${family.name || 'our family'} on pehleCURE to keep track of BP, Sugar & Medicines together.\n\nFamily Invite Code: ${family.inviteCode}`
      )}`
    : '#';

  const freeUsedCapped = Math.min(premiumStatus.used, premiumStatus.freeLimit || 5);
  const freePct = Math.min(100, Math.round((freeUsedCapped / (premiumStatus.freeLimit || 5)) * 100));

  const showAccessibility = activeFilter === 'all' || activeFilter === 'accessibility';
  const showAlerts = activeFilter === 'all' || activeFilter === 'alerts';
  const showUnits = activeFilter === 'all' || activeFilter === 'units';
  const showPlan = activeFilter === 'all' || activeFilter === 'plan';
  const showAccount = activeFilter === 'all' || activeFilter === 'account';
  const isFilteredSingle = activeFilter !== 'all';

  const FILTER_PILLS: Array<{ id: SettingsFilter; label: string; labelHi: string }> = [
    { id: 'all', label: 'All Settings', labelHi: 'सभी सेटिंग्स' },
    { id: 'accessibility', label: 'Accessibility', labelHi: 'डिस्प्ले व भाषा' },
    { id: 'alerts', label: 'Alerts & SOS', labelHi: 'अलर्ट व SOS' },
    { id: 'units', label: 'Units & Reminders', labelHi: 'यूनिट्स व लॉगिंग' },
    { id: 'plan', label: 'Plan & App', labelHi: 'प्लान व ऐप' },
    { id: 'account', label: 'Account & Privacy', labelHi: 'खाता व प्राइवेसी' },
  ];

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black pb-28 lg:pb-12 transition-colors">
      <TopHeader />

      {/* Toast Notification */}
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[28px] sm:text-[34px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-[-0.025em] leading-tight">
              {language === 'hi' ? 'सेटिंग्स और प्राथमिकताएं' : 'Settings & Preferences'}
            </h1>
            <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mt-1">
              {language === 'hi'
                ? 'सुगम्यता, भाषा, अलर्ट, प्लान और गोपनीयता'
                : 'ACCESSIBILITY, LANGUAGE, ALERTS, PLAN & PRIVACY'}
            </p>
          </div>

          {/* Right Profile Pill (clickable to edit own profile) */}
          <button
            type="button"
            onClick={() => navigate(profileEditRoute)}
            className="self-start sm:self-auto inline-flex items-center gap-3 pl-2 pr-4 py-1.5 min-h-[48px] rounded-full bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.08] dark:border-[#1F1F1F] hover:border-[#0D9488] shadow-2xs transition-colors cursor-pointer shrink-0"
            title="Edit your profile"
          >
            <MemberAvatar member={selfMember || { name: user?.name }} size="sm" />
            <div className="text-left min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] truncate max-w-[200px]">
                {user?.name || 'Family User'}
              </p>
              <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                {isManager
                  ? language === 'hi'
                    ? 'फैमिली मैनेजर'
                    : 'Family Manager'
                  : language === 'hi'
                  ? 'फैमिली सदस्य'
                  : 'Family Member'}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
          </button>
        </div>

        {/* B. QUICK-JUMP CATEGORY FILTER STRIP */}
        <div
          role="tablist"
          aria-label="Filter settings sections"
          className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none"
        >
          {FILTER_PILLS.map((pill) => {
            const active = activeFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveFilter(pill.id)}
                className={`min-h-[42px] px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0E1B2C] text-white dark:bg-white dark:text-[#0E1B2C] shadow-xs'
                    : 'bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.08] dark:border-[#1F1F1F] text-[#475569] dark:text-[#A1A1AA] hover:border-[#0D9488]'
                }`}
              >
                {language === 'hi' ? pill.labelHi : pill.label}
              </button>
            );
          })}
        </div>

        {/* C. TWO-COLUMN APPLE HEALTH BENTO GRID (58% Left / 42% Right on Desktop) */}
        <div
          className={
            isFilteredSingle
              ? 'max-w-3xl space-y-5'
              : 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'
          }
        >
          {/* ==============================================================
              LEFT COLUMN (58% -> 7/12): Accessibility, SOS & Alerts, Units
             ============================================================== */}
          {(showAccessibility || showAlerts || showUnits) && (
            <div className={isFilteredSingle ? 'space-y-5' : 'lg:col-span-7 space-y-5'}>
              {/* CARD 1: ACCESSIBILITY & DISPLAY */}
              {showAccessibility && (
                <section className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                        {language === 'hi' ? 'सुगम्यता और डिस्प्ले' : 'Accessibility & Display'}
                      </h2>
                      <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                        Elder-friendly text scaling, language, and OLED dark mode
                      </p>
                    </div>
                  </div>

                  {/* 1. Text Size: A | A+ | A++ */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs sm:text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-2">
                        <Type className="w-4 h-4 text-[#0D9488] dark:text-teal-400" />
                        <span>{language === 'hi' ? 'अक्षर का आकार' : 'Text Size'}</span>
                      </span>
                      <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">
                        Elder-Friendly
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#F2F2F7] dark:bg-[#141416] border border-slate-900/[0.05] dark:border-[#1F1F1F]">
                      {(
                        [
                          { id: 'A', sub: 'Standard' },
                          { id: 'A+', sub: 'Large' },
                          { id: 'A++', sub: 'Extra Large' },
                        ] as const
                      ).map((opt) => {
                        const active = textSize === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setTextSize(opt.id as TextSize)}
                            className={`min-h-[48px] px-3 py-2 rounded-xl font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                              active
                                ? 'bg-[#0D9488] text-white shadow-xs'
                                : 'text-[#475569] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                            }`}
                          >
                            {active && <Check className="w-4 h-4 shrink-0" strokeWidth={2.75} />}
                            <span className="text-base">{opt.id}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. App Language: English | हिंदी (Hindi) */}
                  <div className="space-y-2">
                    <span className="text-xs sm:text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-2">
                      <Globe className="w-4 h-4 text-[#0D9488] dark:text-teal-400" />
                      <span>{language === 'hi' ? 'ऐप की भाषा' : 'App Language'}</span>
                    </span>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F2F2F7] dark:bg-[#141416] border border-slate-900/[0.05] dark:border-[#1F1F1F]">
                      {(
                        [
                          { id: 'en', label: 'English' },
                          { id: 'hi', label: 'हिंदी (Hindi)' },
                        ] as const
                      ).map((opt) => {
                        const active = language === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setLanguage(opt.id)}
                            className={`min-h-[48px] px-3 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                              active
                                ? 'bg-[#0D9488] text-white shadow-xs'
                                : 'text-[#475569] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                            }`}
                          >
                            {active && <Check className="w-4 h-4 shrink-0" strokeWidth={2.75} />}
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3. Appearance Theme: Light (Apple Health) | Pure Black Dark | System Auto */}
                  <div className="space-y-2">
                    <span className="text-xs sm:text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-2">
                      <Sun className="w-4 h-4 text-[#0D9488] dark:text-teal-400" />
                      <span>{language === 'hi' ? 'थीम (Appearance)' : 'Appearance Theme'}</span>
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#F2F2F7] dark:bg-[#141416] border border-slate-900/[0.05] dark:border-[#1F1F1F]">
                      {(
                        [
                          { id: 'light', label: 'Light (Apple Health)', icon: Sun },
                          { id: 'dark', label: 'Pure Black Dark', icon: Moon },
                          { id: 'system', label: 'System Auto', icon: Monitor },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const active = themeMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setThemeMode(opt.id as ThemeMode)}
                            className={`min-h-[48px] px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-[#0D9488] text-white shadow-xs'
                                : 'text-[#475569] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4. Voice-Assisted Vitals Input + Reduced Motion Toggles */}
                  <div className="divide-y divide-slate-900/[0.06] dark:divide-[#1F1F1F] border-t border-slate-900/[0.06] dark:border-[#1F1F1F] pt-1">
                    <div className="flex items-center justify-between gap-4 py-3.5">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-2">
                          <Mic className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
                          <span>Voice-Assisted Vitals Input</span>
                        </p>
                        <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                          Speak BP, Sugar or Weight • Optimized for seniors
                        </p>
                        {!speechSupported && (
                          <p className="text-[11px] text-[#94A3B8] dark:text-[#71717A] mt-1">
                            Voice dictation is not supported in this browser; number pad remains available.
                          </p>
                        )}
                      </div>
                      <AppleSwitch
                        checked={voiceInputEnabled}
                        onChange={(v) => {
                          setVoiceInputEnabled(v);
                          showToast(v ? 'Voice-assisted input enabled' : 'Voice-assisted input hidden');
                        }}
                        ariaLabel="Toggle voice-assisted vitals input"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-4 pt-3.5">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-2">
                          <Wind className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
                          <span>Reduced Motion</span>
                        </p>
                        <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                          Minimize animations for calmer viewing
                        </p>
                      </div>
                      <AppleSwitch
                        checked={reducedMotion}
                        onChange={(v) => {
                          setReducedMotion(v);
                          showToast(v ? 'Reduced motion enabled' : 'Standard motion restored');
                        }}
                        ariaLabel="Toggle reduced motion"
                      />
                    </div>
                  </div>
                </section>
              )}

              {/* CARD 2: EMERGENCY SOS & FAMILY ALERTS */}
              {showAlerts && (
                <section className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-5">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                      {language === 'hi' ? 'आपातकालीन SOS और परिवार अलर्ट' : 'Emergency SOS & Family Alerts'}
                    </h2>
                    <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                      One-tap emergency contact, red-zone notifications, and daily check-in reminders
                    </p>
                  </div>

                  {/* Primary Emergency Contact */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-900/[0.06] dark:border-[#1F1F1F]">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#FEE2E2] dark:bg-red-500/15 text-[#EF4444] flex items-center justify-center shrink-0 mt-0.5">
                        <PhoneCall className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                          Primary Emergency Contact
                        </p>
                        <p className="text-xs sm:text-sm font-semibold text-[#475569] dark:text-[#CBD5E1] tabular-nums mt-0.5 truncate">
                          {activeSosContact.phone
                            ? `${activeSosContact.phone}${
                                activeSosContact.name ? ` • ${activeSosContact.name}` : ''
                              }`
                            : 'Not set yet — tap Edit to add a doctor or family number'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowEmergencyEdit(true)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#141416] border border-slate-900/12 dark:border-[#242428] hover:border-[#0D9488] text-xs sm:text-sm font-bold text-[#0E1B2C] dark:text-white cursor-pointer shrink-0 self-start sm:self-center"
                    >
                      Edit
                    </button>
                  </div>

                  {/* Instant Red-Zone Family Alerts */}
                  <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-900/[0.06] dark:border-[#1F1F1F]">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-[#EF4444] shrink-0" />
                        <span>
                          {isManager
                            ? 'Instant Red-Zone Family Alerts'
                            : 'Instant Red-Zone Vitals Alerts'}
                        </span>
                      </p>
                      <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                        Alert family immediately when BP or Sugar hits RED range
                      </p>
                    </div>
                    <AppleSwitch
                      checked={redZoneAlertsEnabled}
                      onChange={(v) => {
                        setRedZoneAlertsEnabled(v);
                        showToast(v ? 'Red-zone alerts enabled' : 'Red-zone alerts paused');
                      }}
                      ariaLabel="Toggle instant red-zone family alerts"
                    />
                  </div>

                  {/* Daily Check-In & Medicine Reminders */}
                  <div className="space-y-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-2">
                          <Bell className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
                          <span>Daily Check-In &amp; Medicine Reminders</span>
                        </p>
                        <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                          Gentle browser &amp; PWA reminders for morning and evening routines
                        </p>
                      </div>

                      {notifPermission === 'granted' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#047857] dark:text-emerald-400 shrink-0">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Enabled ✓</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleRequestNotifications}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E6F7F5] dark:bg-teal-950/60 hover:bg-[#CCFBF1] dark:hover:bg-teal-950 text-[#0D9488] dark:text-teal-300 text-xs font-bold cursor-pointer shrink-0 self-start sm:self-center whitespace-nowrap"
                        >
                          Enable Notifications
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F]">
                        <span className="text-xs font-semibold text-[#475569] dark:text-[#A1A1AA] inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#0D9488]" />
                          <span>Morning Check-In</span>
                        </span>
                        <input
                          type="time"
                          value={reminderMorning}
                          onChange={(e) => {
                            setReminderMorning(e.target.value);
                            showToast('Morning reminder time saved');
                          }}
                          className="bg-transparent dark:bg-transparent border-0 text-xs font-extrabold tabular-nums text-[#0E1B2C] dark:text-white focus:outline-none cursor-pointer"
                        />
                      </label>

                      <label className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F]">
                        <span className="text-xs font-semibold text-[#475569] dark:text-[#A1A1AA] inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#0D9488]" />
                          <span>Evening Check-In</span>
                        </span>
                        <input
                          type="time"
                          value={reminderEvening}
                          onChange={(e) => {
                            setReminderEvening(e.target.value);
                            showToast('Evening reminder time saved');
                          }}
                          className="bg-transparent dark:bg-transparent border-0 text-xs font-extrabold tabular-nums text-[#0E1B2C] dark:text-white focus:outline-none cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Family Invite Code Strip (STRICTLY MANAGER ONLY) */}
                  {isManager && family?.inviteCode && (
                    <div className="rounded-2xl bg-[#E6F7F5]/75 dark:bg-teal-950/35 border border-[#0D9488]/20 dark:border-teal-800/60 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div>
                          <p className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#0F766E] dark:text-teal-400">
                            Family Invite Code
                          </p>
                          <p className="text-2xl font-extrabold font-mono tracking-[0.14em] text-[#0E1B2C] dark:text-white tabular-nums mt-0.5">
                            {family.inviteCode}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowRegenModal(true)}
                          className="text-xs font-bold text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0D9488] dark:hover:text-teal-400 inline-flex items-center gap-1 cursor-pointer py-1"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Regenerate</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2.5 flex-wrap">
                        <button
                          type="button"
                          onClick={handleCopyInviteCode}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#0A0A0A] border border-slate-900/10 dark:border-[#242428] text-xs font-bold text-[#0E1B2C] dark:text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5 text-[#0D9488]" />
                          <span>Copy</span>
                        </button>

                        <a
                          href={whatsappInviteHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Share WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* CARD 3: HEALTH UNITS & LOGGING DEFAULTS */}
              {showUnits && (
                <section className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                      {language === 'hi' ? 'हेल्थ यूनिट्स और लॉगिंग डिफ़ॉल्ट' : 'Health Units & Logging Defaults'}
                    </h2>
                    <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                      Customize measurement units and elder typo-protection when logging vitals
                    </p>
                  </div>

                  <div className="divide-y divide-slate-900/[0.06] dark:divide-[#1F1F1F]">
                    {/* Weight Unit */}
                    <div className="flex items-center justify-between gap-3 py-3.5">
                      <span className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-2">
                        <Scale className="w-4 h-4 text-[#0D9488] dark:text-teal-400" />
                        <span>Weight Unit</span>
                      </span>
                      <div className="inline-flex p-1 rounded-xl bg-[#F2F2F7] dark:bg-[#141416]">
                        {(['kg', 'lbs'] as WeightUnit[]).map((u) => (
                          <button
                            key={u}
                            type="button"
                            onClick={() => {
                              setWeightUnit(u);
                              showToast(`Weight unit set to ${u}`);
                            }}
                            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                              weightUnit === u
                                ? 'bg-[#0D9488] text-white'
                                : 'text-[#64748B] dark:text-[#A1A1AA]'
                            }`}
                          >
                            {u}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Blood Sugar Unit */}
                    <div className="flex items-center justify-between gap-3 py-3.5">
                      <span className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-2">
                        <Activity className="w-4 h-4 text-[#0D9488] dark:text-teal-400" />
                        <span>Blood Sugar Unit</span>
                      </span>
                      <div className="inline-flex p-1 rounded-xl bg-[#F2F2F7] dark:bg-[#141416]">
                        {(['mg/dL', 'mmol/L'] as SugarUnit[]).map((u) => (
                          <button
                            key={u}
                            type="button"
                            onClick={() => {
                              setSugarUnit(u);
                              showToast(`Blood sugar unit set to ${u}`);
                            }}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                              sugarUnit === u
                                ? 'bg-[#0D9488] text-white'
                                : 'text-[#64748B] dark:text-[#A1A1AA]'
                            }`}
                          >
                            {u}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Default Log Tab */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 py-3.5">
                      <div>
                        <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                          Default Log Tab
                        </p>
                        <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                          Opens first when tapping + Log Vitals
                        </p>
                      </div>
                      <div className="inline-flex p-1 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] self-start sm:self-center">
                        {(
                          [
                            { id: 'bp', label: 'Blood Pressure' },
                            { id: 'sugar', label: 'Blood Sugar' },
                            { id: 'weight', label: 'Weight' },
                          ] as Array<{ id: DefaultVitalTab; label: string }>
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setDefaultVitalTab(opt.id);
                              showToast(`Default log tab set to ${opt.label}`);
                            }}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                              defaultVitalTab === opt.id
                                ? 'bg-[#0D9488] text-white'
                                : 'text-[#64748B] dark:text-[#A1A1AA]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Confirm Unusual Readings */}
                    <div className="flex items-center justify-between gap-4 pt-3.5">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                          Confirm Unusual Readings
                        </p>
                        <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                          Prompts a gentle double-check for accidental typos like BP 900/80
                        </p>
                      </div>
                      <AppleSwitch
                        checked={confirmUnusualReadings}
                        onChange={(v) => {
                          setConfirmUnusualReadings(v);
                          showToast(
                            v
                              ? 'Unusual reading safety prompt enabled'
                              : 'Unusual reading safety prompt disabled'
                          );
                        }}
                        ariaLabel="Toggle confirm unusual readings"
                      />
                    </div>
                  </div>
                </section>
              )}

              {/* MORE OPTIONS: COLLAPSIBLE PUSH NOTIFICATIONS & MEMBER ALERTS */}
              {(activeFilter === 'all' || activeFilter === 'alerts') && (
                <section className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setShowMoreOptions((prev) => !prev)}
                    aria-expanded={showMoreOptions || activeFilter === 'alerts'}
                    className="w-full min-h-[56px] px-5 py-3.5 rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] hover:border-[#0D9488]/60 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400 flex items-center justify-center shrink-0">
                        <Bell className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm sm:text-base font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                          {language === 'hi' ? 'अतिरिक्त विकल्प' : 'More Options'}
                        </p>
                        <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] truncate">
                          Push notifications, daily reminders &amp; per-member alert controls
                        </p>
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-[#64748B] dark:text-[#A1A1AA] shrink-0 transition-transform ${
                        showMoreOptions || activeFilter === 'alerts' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {(showMoreOptions || activeFilter === 'alerts') && (
                    <NotificationSettingsCard onToast={showToast} />
                  )}
                </section>
              )}
            </div>
          )}

          {/* ==============================================================
              RIGHT COLUMN (42% -> 5/12): PRO Plan, Install App, Account & Privacy
             ============================================================== */}
          {(showPlan || showAccount) && (
            <div className={isFilteredSingle ? 'space-y-5' : 'lg:col-span-5 space-y-5'}>
              {/* CARD 1: pehleCURE PRO PLAN & BILLING */}
              {showPlan && (
                <section
                  className={`rounded-[20px] bg-white dark:bg-[#0A0A0A] border p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4 ${
                    premiumStatus.isPremium
                      ? 'border-orange-300/70 dark:border-orange-500/40'
                      : 'border-slate-900/[0.07] dark:border-[#1F1F1F]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-[#FFF7ED] dark:bg-orange-950/50 text-[#FF6B2B] flex items-center justify-center shrink-0">
                      <Crown className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                        {premiumStatus.isPremium ? 'pehleCURE PRO Active' : 'pehleCURE PRO'}
                      </h2>
                      {premiumStatus.isPremium ? (
                        <p className="text-xs font-bold text-[#047857] dark:text-emerald-400 mt-0.5 tabular-nums">
                          {isManager
                            ? `Full Family Unlocked · Valid till ${validUntilLabel}${
                                daysRemaining !== null ? ` (${daysRemaining}d left)` : ''
                              }`
                            : `Covered under ${family?.name || 'your family'}'s pehleCURE PRO Plan`}
                        </p>
                      ) : (
                        <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                          {isManager
                            ? 'Unlock unlimited vitals & clinical reports for your whole family'
                            : 'Ask your Family Manager to unlock PRO for unlimited family tracking'}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* PRO Active Benefits */}
                  {premiumStatus.isPremium ? (
                    <>
                      <ul className="space-y-2 text-xs sm:text-sm font-semibold text-[#334155] dark:text-[#CBD5E1]">
                        {[
                          'Unlimited Vitals & All Family Members',
                          '1-Click Clinical PDF & Rx Exports',
                          'Live Red-Zone Family Alerts',
                        ].map((benefit) => (
                          <li key={benefit} className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                            <span>{benefit}</span>
                          </li>
                        ))}
                      </ul>

                      {isManager && (
                        <button
                          type="button"
                          onClick={() => setShowBillingModal(true)}
                          className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#141416] hover:border-[#FF6B2B]/60 border border-slate-900/[0.08] dark:border-[#242428] text-xs sm:text-sm font-bold text-[#0E1B2C] dark:text-white inline-flex items-center justify-between transition-colors cursor-pointer"
                        >
                          <span>Manage Plan &amp; Billing</span>
                          <ArrowRight className="w-4 h-4 text-[#FF6B2B]" />
                        </button>
                      )}
                    </>
                  ) : isManager ? (
                    /* Free Tier — Manager Upgrade Flow */
                    <div className="space-y-3.5">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                          <span className="text-[#475569] dark:text-[#A1A1AA]">
                            {freeUsedCapped} / {premiumStatus.freeLimit || 5} Free Readings Used
                          </span>
                          <span className="text-[#0D9488] dark:text-teal-400">{freePct}%</span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-[#E5E5EA] dark:bg-[#1C1C1E] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#FF6B2B] transition-all"
                            style={{ width: `${freePct}%` }}
                          />
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-[#FFF7ED] dark:bg-orange-950/25 border border-[#FF6B2B]/20 flex items-baseline justify-between gap-2 flex-wrap tabular-nums">
                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl sm:text-3xl font-extrabold text-[#0E1B2C] dark:text-white">
                            ₹{(premiumStatus.price.amount / 100).toFixed(0)}
                          </span>
                          <span className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA] line-through">
                            ₹{(premiumStatus.price.regular / 100).toFixed(0)}/mo
                          </span>
                        </div>
                        <span className="text-xs font-bold text-[#047857] dark:text-emerald-400">
                          6 months · Full family
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={paying}
                        onClick={handlePay}
                        className="w-full min-h-[50px] rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm shadow-[#FF6B2B]/25 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {paying
                            ? 'Opening UPI Checkout...'
                            : `Upgrade with UPI — ₹${(premiumStatus.price.amount / 100).toFixed(0)}`}
                        </span>
                      </button>
                    </div>
                  ) : (
                    /* Free Tier — Normal Member Read-Only Status */
                    <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] text-xs font-medium text-[#475569] dark:text-[#A1A1AA]">
                      Billing and plan upgrades are managed by your Family Manager.
                    </div>
                  )}
                </section>
              )}

              {/* CARD 2: INSTALL MOBILE APP & DEVICE */}
              {showPlan && (
                <section className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400 flex items-center justify-center shrink-0">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                        Install Mobile App &amp; Device
                      </h2>
                      <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                        Use pehleCURE like a native app on your phone
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleInstallPwaClick}
                      className={`min-h-[48px] px-3.5 py-2.5 rounded-xl text-xs sm:text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        isInstalled
                          ? 'bg-[#DCFCE7] dark:bg-emerald-950/50 text-[#047857] dark:text-emerald-300 border border-emerald-500/25'
                          : 'bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-2xs'
                      }`}
                    >
                      {isInstalled ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>Installed on Device ✓</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-4 h-4 shrink-0" />
                          <span>Install Web App (PWA)</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadApk}
                      className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#141416] border border-slate-900/12 dark:border-[#242428] hover:border-[#0D9488] text-[#0E1B2C] dark:text-[#F8FAFC] text-xs sm:text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Smartphone className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
                      <span>Download Android APK</span>
                    </button>
                  </div>

                  <div className="pt-3 border-t border-slate-900/[0.06] dark:border-[#1F1F1F] space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]">
                          App Version
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
                          v{appVersion}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCheckForUpdate}
                        disabled={updateStatus === 'checking' || updateStatus === 'updating'}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F2F2F7] dark:bg-[#141416] border border-slate-900/[0.08] dark:border-[#242428] hover:border-[#0D9488] text-[#0D9488] dark:text-teal-400 font-bold transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 shrink-0 ${
                            updateStatus === 'checking' || updateStatus === 'updating'
                              ? 'animate-spin'
                              : ''
                          }`}
                        />
                        <span>
                          {updateStatus === 'checking'
                            ? 'Checking...'
                            : updateStatus === 'updating'
                            ? 'Updating app...'
                            : updateStatus === 'up-to-date'
                            ? "You're on the latest version ✓"
                            : 'Check for Update'}
                        </span>
                      </button>
                    </div>
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={handleClearLocalCache}
                        className="font-semibold text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0D9488] dark:hover:text-teal-400 hover:underline cursor-pointer"
                      >
                        Clear Local Cache
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {/* CARD 3: ACCOUNT, DATA & PRIVACY */}
              {showAccount && (
                <section className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
                  <h2 className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                    Account, Data &amp; Privacy
                  </h2>

                  {/* Top Identity Row */}
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-900/[0.06] dark:border-[#1F1F1F]">
                    <div className="flex items-center gap-3 min-w-0">
                      <MemberAvatar member={selfMember || { name: user?.name }} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm sm:text-base font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] truncate">
                          {user?.name}
                        </p>
                        <p className="text-xs font-mono text-[#64748B] dark:text-[#A1A1AA] truncate">
                          {user?.email}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(profileEditRoute)}
                      className="text-xs font-bold text-[#0D9488] dark:text-teal-400 hover:underline shrink-0 cursor-pointer py-1"
                    >
                      Edit Profile
                    </button>
                  </div>

                  {/* Hairline-Separated Apple-Style Navigation Rows */}
                  <div className="divide-y divide-slate-900/[0.06] dark:divide-[#1F1F1F]">
                    <button
                      type="button"
                      onClick={() =>
                        navigate('/forgot-password', { state: { email: user?.email || '' } })
                      }
                      className="w-full min-h-[52px] py-3 flex items-center justify-between gap-3 text-left hover:text-[#0D9488] dark:hover:text-teal-400 transition-colors cursor-pointer group"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <KeyRound className="w-4.5 h-4.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
                        <span className="text-sm font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] group-hover:text-[#0D9488] dark:group-hover:text-teal-400 truncate">
                          Reset / Change Password (6-Digit Email OTP)
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowExportModal(true)}
                      className="w-full min-h-[52px] py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <FileText className="w-4.5 h-4.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
                        <span className="text-sm font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] group-hover:text-[#0D9488] dark:group-hover:text-teal-400 truncate">
                          Export My Health Data (JSON / Vitals PDF)
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowLegalModal(true)}
                      className="w-full min-h-[52px] py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Shield className="w-4.5 h-4.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
                        <span className="text-sm font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] group-hover:text-[#0D9488] dark:group-hover:text-teal-400 truncate">
                          Privacy Policy, Terms &amp; Medical Disclaimer
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowHelpModal(true)}
                      className="w-full min-h-[52px] py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <HelpCircle className="w-4.5 h-4.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
                        <span className="text-sm font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] group-hover:text-[#0D9488] dark:group-hover:text-teal-400 truncate">
                          Help &amp; Support
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                    </button>
                  </div>

                  {/* Subtle Medical Tracking Disclaimer Footer */}
                  <p className="text-[11px] text-[#64748B] dark:text-[#71717A] leading-relaxed">
                    pehleCURE is for tracking and awareness only. Not medical advice.
                  </p>

                  {/* Bottom Danger & Session Row */}
                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-900/[0.06] dark:border-[#1F1F1F]">
                    <button
                      type="button"
                      onClick={() => setShowLogoutModal(true)}
                      className="min-h-[48px] px-5 py-2 rounded-xl bg-[#FEE2E2]/70 hover:bg-[#FEE2E2] dark:bg-red-500/10 dark:hover:bg-red-500/20 border border-[#EF4444]/25 text-[#B91C1C] dark:text-red-300 text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{language === 'hi' ? 'लॉग आउट' : 'Log Out'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowDeleteModal(true)}
                      className="min-h-[44px] px-3 py-2 text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA] hover:text-[#DC2626] dark:hover:text-red-400 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Account</span>
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </main>

      {/* ================================================================
          ALL SETTINGS MODALS & SHEETS
         ================================================================ */}
      <EmergencyContactEditModal
        isOpen={showEmergencyEdit}
        initialName={activeSosContact.name}
        initialPhone={activeSosContact.phone}
        initialRelation={activeSosContact.relation}
        onClose={() => setShowEmergencyEdit(false)}
        onSave={handleSaveEmergencyContact}
      />

      <RegenerateInviteModal
        isOpen={showRegenModal}
        currentCode={family?.inviteCode || ''}
        regenerating={regeneratingCode}
        onClose={() => setShowRegenModal(false)}
        onConfirm={handleRegenerateInvite}
      />

      <BillingHistoryModal
        isOpen={showBillingModal}
        familyName={family?.name || 'Your Family'}
        premiumUntil={premiumStatus.premiumUntil}
        lastPayment={premiumStatus.lastPayment}
        onClose={() => setShowBillingModal(false)}
      />

      <InstallGuideModal
        isOpen={showInstallGuide}
        isIOS={isIOS}
        onClose={() => setShowInstallGuide(false)}
      />

      <ExportDataModal
        isOpen={showExportModal}
        isManager={isManager}
        exportingJson={exportingJson}
        onClose={() => setShowExportModal(false)}
        onDownloadJson={handleDownloadJson}
        onOpenDoctorPdf={handleOpenDoctorPdf}
      />

      <LegalPolicyModal
        isOpen={showLegalModal}
        onClose={() => setShowLegalModal(false)}
      />

      <HelpSupportModal
        isOpen={showHelpModal}
        userEmail={user?.email || ''}
        onClose={() => setShowHelpModal(false)}
      />

      <LogoutConfirmModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={handleConfirmLogout}
      />

      <DeleteAccountModal
        isOpen={showDeleteModal}
        isManager={isManager}
        otherMembersCount={Math.max(0, members.length - 1)}
        requiresPassword={user?.hasPassword !== false}
        onClose={() => setShowDeleteModal(false)}
        onGoToFamilyHub={() => navigate('/family')}
        onConfirmDelete={handleConfirmDeleteAccount}
      />

      {showDoctorReport && selfMember && (
        <ShareDoctorReport
          member={selfMember}
          readings={reportReadings}
          medicines={reportMedicines}
          onClose={() => setShowDoctorReport(false)}
        />
      )}
    </div>
  );
};
