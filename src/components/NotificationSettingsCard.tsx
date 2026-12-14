import {
  Bell,
  BellOff,
  CalendarClock,
  Check,
  ChevronDown,
  Crown,
  Loader2,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Utensils,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  DevicePushState,
  getCurrentDeviceSubscriptionState,
  subscribeThisDevice,
  unsubscribeThisDevice,
} from '../utils/pushClient';
import { MemberAvatar } from './MemberAvatar';
import { isDemoUser } from './OnboardingModal';

interface NotificationSettingsCardProps {
  onToast?: (message: string) => void;
}

const DEFAULT_THRESHOLDS: api.NotificationThresholds = {
  bpLowSystolic: 90,
  bpLowDiastolic: 60,
  bpHighSystolic: 140,
  bpHighDiastolic: 90,
  sugarLow: 70,
  sugarHigh: 200,
};

const BREAKFAST_TIME_OPTIONS = [
  { value: 7.5, label: '7:30 AM' },
  { value: 8, label: '8:00 AM' },
  { value: 8.5, label: '8:30 AM' },
  { value: 9, label: '9:00 AM' },
];

const ROUTINE_TIME_OPTIONS = [
  { value: 8.5, label: '8:30 AM' },
  { value: 13, label: '1:00 PM' },
  { value: 20, label: '8:00 PM' },
];

interface MiniSwitchProps {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  size?: 'md' | 'sm';
}

