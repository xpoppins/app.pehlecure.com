import { Check, CheckCircle2, Phone, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ACTIVE_PORTAL_ANNOUNCEMENT,
  PortalAnnouncement,
} from '../config/portalAnnouncement';
import { useAuth } from '../context/AuthContext';
import * as api from '../services/apiClient';
import { Member, User } from '../types';

const DISMISS_KEY_PREFIX = 'pehlecure_profile_prompt_dismissed_';
const ANNOUNCEMENT_DISMISS_PREFIX = 'pehlecure_portal_announcement_dismissed_';

const HEALTH_CONDITION_CHIPS = ['None', 'High BP', 'Diabetes', 'Thyroid', 'Heart'] as const;

function getCurrentSessionSignature(): string {
  try {
    const token = api.getToken();
    return token && token.length >= 8 ? token.slice(-16) : 'active';
  } catch {
    return 'active';
  }
}

export function isDemoUser(user: User | null | undefined): boolean {
  if (!user) return false;
  if ((user as { isDemo?: boolean }).isDemo) return true;

  const email = (user.email || '').trim().toLowerCase();
  if (
    email.endsWith('@sharma.in') ||
    email.endsWith('@demo.pehlecure.com') ||
    email.startsWith('demo@')
  ) {
    return true;
  }

  if (['u1', 'u2', 'u4'].includes(user.id)) {
    return true;
  }

  try {
    if (
      localStorage.getItem('pehlecure_demo_mode') === 'true' ||
      sessionStorage.getItem('pehlecure_demo_mode') === 'true'
    ) {
      return true;
    }
  } catch {
    // Ignore restricted storage access
  }

  return false;
}

export function isMemberProfileIncomplete(member: Member | null | undefined): boolean {
  if (!member) return false;

  const rawHeight = member.heightCm ?? (member as Member & { height?: number }).height;
  const hasValidHeight = typeof rawHeight === 'number' && Number.isFinite(rawHeight) && rawHeight > 0;
  const hasDob = Boolean(member.dob && String(member.dob).trim().length > 0);
  const hasGender =
    member.gender === 'male' || member.gender === 'female' || member.gender === 'other';

  return !hasDob || !hasGender || !hasValidHeight;
}

export function isProfilePromptDismissedThisSession(userId: string): boolean {
  try {
    const stored = sessionStorage.getItem(`${DISMISS_KEY_PREFIX}${userId}`);
    if (!stored) return false;
    return stored === getCurrentSessionSignature();
  } catch {
    return false;
  }
}

export function dismissProfilePromptThisSession(userId: string): void {
  try {
    sessionStorage.setItem(`${DISMISS_KEY_PREFIX}${userId}`, getCurrentSessionSignature());
  } catch {
    // Ignore storage restrictions
  }
}

export function clearProfilePromptDismissals(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(DISMISS_KEY_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => sessionStorage.removeItem(key));
  } catch {
    // Ignore storage restrictions
  }
}

function getPendingPortalAnnouncement(): PortalAnnouncement | null {
  const announcement = ACTIVE_PORTAL_ANNOUNCEMENT;
  if (!announcement || !announcement.enabled || !announcement.id || !announcement.title.trim()) {
    return null;
  }
  try {
    if (localStorage.getItem(`${ANNOUNCEMENT_DISMISS_PREFIX}${announcement.id}`) === 'true') {
      return null;
    }
  } catch {
    // Ignore storage errors
  }
  return announcement;
}

