import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  Download,
  FileJson,
  FileText,
  HelpCircle,
  Loader2,
  LogOut,
  Mail,
  MessageCircle,
  PhoneCall,
  Receipt,
  RefreshCw,
  Share2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { usePreferences } from '../context/PreferencesContext';

/* ================================================================
   1. EMERGENCY CONTACT INLINE EDIT MODAL
   ================================================================ */
interface EmergencyContactEditModalProps {
  isOpen: boolean;
  initialName: string;
  initialPhone: string;
  initialRelation: string;
  onClose: () => void;
  onSave: (contact: { name: string; phone: string; relation: string }) => Promise<void>;
}

export const EmergencyContactEditModal: React.FC<EmergencyContactEditModalProps> = ({
  isOpen,
  initialName,
  initialPhone,
  initialRelation,
  onClose,
  onSave,
}) => {
  const { language } = usePreferences();
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [relation, setRelation] = useState(initialRelation);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setPhone(initialPhone);
      setRelation(initialRelation);
      setError('');
    }
  }, [isOpen, initialName, initialPhone, initialRelation]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setError(
        language === 'hi'
          ? 'कृपया संपर्क का नाम और फ़ोन नंबर दोनों दर्ज करें।'
          : 'Please enter both contact name and phone number.'
      );
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        name: name.trim(),
        phone: phone.trim(),
        relation: relation.trim() || 'Emergency Contact',
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not update emergency contact.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-edit-title"
      onClick={onClose}
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/10 dark:border-[#1F1F1F] p-6 shadow-2xl space-y-5 my-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FEE2E2] dark:bg-red-500/15 text-[#EF4444] flex items-center justify-center shrink-0">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div>
              <h3 id="sos-edit-title" className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                {language === 'hi' ? 'आपातकालीन संपर्क बदलें' : 'Edit Emergency Contact'}
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                Updates your sidebar Emergency SOS dialer immediately
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1D] text-[#64748B] hover:text-[#0E1B2C] dark:hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#FEE2E2] dark:bg-red-500/15 text-[#B91C1C] dark:text-red-300 text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="sos-name" className="block text-xs font-bold text-[#475569] dark:text-[#A1A1AA] mb-1.5">
              {language === 'hi' ? 'संपर्क का नाम' : 'Contact Name'}
            </label>
            <input
              id="sos-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Dr. Verma or Rakesh Sharma"
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] border border-slate-900/10 dark:border-[#242428] text-sm font-semibold text-[#0E1B2C] dark:text-white focus:border-[#0D9488] outline-none"
            />
          </div>

          <div>
            <label htmlFor="sos-phone" className="block text-xs font-bold text-[#475569] dark:text-[#A1A1AA] mb-1.5">
              {language === 'hi' ? 'फ़ोन नंबर' : 'Phone Number'}
            </label>
            <input
              id="sos-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. +91 98765 00000"
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] border border-slate-900/10 dark:border-[#242428] text-sm font-semibold tabular-nums text-[#0E1B2C] dark:text-white focus:border-[#0D9488] outline-none"
            />
          </div>

          <div>
            <label htmlFor="sos-rel" className="block text-xs font-bold text-[#475569] dark:text-[#A1A1AA] mb-1.5">
              {language === 'hi' ? 'संबंध (Relation)' : 'Relation / Role'}
            </label>
            <input
              id="sos-rel"
              type="text"
              value={relation}
              onChange={(e) => setRelation(e.target.value)}
              placeholder="e.g. Family Doctor, Son, Spouse"
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] border border-slate-900/10 dark:border-[#242428] text-sm font-semibold text-[#0E1B2C] dark:text-white focus:border-[#0D9488] outline-none"
            />
          </div>

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] rounded-xl bg-[#F2F2F7] dark:bg-[#141416] text-[#475569] dark:text-[#A1A1AA] text-sm font-bold cursor-pointer"
            >
              {language === 'hi' ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[48px] rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{saving ? 'Saving...' : language === 'hi' ? 'संपर्क सेव करें' : 'Save Contact'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ================================================================
   2. REGENERATE INVITE CODE CONFIRMATION MODAL
   ================================================================ */
interface RegenerateInviteModalProps {
  isOpen: boolean;
  currentCode: string;
  regenerating: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export const RegenerateInviteModal: React.FC<RegenerateInviteModalProps> = ({
  isOpen,
  currentCode,
  regenerating,
  onClose,
  onConfirm,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="regen-title"
      onClick={onClose}
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/10 dark:border-[#1F1F1F] p-6 shadow-2xl space-y-4"
      >
        <div className="w-11 h-11 rounded-2xl bg-[#FFF7ED] dark:bg-orange-950/50 text-[#EA580C] dark:text-orange-400 flex items-center justify-center">
          <RefreshCw className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h3 id="regen-title" className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
            Generate a new invite code?
          </h3>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#A1A1AA] leading-relaxed">
            Your current code <strong className="font-mono text-[#0E1B2C] dark:text-white">{currentCode}</strong> will
            stop working immediately. Members already in your family will not be affected.
          </p>
        </div>
        <div className="flex items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[48px] rounded-xl bg-[#F2F2F7] dark:bg-[#141416] text-[#475569] dark:text-[#A1A1AA] text-sm font-bold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={regenerating}
            onClick={onConfirm}
            className="flex-1 min-h-[48px] rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {regenerating && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Regenerate</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* ================================================================
   3. BILLING RECEIPT & PLAN HISTORY MODAL
   ================================================================ */
interface BillingHistoryModalProps {
  isOpen: boolean;
  familyName: string;
  premiumUntil: string | null;
  lastPayment?: {
    amount?: number;
    orderId?: string;
    paymentId?: string;
    paidAt?: string;
  } | null;
  onClose: () => void;
}

export const BillingHistoryModal: React.FC<BillingHistoryModalProps> = ({
  isOpen,
  familyName,
  premiumUntil,
  lastPayment,
  onClose,
}) => {
  if (!isOpen) return null;

  const validDate = premiumUntil
    ? new Date(premiumUntil).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Active';

  const daysLeft = premiumUntil
    ? Math.max(0, Math.ceil((new Date(premiumUntil).getTime() - Date.now()) / 86400000))
    : null;

  const paidAmountInr = lastPayment?.amount ? Math.round(lastPayment.amount / 100) : 111;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="billing-title"
      onClick={onClose}
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/10 dark:border-[#1F1F1F] p-6 shadow-2xl space-y-5 my-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FFF7ED] dark:bg-orange-950/50 text-[#FF6B2B] flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h3 id="billing-title" className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                pehleCURE PRO Billing
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">{familyName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1D] text-[#64748B] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.07] dark:border-[#1F1F1F] divide-y divide-slate-900/[0.06] dark:divide-[#1F1F1F] text-sm">
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA]">Plan Status</span>
            <span className="text-xs font-bold text-[#047857] dark:text-emerald-400">
              Active • {daysLeft !== null ? `${daysLeft} days left` : 'Unlocked'}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA]">Valid Until</span>
            <span className="text-xs font-bold text-[#0E1B2C] dark:text-white tabular-nums">{validDate}</span>
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA]">Amount Paid</span>
            <span className="text-xs font-bold text-[#0E1B2C] dark:text-white tabular-nums">
              ₹{paidAmountInr} (6 Months Family PRO)
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA]">Order Reference</span>
            <span className="text-xs font-mono font-semibold text-[#0E1B2C] dark:text-white">
              {lastPayment?.orderId || 'PRO-FAMILY-PASS'}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA]">Renewal Policy</span>
            <span className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
              One-time UPI • No auto-debit
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#A1A1AA]">
          <Receipt className="w-4 h-4 text-[#0D9488] shrink-0" />
          <span>Need a GST invoice or billing help? Email support@pehlecure.in with your Order ID.</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] rounded-xl bg-[#0E1B2C] dark:bg-white text-white dark:text-[#0E1B2C] text-sm font-bold cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
};

/* ================================================================
   4. IOS / BROWSER PWA INSTALL GUIDE MODAL
   ================================================================ */
interface InstallGuideModalProps {
  isOpen: boolean;
  isIOS: boolean;
  onClose: () => void;
}

export const InstallGuideModal: React.FC<InstallGuideModalProps> = ({ isOpen, isIOS, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-guide-title"
      onClick={onClose}
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/10 dark:border-[#1F1F1F] p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400 flex items-center justify-center">
              <Share2 className="w-5 h-5" />
            </div>
            <h3 id="pwa-guide-title" className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
              {isIOS ? 'Install on iPhone / iPad' : 'Install pehleCURE App'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1D] text-[#64748B] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-sm text-[#0E1B2C] dark:text-[#E2E8F0]">
          <div className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-[#0D9488] text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
              1
            </span>
            <p>
              {isIOS
                ? 'Tap the Share button at the bottom of your Safari toolbar.'
                : 'Open your browser menu (⋮ in Chrome or Edge) at the top-right corner.'}
            </p>
          </div>
          <div className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-[#0D9488] text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
              2
            </span>
            <p>
              {isIOS
                ? 'Scroll down and tap "Add to Home Screen", then tap Add.'
                : 'Choose "Install App" or "Add to Home Screen" for full-screen native access.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-bold cursor-pointer"
        >
          Got it
        </button>
      </div>
    </div>
  );
};

/* ================================================================
   5. EXPORT MY HEALTH DATA MODAL (JSON + 30-DAY DOCTOR PDF)
   ================================================================ */
interface ExportDataModalProps {
  isOpen: boolean;
  isManager: boolean;
  exportingJson: boolean;
  onClose: () => void;
  onDownloadJson: (scope: 'family' | 'self') => Promise<void>;
  onOpenDoctorPdf: () => void;
}

export const ExportDataModal: React.FC<ExportDataModalProps> = ({
  isOpen,
  isManager,
  exportingJson,
  onClose,
  onDownloadJson,
  onOpenDoctorPdf,
}) => {
  const [scope, setScope] = useState<'family' | 'self'>(isManager ? 'family' : 'self');

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-data-title"
      onClick={onClose}
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/10 dark:border-[#1F1F1F] p-6 shadow-2xl space-y-5 my-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="export-data-title" className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
              Export My Health Data
            </h3>
            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
              Download a private backup or generate a 30-day printable Vitals Report
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1D] text-[#64748B] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isManager && (
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-[#475569] dark:text-[#A1A1AA]">JSON Backup Scope</p>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F2F2F7] dark:bg-[#141416]">
              <button
                type="button"
                onClick={() => setScope('family')}
                className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  scope === 'family'
                    ? 'bg-white dark:bg-[#0A0A0A] text-[#0E1B2C] dark:text-white shadow-2xs'
                    : 'text-[#64748B] dark:text-[#A1A1AA]'
                }`}
              >
                Full Family Data
              </button>
              <button
                type="button"
                onClick={() => setScope('self')}
                className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  scope === 'self'
                    ? 'bg-white dark:bg-[#0A0A0A] text-[#0E1B2C] dark:text-white shadow-2xs'
                    : 'text-[#64748B] dark:text-[#A1A1AA]'
                }`}
              >
                Only My Profile
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={exportingJson}
            onClick={() => onDownloadJson(isManager ? scope : 'self')}
            className="w-full min-h-[60px] p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] hover:border-[#0D9488] border border-slate-900/[0.08] dark:border-[#242428] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400 flex items-center justify-center shrink-0">
                {exportingJson ? <Loader2 className="w-5 h-5 animate-spin" /> : <FileJson className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                  Download JSON Archive
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                  Readings, prescriptions &amp; appointments (zero password/OTP data)
                </p>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#0D9488] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenDoctorPdf();
            }}
            className="w-full min-h-[60px] p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] hover:border-[#FF6B2B] border border-slate-900/[0.08] dark:border-[#242428] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] dark:bg-orange-950/50 text-[#FF6B2B] flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                  1-Click 30-Day Vitals Report (PDF)
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                  Clinical A4 summary ready to print or share with your doctor
                </p>
              </div>
            </div>
            <Share2 className="w-4 h-4 text-[#FF6B2B] shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
};

/* ================================================================
   6. PRIVACY POLICY, TERMS, REFUND & MEDICAL DISCLAIMER MODAL
   ================================================================ */
type LegalTab = 'privacy' | 'terms' | 'refund' | 'medical';

interface LegalPolicyModalProps {
  isOpen: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}

export const LegalPolicyModal: React.FC<LegalPolicyModalProps> = ({
  isOpen,
  initialTab = 'privacy',
  onClose,
}) => {
  const [tab, setTab] = useState<LegalTab>(initialTab);

  React.useEffect(() => {
    if (isOpen) setTab(initialTab);
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/10 dark:border-[#1F1F1F] p-6 shadow-2xl space-y-4 my-auto max-h-[88vh] flex flex-col"
      >
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 id="legal-modal-title" className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
              Privacy, Terms &amp; Medical Disclaimer
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1D] text-[#64748B] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4-Tab Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] overflow-x-auto shrink-0">
          {(
            [
              { id: 'privacy', label: 'Privacy Policy' },
              { id: 'terms', label: 'Terms of Service' },
              { id: 'refund', label: 'Refund Policy' },
              { id: 'medical', label: 'Medical Disclaimer' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-white dark:bg-[#0A0A0A] text-[#0E1B2C] dark:text-white shadow-2xs'
                  : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto pr-1 space-y-3 text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
          {tab === 'privacy' && (
            <>
              <p className="font-bold text-[#0E1B2C] dark:text-white">Your Family Health Data Belongs Strictly to You</p>
              <p>
                pehleCURE collects only the vitals, prescriptions, emergency contacts, and account details you
                intentionally enter to track family health. We never sell, rent, or share personal health records
                with advertisers or third-party data brokers.
              </p>
              <p>
                Role-based access controls ensure normal family members can only view their own vitals and
                prescriptions. Optional nutrition insights strip all personally identifiable information (names,
                emails, phone numbers) before generating educational tips.
              </p>
              <p>
                You may export a full JSON copy of your records or permanently delete your account and associated
                health records at any time directly from Settings → Account, Data &amp; Privacy.
              </p>
            </>
          )}

          {tab === 'terms' && (
            <>
              <p className="font-bold text-[#0E1B2C] dark:text-white">Terms of Service</p>
              <p>
                By using pehleCURE, you agree to provide accurate account information and keep your login
                credentials and Family Invite Code confidential. Family Managers are responsible for inviting
                trusted family members and managing dependent profiles with their consent.
              </p>
              <p>
                You retain full ownership of all readings, prescriptions, and notes logged inside your family
                workspace. Abuse, unauthorized scraping, or attempting to access another family&apos;s data is
                strictly prohibited.
              </p>
            </>
          )}

          {tab === 'refund' && (
            <>
              <p className="font-bold text-[#0E1B2C] dark:text-white">Razorpay Billing &amp; Refund Policy</p>
              <p>
                pehleCURE PRO is offered as a transparent one-time UPI / Razorpay family pass with zero automatic
                recurring charges. Once payment is verified, PRO benefits unlock immediately for all members in
                your family group until the validity end date.
              </p>
              <p>
                If you experience a duplicate charge, failed activation, or are dissatisfied within 7 days of
                purchase, email <strong>support@pehlecure.in</strong> with your Razorpay Order ID for a prompt
                full refund back to your original payment method within 5–7 business days.
              </p>
            </>
          )}

          {tab === 'medical' && (
            <>
              <div className="p-4 rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/30 border border-amber-300/60 dark:border-amber-800/60 text-[#92400E] dark:text-amber-200 font-semibold">
                pehleCURE is for tracking and awareness only. Not medical advice.
              </div>
              <p>
                Color indicators (Green / Watch / Red), food guides, dosage reminders, and wellness summaries are
                educational tools designed to help families stay organized between doctor visits.
              </p>
              <p>
                Never start, stop, or alter any prescribed medication or dosage based on information in this app.
                In case of chest pain, severe breathlessness, fainting, or sudden extreme BP/sugar readings, call
                local emergency services (108 / 112 in India) or visit the nearest hospital immediately.
              </p>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] rounded-xl bg-[#0E1B2C] dark:bg-white text-white dark:text-[#0E1B2C] text-sm font-bold cursor-pointer shrink-0"
        >
          Close
        </button>
      </div>
    </div>
  );
};

/* ================================================================
   7. HELP & SUPPORT MODAL
   ================================================================ */
interface HelpSupportModalProps {
  isOpen: boolean;
  userEmail: string;
  onClose: () => void;
}

export const HelpSupportModal: React.FC<HelpSupportModalProps> = ({ isOpen, userEmail, onClose }) => {
  if (!isOpen) return null;

  const issueHref = `mailto:support.pehlecure@gmail.com?subject=${encodeURIComponent(
    'pehleCURE Support Request'
  )}&body=${encodeURIComponent(`Account Email: ${userEmail}\nApp Version: v1.0.0\n\nDescribe your question or issue:\n`)}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/10 dark:border-[#1F1F1F] p-6 shadow-2xl space-y-5 my-auto"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400 flex items-center justify-center">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 id="help-modal-title" className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                Help &amp; Support
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">Friendly family care support</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1D] text-[#64748B] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <a
            href="https://wa.me/918318809636?text=Hi%20pehleCURE%20Support%2C%20I%20need%20help%20with%20my%20family%20account."
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[54px] px-3 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white flex flex-col items-center justify-center gap-0.5 text-center transition-colors"
          >
            <span className="text-xs font-bold inline-flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>WhatsApp Help</span>
            </span>
            <span className="text-[11px] font-medium text-white/90 tabular-nums">+91 8318809636</span>
          </a>
          <a
            href={issueHref}
            className="min-h-[54px] px-3 py-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] hover:bg-slate-200/80 dark:hover:bg-[#1C1C20] border border-slate-900/10 dark:border-[#242428] text-[#0E1B2C] dark:text-white flex flex-col items-center justify-center gap-0.5 text-center transition-colors"
          >
            <span className="text-xs font-bold inline-flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-[#0D9488] shrink-0" />
              <span>Report an Issue</span>
            </span>
            <span className="text-[10px] font-medium text-[#64748B] dark:text-[#A1A1AA] truncate max-w-full">
              support.pehlecure@gmail.com
            </span>
          </a>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-bold text-[#475569] dark:text-[#A1A1AA]">Quick Answers</p>
          {[
            {
              q: 'Can normal family members see my vitals or invite code?',
              a: 'No. Normal members only see their own readings and medicines, and never see the invite code or billing controls.',
            },
            {
              q: 'How do I make text bigger for parents or grandparents?',
              a: 'Switch Text Size to A+ or A++ under Accessibility & Display — every screen scales immediately.',
            },
            {
              q: 'How do I export a report for a doctor visit?',
              a: 'Use Export My Health Data → 1-Click 30-Day Vitals Report (PDF) to print or share an A4 clinical sheet.',
            },
          ].map((faq, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] space-y-1"
            >
              <p className="text-xs font-bold text-[#0E1B2C] dark:text-white">{faq.q}</p>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] rounded-xl bg-[#0E1B2C] dark:bg-white text-white dark:text-[#0E1B2C] text-sm font-bold cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
};

/* ================================================================
   8. LOG OUT CONFIRMATION MODAL
   ================================================================ */
interface LogoutConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const LogoutConfirmModal: React.FC<LogoutConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
}) => {
  const { language } = usePreferences();
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
      onClick={onClose}
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/10 dark:border-[#1F1F1F] p-6 shadow-2xl space-y-4"
      >
        <div className="w-11 h-11 rounded-2xl bg-[#FEE2E2] dark:bg-red-500/15 text-[#EF4444] flex items-center justify-center">
          <LogOut className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 id="logout-confirm-title" className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
            {language === 'hi' ? 'क्या आप लॉग आउट करना चाहते हैं?' : 'Sign out of pehleCURE?'}
          </h3>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#A1A1AA]">
            Your family&apos;s readings and prescriptions stay safely saved when you sign back in.
          </p>
        </div>
        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[48px] rounded-xl bg-[#F2F2F7] dark:bg-[#141416] text-[#475569] dark:text-[#A1A1AA] text-sm font-bold cursor-pointer"
          >
            {language === 'hi' ? 'रद्द करें' : 'Stay Signed In'}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 min-h-[48px] rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-sm font-bold cursor-pointer"
          >
            {language === 'hi' ? 'लॉग आउट करें' : 'Log Out'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ================================================================
   9. STORE-COMPLIANT PERMANENT ACCOUNT DELETION MODAL
   ================================================================ */
interface DeleteAccountModalProps {
  isOpen: boolean;
  isManager: boolean;
  otherMembersCount: number;
  requiresPassword: boolean;
  onClose: () => void;
  onGoToFamilyHub: () => void;
  onConfirmDelete: (payload: { password?: string; confirmation: string }) => Promise<void>;
}

export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  isOpen,
  isManager,
  otherMembersCount,
  requiresPassword,
  onClose,
  onGoToFamilyHub,
  onConfirmDelete,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setStep(1);
      setPassword('');
      setConfirmText('');
      setError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const canSubmit =
    confirmText.trim() === 'DELETE' && (!requiresPassword || password.length > 0) && !deleting;

  const handleFinalDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (confirmText.trim() !== 'DELETE') {
      setError('Please type DELETE in capital letters to confirm.');
      return;
    }
    setDeleting(true);
    try {
      await onConfirmDelete({
        password: requiresPassword ? password : undefined,
        confirmation: confirmText.trim(),
      });
    } catch (err: any) {
      setError(err?.message || 'Account deletion failed. Please verify your password.');
      setDeleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-acct-title"
      onClick={onClose}
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-red-500/30 p-6 shadow-2xl space-y-4 my-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FEE2E2] dark:bg-red-500/15 text-[#DC2626] dark:text-red-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 id="delete-acct-title" className="text-lg font-extrabold text-[#B91C1C] dark:text-red-400 font-heading">
                Permanently Delete Account
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                Step {step} of 2 • Irreversible server-side erasure
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1D] text-[#64748B] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {step === 1 ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#FEE2E2]/60 dark:bg-red-950/30 border border-red-500/20 space-y-2 text-xs sm:text-sm text-[#7F1D1D] dark:text-red-200">
              <p className="font-bold">The following data will be permanently erased:</p>
              <ul className="space-y-1 list-disc pl-4">
                <li>Your login credentials and profile details</li>
                <li>All logged Blood Pressure, Sugar, and Weight readings</li>
                <li>All saved prescriptions, schedules, appointments, and alerts</li>
                {isManager && (
                  <li className="font-bold">
                    As Family Manager, deleting your account permanently deletes the entire family
                    group{otherMembersCount > 0 ? ` including ${otherMembersCount} other member profile(s)` : ''}.
                  </li>
                )}
              </ul>
            </div>

            {isManager && otherMembersCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToFamilyHub();
                }}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] text-xs font-bold text-[#0D9488] dark:text-teal-400 hover:underline cursor-pointer"
              >
                Want to remove individual family members first? Open Family Hub →
              </button>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[48px] rounded-xl bg-[#F2F2F7] dark:bg-[#141416] text-[#475569] dark:text-[#A1A1AA] text-sm font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex-1 min-h-[48px] rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-sm font-bold cursor-pointer"
              >
                Continue to Confirm
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleFinalDelete} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] dark:bg-red-500/15 text-[#B91C1C] dark:text-red-300 text-xs font-semibold">
                {error}
              </div>
            )}

            {requiresPassword && (
              <div>
                <label htmlFor="delete-pwd" className="block text-xs font-bold text-[#475569] dark:text-[#A1A1AA] mb-1.5">
                  Re-enter your current password
                </label>
                <input
                  id="delete-pwd"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your account password"
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] border border-slate-900/10 dark:border-[#242428] text-sm font-semibold text-[#0E1B2C] dark:text-white focus:border-red-500 outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="delete-word" className="block text-xs font-bold text-[#475569] dark:text-[#A1A1AA] mb-1.5">
                Type <span className="font-mono text-[#DC2626] dark:text-red-400">DELETE</span> to permanently erase everything
              </label>
              <input
                id="delete-word"
                type="text"
                required
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="Type DELETE"
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] border border-slate-900/10 dark:border-[#242428] text-sm font-mono font-bold text-[#0E1B2C] dark:text-white focus:border-red-500 outline-none"
              />
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[48px] px-4 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] text-[#475569] dark:text-[#A1A1AA] text-sm font-bold cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={!canSubmit}
                className="flex-1 min-h-[48px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                <span>{deleting ? 'Deleting...' : 'Delete Permanently'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