const MiniSwitch: React.FC<MiniSwitchProps> = ({
  checked,
  disabled = false,
  onChange,
  ariaLabel,
  size = 'md',
}) => {
  const isSmall = size === 'sm';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`relative inline-flex shrink-0 items-center rounded-full p-0.5 transition-colors ${
        isSmall ? 'h-6 w-11' : 'h-7 w-12'
      } ${
        checked ? 'bg-[#0D9488]' : 'bg-[#CBD5E1] dark:bg-[#2A2A2E]'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span
        className={`inline-block rounded-full bg-white shadow-xs transition-transform ${
          isSmall
            ? `h-5 w-5 ${checked ? 'translate-x-5' : 'translate-x-0'}`
            : `h-6 w-6 ${checked ? 'translate-x-5' : 'translate-x-0'}`
        }`}
      />
    </button>
  );
};

export const NotificationSettingsCard: React.FC<NotificationSettingsCardProps> = ({ onToast }) => {
  const { user, members: authMembers, currentMember, isManager } = useAuth();
  const isDemo = useMemo(() => isDemoUser(user), [user]);

  const [deviceState, setDeviceState] = useState<DevicePushState>('unsubscribed');
  const [serverConfigured, setServerConfigured] = useState<boolean>(true);
  const [activeDeviceCount, setActiveDeviceCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(!isDemo);
  const [togglingDevice, setTogglingDevice] = useState<boolean>(false);
  const [sendingTest, setSendingTest] = useState<boolean>(false);
  const [savedBadge, setSavedBadge] = useState<boolean>(false);
  const [showThresholds, setShowThresholds] = useState<boolean>(false);
  const [savingThresholds, setSavingThresholds] = useState<boolean>(false);
  const [thresholdError, setThresholdError] = useState<string | null>(null);

  const savedTimerRef = useRef<number | null>(null);

  const [apiMembers, setApiMembers] = useState<api.NotificationMemberSummary[]>([]);
  const [prefs, setPrefs] = useState<api.NotificationPreferencesData>({
    enabled: true,
    breakfastEnabled: true,
    breakfastHourIST: 8,
    routineEnabled: true,
    routineHourIST: 8.5,
    appointmentEnabled: true,
    planExpiryEnabled: true,
    memberRules: [],
    thresholds: { ...DEFAULT_THRESHOLDS },
  });

  const [thresholdDraft, setThresholdDraft] = useState<api.NotificationThresholds>({
    ...DEFAULT_THRESHOLDS,
  });

  const flashSaved = useCallback(() => {
    setSavedBadge(true);
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setSavedBadge(false), 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    };
  }, []);

  // Build visible member list strictly matching user role
  const visibleMembers = useMemo<api.NotificationMemberSummary[]>(() => {
    if (apiMembers.length > 0) {
      return isManager
        ? apiMembers
        : apiMembers.filter((m) => m.id === user?.memberId).slice(0, 1);
    }
    const source = isManager
      ? authMembers
      : authMembers.filter((m) => m.id === (user?.memberId || currentMember?.id)).slice(0, 1);
    return source.map((m) => ({
      id: m.id,
      name: m.name,
      relation: m.relation || 'Family Member',
      gender: m.gender,
      dob: m.dob,
      avatarUrl: m.avatarUrl,
      hasLogin: m.hasLogin,
    }));
  }, [apiMembers, authMembers, currentMember?.id, isManager, user?.memberId]);

  // Initial load: check browser subscription state & fetch saved preferences (read-only, never prompts permission)
  useEffect(() => {
    let active = true;

    const load = async () => {
      const currentState = await getCurrentDeviceSubscriptionState();
      if (!active) return;
      setDeviceState(currentState);

      if (isDemo || !user) {
        setLoading(false);
        return;
      }

      try {
        const res = await api.getNotificationPreferences();
        if (!active) return;
        setServerConfigured(res.configured);
        setActiveDeviceCount(res.activeDeviceCount || 0);
        if (Array.isArray(res.members)) {
          setApiMembers(res.members);
        }
        if (res.preferences) {
          setPrefs(res.preferences);
          setThresholdDraft({ ...DEFAULT_THRESHOLDS, ...res.preferences.thresholds });
        }
      } catch {
        // Keep safe defaults if offline
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [isDemo, user?.id]);

  // Persist preference updates optimistically with rollback on failure
  const persistPreferences = useCallback(
    async (
      nextPrefs: api.NotificationPreferencesData,
      patch: Partial<api.NotificationPreferencesData>
    ) => {
      if (isDemo) return;
      const previous = prefs;
      setPrefs(nextPrefs);
      try {
        const res = await api.updateNotificationPreferences(patch);
        if (res?.preferences) {
          setPrefs(res.preferences);
        }
        flashSaved();
      } catch (err: any) {
        setPrefs(previous);
        onToast?.(err?.message || 'Could not save notification preference. Please try again.');
      }
    },
    [flashSaved, isDemo, onToast, prefs]
  );

  const handleToggleDevicePush = async (nextOn: boolean) => {
    if (isDemo || togglingDevice) return;
    setTogglingDevice(true);
    try {
      if (nextOn) {
        const result = await subscribeThisDevice();
        setDeviceState(result.state);
        if (result.ok) {
          if (typeof result.activeDeviceCount === 'number') {
            setActiveDeviceCount(result.activeDeviceCount);
          }
          if (!prefs.enabled) {
            await persistPreferences({ ...prefs, enabled: true }, { enabled: true });
          } else {
            flashSaved();
          }
          onToast?.('Push alerts enabled on this device');
        } else {
          if (result.reason === 'not-configured') {
            setServerConfigured(false);
          }
          onToast?.(result.message || 'Could not enable push alerts on this device');
        }
      } else {
        const result = await unsubscribeThisDevice();
        const refreshedState = await getCurrentDeviceSubscriptionState();
        setDeviceState(refreshedState);
        if (typeof result.activeDeviceCount === 'number') {
          setActiveDeviceCount(result.activeDeviceCount);
        }
        onToast?.('Push alerts paused on this device');
      }
    } finally {
      setTogglingDevice(false);
    }
  };

  const handleSendTest = async () => {
    if (isDemo || sendingTest) return;
    setSendingTest(true);
    try {
      await api.sendTestNotification();
      onToast?.('Test alert sent — check your notification tray');
    } catch (err: any) {
      onToast?.(err?.message || 'Could not send test alert right now');
    } finally {
      setSendingTest(false);
    }
  };

  const getRuleForMember = useCallback(
    (memberId: string): api.NotificationMemberRule => {
      const existing = prefs.memberRules.find((r) => r.memberId === memberId);
      return (
        existing || {
          memberId,
          bpAlert: isManager,
          sugarAlert: true,
        }
      );
    },
    [isManager, prefs.memberRules]
  );

  const handleToggleMemberRule = (
    memberId: string,
    field: 'bpAlert' | 'sugarAlert',
    value: boolean
  ) => {
    if (isDemo) return;
    const nextRules: api.NotificationMemberRule[] = visibleMembers.map((m) => {
      const current = getRuleForMember(m.id);
      if (m.id !== memberId) {
        return {
          memberId: m.id,
          bpAlert: isManager ? current.bpAlert : false,
          sugarAlert: current.sugarAlert,
        };
      }
      return {
        memberId: m.id,
        bpAlert: isManager ? (field === 'bpAlert' ? value : current.bpAlert) : false,
        sugarAlert: field === 'sugarAlert' ? value : current.sugarAlert,
      };
    });

    void persistPreferences(
      { ...prefs, memberRules: nextRules },
      { memberRules: nextRules }
    );
  };

  const handleSaveThresholds = async () => {
    if (isDemo || !isManager) return;
    setThresholdError(null);

    if (thresholdDraft.bpLowSystolic >= thresholdDraft.bpHighSystolic) {
      setThresholdError('Low Systolic BP must be lower than High Systolic BP.');
      return;
    }
    if (thresholdDraft.bpLowDiastolic >= thresholdDraft.bpHighDiastolic) {
      setThresholdError('Low Diastolic BP must be lower than High Diastolic BP.');
      return;
    }
    if (thresholdDraft.sugarLow >= thresholdDraft.sugarHigh) {
      setThresholdError('Low Sugar must be lower than High Sugar.');
      return;
    }

    setSavingThresholds(true);
    try {
      const res = await api.updateNotificationPreferences({ thresholds: thresholdDraft });
      if (res?.preferences) {
        setPrefs(res.preferences);
        setThresholdDraft({ ...DEFAULT_THRESHOLDS, ...res.preferences.thresholds });
      }
      flashSaved();
      onToast?.('Alert thresholds updated');
    } catch (err: any) {
      setThresholdError(err?.message || 'Could not save alert thresholds');
    } finally {
      setSavingThresholds(false);
    }
  };

  const handleResetThresholds = async () => {
    if (isDemo || !isManager) return;
    setThresholdError(null);
    setThresholdDraft({ ...DEFAULT_THRESHOLDS });
    setSavingThresholds(true);
    try {
      const res = await api.updateNotificationPreferences({
        thresholds: { ...DEFAULT_THRESHOLDS },
      });
      if (res?.preferences) {
        setPrefs(res.preferences);
      }
      flashSaved();
      onToast?.('Alert thresholds reset to clinical defaults');
    } catch (err: any) {
      setThresholdError(err?.message || 'Could not reset thresholds');
    } finally {
      setSavingThresholds(false);
    }
  };

  // Status badge computation
  const statusBadge = useMemo(() => {
    if (isDemo) {
      return {
        label: 'Preview',
        cls: 'bg-slate-100 dark:bg-[#1A1A1D] text-[#64748B] dark:text-[#A1A1AA]',
      };
    }
    if (deviceState === 'denied') {
      return {
        label: 'Blocked',
        cls: 'bg-red-50 dark:bg-red-950/50 text-[#DC2626] dark:text-red-400',
      };
    }
    if (deviceState === 'subscribed' && prefs.enabled) {
      return {
        label: 'Active',
        cls: 'bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300',
      };
    }
    return {
      label: 'Paused',
      cls: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300',
    };
  }, [deviceState, isDemo, prefs.enabled]);

  // Ensure dropdown options always include currently saved value
  const breakfastValue = BREAKFAST_TIME_OPTIONS.some((o) => o.value === prefs.breakfastHourIST)
    ? prefs.breakfastHourIST
    : 8;
  const routineValue = ROUTINE_TIME_OPTIONS.some((o) => o.value === prefs.routineHourIST)
    ? prefs.routineHourIST
    : 8.5;

  return (
    <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200/80 dark:border-[#1F1F1F] rounded-[20px] p-4 sm:p-5 shadow-xs space-y-4">
      {/* 1. Card Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400 flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading leading-snug">
              Notifications &amp; Member Alerts
            </h3>
            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
              Real-time family vital alerts &amp; daily IST wellness reminders
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${statusBadge.cls}`}
        >
          {statusBadge.label}
        </span>
      </div>

      {/* Demo Mode Read-Only Banner */}
      {isDemo && (
        <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#141416] border border-slate-200/80 dark:border-[#242428] px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-[#475569] dark:text-[#CBD5E1]">
          <Sparkles className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
          <span>Sign in to enable real push alerts on your device.</span>
        </div>
      )}

      {/* 2. Device Master Row */}
      <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#111111] border border-slate-200/70 dark:border-[#222222] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
              Push Alerts on This Device
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
              {deviceState === 'subscribed'
                ? activeDeviceCount > 1
                  ? `Receiving native alerts · ${activeDeviceCount} active devices`
                  : 'Receiving native alerts even when the app is closed'
                : 'Instant lock-screen alerts on phone & desktop'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isDemo && deviceState === 'subscribed' && serverConfigured && (
              <button
                type="button"
                onClick={handleSendTest}
                disabled={sendingTest}
                className="min-h-[36px] px-3 py-1.5 rounded-full bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#2C2C30] hover:border-[#0D9488] text-[11px] font-bold text-[#0D9488] dark:text-teal-400 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {sendingTest ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3 h-3" />
                )}
                <span>Test Alert</span>
              </button>
            )}

            <MiniSwitch
              checked={deviceState === 'subscribed'}
              disabled={
                isDemo ||
                togglingDevice ||
                deviceState === 'unsupported' ||
                deviceState === 'ios-needs-install'
              }
              onChange={handleToggleDevicePush}
              ariaLabel="Toggle push alerts on this device"
            />
          </div>
        </div>

        {/* Contextual Device Guidance */}
        {!isDemo && deviceState === 'ios-needs-install' && (
          <div className="flex items-start gap-2 pt-2 border-t border-slate-200/70 dark:border-[#222222] text-xs text-[#475569] dark:text-[#A1A1AA]">
            <Smartphone className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0 mt-0.5" />
            <span>
              On iPhone/iPad, tap <strong className="text-[#0E1B2C] dark:text-white">Share → Add to Home Screen</strong> first, then open pehleCURE from your home screen to turn on push alerts.
            </span>
          </div>
        )}

        {!isDemo && deviceState === 'denied' && (
          <div className="flex items-start gap-2 pt-2 border-t border-slate-200/70 dark:border-[#222222] text-xs text-[#B91C1C] dark:text-red-400">
            <BellOff className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Notifications are blocked for this site. Open your browser&apos;s site permissions and allow Notifications, then toggle this switch back on.
            </span>
          </div>
        )}

        {!isDemo && deviceState === 'unsupported' && (
          <p className="pt-2 border-t border-slate-200/70 dark:border-[#222222] text-xs text-[#64748B] dark:text-[#A1A1AA]">
            This browser does not support Web Push notifications. Try Chrome, Edge, or Safari on an installed PWA.
          </p>
        )}

        {!isDemo && !serverConfigured && (
          <p className="pt-2 border-t border-slate-200/70 dark:border-[#222222] text-xs text-amber-700 dark:text-amber-300">
            Push delivery keys are pending server setup. Your reminder &amp; member preferences below are still saved.
          </p>
        )}
      </div>

      {/* 3. Daily & Plan Reminders */}
      <div className="divide-y divide-slate-200/70 dark:divide-[#1F1F1F]">
        {/* Healthy Breakfast Ideas */}
        <div className="py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-2">
              <Utensils className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
              <span className="truncate">Healthy Breakfast Ideas</span>
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
              Low-GI, heart-friendly Indian morning tip (IST)
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <select
              aria-label="Healthy breakfast reminder time"
              disabled={isDemo || loading || !prefs.breakfastEnabled}
              value={breakfastValue}
              onChange={(e) => {
                const val = Number(e.target.value);
                void persistPreferences(
                  { ...prefs, breakfastHourIST: val },
                  { breakfastHourIST: val }
                );
              }}
              className="min-h-[36px] px-2.5 py-1 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] border border-slate-200/80 dark:border-[#26262A] text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums focus:outline-none focus:border-[#0D9488] disabled:opacity-45 cursor-pointer"
            >
              {BREAKFAST_TIME_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <MiniSwitch
              size="sm"
              checked={prefs.breakfastEnabled}
              disabled={isDemo || loading}
              onChange={(v) =>
                void persistPreferences(
                  { ...prefs, breakfastEnabled: v },
                  { breakfastEnabled: v }
                )
              }
              ariaLabel="Toggle healthy breakfast ideas"
            />
          </div>
        </div>

        {/* Daily Routine Vitals Check */}
        <div className="py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
              <span className="truncate">Daily Routine Vitals Check</span>
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
              Skipped automatically if already logged today
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <select
              aria-label="Daily routine vitals reminder time"
              disabled={isDemo || loading || !prefs.routineEnabled}
              value={routineValue}
              onChange={(e) => {
                const val = Number(e.target.value);
                void persistPreferences(
                  { ...prefs, routineHourIST: val },
                  { routineHourIST: val }
                );
              }}
              className="min-h-[36px] px-2.5 py-1 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] border border-slate-200/80 dark:border-[#26262A] text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums focus:outline-none focus:border-[#0D9488] disabled:opacity-45 cursor-pointer"
            >
              {ROUTINE_TIME_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <MiniSwitch
              size="sm"
              checked={prefs.routineEnabled}
              disabled={isDemo || loading}
              onChange={(v) =>
                void persistPreferences(
                  { ...prefs, routineEnabled: v },
                  { routineEnabled: v }
                )
              }
              ariaLabel="Toggle daily routine vitals check"
            />
          </div>
        </div>

        {/* Doctor Appointment Reminders */}
        <div className="py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
              <span className="truncate">Doctor Appointment Reminders</span>
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
              Gentle heads-up 24 hours before scheduled visits
            </p>
          </div>
          <MiniSwitch
            size="sm"
            checked={prefs.appointmentEnabled}
            disabled={isDemo || loading}
            onChange={(v) =>
              void persistPreferences(
                { ...prefs, appointmentEnabled: v },
                { appointmentEnabled: v }
              )
            }
            ariaLabel="Toggle doctor appointment reminders"
          />
        </div>

        {/* Plan Renewal Alerts (STRICTLY MANAGER ONLY) */}
        {isManager && (
          <div className="py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#FF6B2B] shrink-0" />
                <span className="truncate">Plan Renewal Alerts</span>
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                15, 7, 3 &amp; 1 day before PRO expiry
              </p>
            </div>
            <MiniSwitch
              size="sm"
              checked={prefs.planExpiryEnabled}
              disabled={isDemo || loading}
              onChange={(v) =>
                void persistPreferences(
                  { ...prefs, planExpiryEnabled: v },
                  { planExpiryEnabled: v }
                )
              }
              ariaLabel="Toggle PRO plan renewal alerts"
            />
          </div>
        )}
      </div>

      {/* 4. Dedicated Inner Card: Member Alert Controls */}
      <div className="mt-4 rounded-2xl bg-slate-50/80 dark:bg-[#111111] border border-slate-200/70 dark:border-[#222222] p-3.5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="text-sm font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC]">
              Enable / Disable Alerts by Member
            </h4>
            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
              {isManager
                ? 'Choose which family members send instant BP or Sugar alerts'
                : 'Blood Sugar alerts for your profile (BP alerts go to Family Manager)'}
            </p>
          </div>

          {savedBadge && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F7F5] dark:bg-teal-950/70 text-[#0D9488] dark:text-teal-300 text-[11px] font-bold shrink-0">
              <Check className="w-3 h-3" strokeWidth={3} />
              <span>Saved</span>
            </span>
          )}
        </div>

        {loading ? (
          <div className="py-4 flex items-center justify-center gap-2 text-xs text-[#64748B] dark:text-[#A1A1AA]">
            <Loader2 className="w-4 h-4 animate-spin text-[#0D9488]" />
            <span>Loading family alert controls...</span>
          </div>
        ) : visibleMembers.length === 0 ? (
          <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] py-2">
            Add a family member to customize individual vital alerts.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/70 dark:divide-[#222222]">
            {visibleMembers.map((member) => {
              const rule = getRuleForMember(member.id);
              return (
                <div
                  key={member.id}
                  className="py-2.5 first:pt-1 last:pb-0.5 flex items-center justify-between gap-2.5"
                >
                  {/* Left: Avatar + Truncated Name + Relation */}
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <MemberAvatar member={member} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] truncate">
                        {member.name}
                      </p>
                      <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] truncate">
                        {member.relation}
                      </p>
                    </div>
                  </div>

                  {/* Right: Role-aware labeled toggles (44px touch targets) */}
                  {isManager ? (
                    <div className="flex items-center gap-3 shrink-0">
                      <label className="min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer select-none">
                        <span className="text-[10px] font-bold uppercase tracking-wide text-[#64748B] dark:text-[#A1A1AA]">
                          BP
                        </span>
                        <MiniSwitch
                          size="sm"
                          checked={rule.bpAlert}
                          disabled={isDemo}
                          onChange={(v) => handleToggleMemberRule(member.id, 'bpAlert', v)}
                          ariaLabel={`Toggle Blood Pressure alerts for ${member.name}`}
                        />
                      </label>

                      <label className="min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer select-none">
                        <span className="text-[10px] font-bold uppercase tracking-wide text-[#64748B] dark:text-[#A1A1AA]">
                          Sugar
                        </span>
                        <MiniSwitch
                          size="sm"
                          checked={rule.sugarAlert}
                          disabled={isDemo}
                          onChange={(v) => handleToggleMemberRule(member.id, 'sugarAlert', v)}
                          ariaLabel={`Toggle Blood Sugar alerts for ${member.name}`}
                        />
                      </label>
                    </div>
                  ) : (
                    <label className="min-h-[44px] flex items-center gap-2.5 shrink-0 cursor-pointer select-none">
                      <span className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] whitespace-nowrap">
                        Blood Sugar Alerts
                      </span>
                      <MiniSwitch
                        size="sm"
                        checked={rule.sugarAlert}
                        disabled={isDemo}
                        onChange={(v) => handleToggleMemberRule(member.id, 'sugarAlert', v)}
                        ariaLabel="Toggle Blood Sugar alerts"
                      />
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Collapsible Alert Thresholds (Advanced — Manager Only) */}
      {isManager && (
        <div className="border-t border-slate-200/70 dark:border-[#1F1F1F] pt-3">
          <button
            type="button"
            onClick={() => setShowThresholds((prev) => !prev)}
            className="w-full min-h-[44px] flex items-center justify-between gap-2 text-left cursor-pointer group"
            aria-expanded={showThresholds}
          >
            <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#475569] dark:text-[#CBD5E1] group-hover:text-[#0D9488] dark:group-hover:text-teal-400 transition-colors">
              <SlidersHorizontal className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
              <span>Alert Thresholds (Advanced)</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#64748B] dark:text-[#A1A1AA] transition-transform ${
                showThresholds ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showThresholds && (
            <div className="mt-3 space-y-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#111111] border border-slate-200/70 dark:border-[#222222] p-3.5">
              <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA]">
                Alerts fire when a logged vital falls below the Low limit or meets/exceeds the High limit.
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                    BP Low (Sys / Dia)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={50}
                      max={130}
                      disabled={isDemo}
                      value={thresholdDraft.bpLowSystolic}
                      onChange={(e) =>
                        setThresholdDraft((p) => ({
                          ...p,
                          bpLowSystolic: Number(e.target.value) || 0,
                        }))
                      }
                      aria-label="Low Systolic BP threshold"
                      className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#2A2A2E] text-xs font-bold tabular-nums text-[#0E1B2C] dark:text-white focus:outline-none focus:border-[#0D9488]"
                    />
                    <span className="text-xs text-[#94A3B8]">/</span>
                    <input
                      type="number"
                      min={30}
                      max={90}
                      disabled={isDemo}
                      value={thresholdDraft.bpLowDiastolic}
                      onChange={(e) =>
                        setThresholdDraft((p) => ({
                          ...p,
                          bpLowDiastolic: Number(e.target.value) || 0,
                        }))
                      }
                      aria-label="Low Diastolic BP threshold"
                      className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#2A2A2E] text-xs font-bold tabular-nums text-[#0E1B2C] dark:text-white focus:outline-none focus:border-[#0D9488]"
                    />
                  </div>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                    BP High (Sys / Dia)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={110}
                      max={220}
                      disabled={isDemo}
                      value={thresholdDraft.bpHighSystolic}
                      onChange={(e) =>
                        setThresholdDraft((p) => ({
                          ...p,
                          bpHighSystolic: Number(e.target.value) || 0,
                        }))
                      }
                      aria-label="High Systolic BP threshold"
                      className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#2A2A2E] text-xs font-bold tabular-nums text-[#0E1B2C] dark:text-white focus:outline-none focus:border-[#0D9488]"
                    />
                    <span className="text-xs text-[#94A3B8]">/</span>
                    <input
                      type="number"
                      min={70}
                      max={140}
                      disabled={isDemo}
                      value={thresholdDraft.bpHighDiastolic}
                      onChange={(e) =>
                        setThresholdDraft((p) => ({
                          ...p,
                          bpHighDiastolic: Number(e.target.value) || 0,
                        }))
                      }
                      aria-label="High Diastolic BP threshold"
                      className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#2A2A2E] text-xs font-bold tabular-nums text-[#0E1B2C] dark:text-white focus:outline-none focus:border-[#0D9488]"
                    />
                  </div>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                    Sugar Low (mg/dL)
                  </span>
                  <input
                    type="number"
                    min={40}
                    max={140}
                    disabled={isDemo}
                    value={thresholdDraft.sugarLow}
                    onChange={(e) =>
                      setThresholdDraft((p) => ({
                        ...p,
                        sugarLow: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#2A2A2E] text-xs font-bold tabular-nums text-[#0E1B2C] dark:text-white focus:outline-none focus:border-[#0D9488]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                    Sugar High (mg/dL)
                  </span>
                  <input
                    type="number"
                    min={120}
                    max={400}
                    disabled={isDemo}
                    value={thresholdDraft.sugarHigh}
                    onChange={(e) =>
                      setThresholdDraft((p) => ({
                        ...p,
                        sugarHigh: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#2A2A2E] text-xs font-bold tabular-nums text-[#0E1B2C] dark:text-white focus:outline-none focus:border-[#0D9488]"
                  />
                </label>
              </div>

              {thresholdError && (
                <p className="text-xs font-semibold text-[#DC2626] dark:text-red-400">
                  {thresholdError}
                </p>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  disabled={isDemo || savingThresholds}
                  onClick={handleResetThresholds}
                  className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0D9488] dark:hover:text-teal-400 hover:underline cursor-pointer disabled:opacity-50"
                >
                  Reset Defaults
                </button>

                <button
                  type="button"
                  disabled={isDemo || savingThresholds}
                  onClick={handleSaveThresholds}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {savingThresholds && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Thresholds</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