function formatDateForInput(rawDob?: string): string {
  if (!rawDob) return '';
  const trimmed = String(rawDob).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

interface OnboardingModalProps {
  isOpen: boolean;
  member?: Member | null;
  onComplete: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  member: memberProp,
  onComplete,
}) => {
  const navigate = useNavigate();
  const { user, members, refreshMembers } = useAuth();

  const selfMember =
    memberProp ??
    (user?.memberId ? members.find((m) => m.id === user.memberId) || null : null);

  const [gender, setGender] = useState<'male' | 'female' | 'other' | ''>('');
  const [dob, setDob] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [conditions, setConditions] = useState<string[]>([]);
  const [sosPhone, setSosPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showSavedToast, setShowSavedToast] = useState(false);

  // Optional portal announcement state (remains completely silent when disabled/empty)
  const [activeAnnouncement, setActiveAnnouncement] = useState<PortalAnnouncement | null>(null);

  // Pre-fill existing profile values whenever modal opens
  useEffect(() => {
    if (!isOpen || !selfMember) return;

    setGender(
      selfMember.gender === 'male' ||
        selfMember.gender === 'female' ||
        selfMember.gender === 'other'
        ? selfMember.gender
        : ''
    );
    setDob(formatDateForInput(selfMember.dob));

    const existingHeight =
      selfMember.heightCm ?? (selfMember as Member & { height?: number }).height;
    setHeightCm(
      typeof existingHeight === 'number' && Number.isFinite(existingHeight) && existingHeight > 0
        ? String(existingHeight)
        : ''
    );

    const existingConditions = Array.isArray(selfMember.conditions)
      ? selfMember.conditions.filter((c) => Boolean(c && c.trim()))
      : [];
    setConditions(existingConditions);
    setSosPhone(selfMember.emergencyContact?.phone || '');
    setErrorMsg(null);
  }, [isOpen, selfMember]);

  // Evaluate optional portal announcement only when profile modal is not open
  useEffect(() => {
    if (!user || isDemoUser(user) || isOpen) {
      setActiveAnnouncement(null);
      return;
    }
    setActiveAnnouncement(getPendingPortalAnnouncement());
  }, [user, isOpen]);

  const handleDismiss = () => {
    if (user?.id) {
      dismissProfilePromptThisSession(user.id);
    }
    onComplete();
  };

  // Close with Escape key when modal is open
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        if (user?.id) {
          dismissProfilePromptThisSession(user.id);
        }
        onComplete();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, saving, user?.id, onComplete]);

  const toggleCondition = (condition: string) => {
    if (condition === 'None') {
      setConditions((prev) => (prev.includes('None') ? [] : ['None']));
      return;
    }
    setConditions((prev) => {
      const withoutNone = prev.filter((item) => item !== 'None');
      return withoutNone.includes(condition)
        ? withoutNone.filter((item) => item !== condition)
        : [...withoutNone, condition];
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selfMember || saving) return;

    setErrorMsg(null);

    const trimmedHeight = heightCm.trim();
    let parsedHeight: number | undefined;
    if (trimmedHeight) {
      const num = Number(trimmedHeight);
      if (!Number.isFinite(num) || num < 50 || num > 260) {
        setErrorMsg('Please enter a valid height between 50 and 260 cm.');
        return;
      }
      parsedHeight = Math.round(num);
    }

    const payload: Record<string, unknown> = {};
    if (gender) payload.gender = gender;
    if (dob.trim()) payload.dob = dob.trim();
    if (parsedHeight !== undefined) payload.heightCm = parsedHeight;

    const cleanedConditions = conditions.includes('None')
      ? []
      : conditions.filter((c) => c !== 'None');
    payload.conditions = cleanedConditions;

    const trimmedPhone = sosPhone.trim();
    if (trimmedPhone) {
      payload.emergencyContact = {
        name: selfMember.emergencyContact?.name || 'Emergency Contact',
        phone: trimmedPhone,
        relation: selfMember.emergencyContact?.relation || 'Primary Emergency Contact',
      };
    }

    setSaving(true);
    try {
      await api.updateMember(selfMember.id, payload);
      await refreshMembers();

      if (user?.id) {
        dismissProfilePromptThisSession(user.id);
      }

      setShowSavedToast(true);
      window.setTimeout(() => setShowSavedToast(false), 2600);
      onComplete();
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Could not save your profile right now. Please try again.';
      setErrorMsg(message);
    } finally {
      setSaving(false);
    }
  };

  const handleDismissAnnouncement = () => {
    if (activeAnnouncement?.id) {
      try {
        localStorage.setItem(`${ANNOUNCEMENT_DISMISS_PREFIX}${activeAnnouncement.id}`, 'true');
      } catch {
        // Ignore storage errors
      }
    }
    setActiveAnnouncement(null);
  };

  const handleAnnouncementCta = () => {
    const rawRoute = activeAnnouncement?.ctaRoute?.trim();
    handleDismissAnnouncement();
    if (!rawRoute) return;
    if (/^https?:\/\//i.test(rawRoute)) {
      window.location.href = rawRoute;
      return;
    }
    const normalizedRoute = rawRoute.replace(/^\/#/, '') || '/';
    navigate(normalizedRoute);
  };

  return (
    <>
      {/* Brief confirmation toast after saving profile */}
      {showSavedToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 left-1/2 -translate-x-1/2 z-70 px-4 py-2.5 rounded-full bg-[#0E1B2C] text-white dark:bg-white dark:text-[#0E1B2C] text-xs font-semibold shadow-xl flex items-center gap-2 whitespace-nowrap"
        >
          <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
          <span>Profile updated ✓</span>
        </div>
      )}

      {/* Single-Card Complete Your Health Profile Modal */}
      {isOpen && selfMember && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="complete-profile-title"
        >
          <form
            onSubmit={handleSaveProfile}
            className="max-w-[460px] w-full rounded-[24px] bg-white dark:bg-[#0A0A0A] border border-slate-200/80 dark:border-[#1F1F1F] p-6 sm:p-7 shadow-2xl my-auto text-left"
          >
            {/* Clean non-overlapping header */}
            <div className="flex items-center justify-between gap-4 mb-4">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-[#2DD4BF] text-[11px] font-bold uppercase tracking-[0.06em] whitespace-nowrap">
                COMPLETE YOUR PROFILE
              </span>
              <button
                type="button"
                onClick={handleDismiss}
                disabled={saving}
                aria-label="Close"
                className="w-9 h-9 -mr-1.5 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-neutral-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1A1A1C] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Headline & Subtitle */}
            <div>
              <h2
                id="complete-profile-title"
                className="text-[22px] sm:text-2xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight leading-snug"
              >
                Complete your health profile
              </h2>
              <p className="text-sm text-slate-500 dark:text-neutral-400 mt-1 leading-relaxed">
                Add a few quick details so pehleCURE can calculate your Asian BMI, target ranges,
                and 1-tap Emergency SOS accurately.
              </p>
            </div>

            {/* Compact Form Fields */}
            <div className="mt-5 space-y-4">
              {/* 1. Gender */}
              <div>
                <label className="block text-xs font-semibold text-[#0E1B2C] dark:text-neutral-200 mb-2">
                  Gender
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { value: 'male', label: 'Male' },
                      { value: 'female', label: 'Female' },
                      { value: 'other', label: 'Other' },
                    ] as const
                  ).map((option) => {
                    const active = gender === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setGender(option.value)}
                        className={`min-h-[44px] px-3 py-2 rounded-full text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                          active
                            ? 'bg-[#0D9488] text-white border-[#0D9488] shadow-xs'
                            : 'bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] border-slate-200 dark:border-[#262626] hover:border-[#0D9488]/60'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Date of Birth + Height (cm) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="profile-dob"
                    className="block text-xs font-semibold text-[#0E1B2C] dark:text-neutral-200 mb-1.5"
                  >
                    Date of Birth
                  </label>
                  <input
                    id="profile-dob"
                    type="date"
                    value={dob}
                    max={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-200 dark:border-[#262626] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-3.5 text-base font-medium focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="profile-height"
                    className="block text-xs font-semibold text-[#0E1B2C] dark:text-neutral-200 mb-1.5"
                  >
                    Height (cm)
                  </label>
                  <input
                    id="profile-height"
                    type="number"
                    inputMode="numeric"
                    min={50}
                    max={260}
                    placeholder="e.g. 168"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-200 dark:border-[#262626] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-3.5 text-base font-medium tabular-nums focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
              </div>

              {/* 3. Health Conditions (Optional) */}
              <div>
                <label className="block text-xs font-semibold text-[#0E1B2C] dark:text-neutral-200 mb-2">
                  Health Conditions{' '}
                  <span className="font-normal text-slate-400 dark:text-neutral-500">
                    (Optional)
                  </span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {HEALTH_CONDITION_CHIPS.map((chip) => {
                    const active = conditions.includes(chip);
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => toggleCondition(chip)}
                        className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer border ${
                          active
                            ? 'bg-[#E6F7F5] dark:bg-teal-950/70 text-[#0D9488] dark:text-[#2DD4BF] border-[#0D9488]'
                            : 'bg-[#F8FAFC] dark:bg-[#141414] text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-[#262626] hover:border-slate-300 dark:hover:border-[#3A3A3D]'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <span>{chip}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Emergency SOS Number (Optional) */}
              <div>
                <label
                  htmlFor="profile-sos-phone"
                  className="block text-xs font-semibold text-[#0E1B2C] dark:text-neutral-200 mb-1.5"
                >
                  Emergency SOS Number{' '}
                  <span className="font-normal text-slate-400 dark:text-neutral-500">
                    (Optional)
                  </span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="profile-sos-phone"
                    type="tel"
                    inputMode="tel"
                    placeholder="e.g. +91 98765 43210"
                    value={sosPhone}
                    onChange={(e) => setSosPhone(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-200 dark:border-[#262626] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] pl-10 pr-3.5 text-base font-medium tabular-nums focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-1.5">
                  Used for your 1-tap Emergency SOS button
                </p>
              </div>
            </div>

            {errorMsg && (
              <p
                role="alert"
                className="mt-3 text-xs font-semibold text-red-600 dark:text-red-400"
              >
                {errorMsg}
              </p>
            )}

            {/* Clean Footer Actions */}
            <div className="mt-6 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleDismiss}
                disabled={saving}
                className="min-h-[44px] px-2 py-2 text-sm font-semibold text-slate-500 dark:text-neutral-400 hover:text-[#0E1B2C] dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                I&apos;ll do this later
              </button>

              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] bg-[#FF6B2B] hover:bg-[#ea580c] text-white font-semibold px-6 py-2.5 rounded-xl transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Optional Portal Announcement / Offer Popup (100% silent when disabled/empty) */}
      {!isOpen && activeAnnouncement && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="portal-announcement-title"
        >
          <div className="max-w-[420px] w-full rounded-[24px] bg-white dark:bg-[#0A0A0A] border border-slate-200/80 dark:border-[#1F1F1F] p-6 shadow-2xl text-left">
            <div className="flex items-center justify-between gap-4 mb-3">
              {activeAnnouncement.badge ? (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-[#2DD4BF] text-[11px] font-bold uppercase tracking-[0.06em] whitespace-nowrap">
                  {activeAnnouncement.badge}
                </span>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={handleDismissAnnouncement}
                aria-label="Close announcement"
                className="w-9 h-9 -mr-1.5 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-neutral-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1A1A1C] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2
              id="portal-announcement-title"
              className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight"
            >
              {activeAnnouncement.title}
            </h2>
            {activeAnnouncement.message && (
              <p className="text-sm text-slate-500 dark:text-neutral-400 mt-1.5 leading-relaxed">
                {activeAnnouncement.message}
              </p>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleDismissAnnouncement}
                className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-500 dark:text-neutral-400 hover:text-[#0E1B2C] dark:hover:text-white transition-colors cursor-pointer"
              >
                Dismiss
              </button>
              {activeAnnouncement.ctaLabel && activeAnnouncement.ctaRoute && (
                <button
                  type="button"
                  onClick={handleAnnouncementCta}
                  className="min-h-[44px] bg-[#FF6B2B] hover:bg-[#ea580c] text-white font-semibold px-5 py-2.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  {activeAnnouncement.ctaLabel}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
