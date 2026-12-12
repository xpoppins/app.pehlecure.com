import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  Sprout,
  X,
} from 'lucide-react';
import React, { useEffect } from 'react';
import { usePreferences } from '../context/PreferencesContext';
import { TreeOverviewMember, TreeOverviewStatus } from '../types';
import { MemberAvatar } from './MemberAvatar';

export interface MemberOverviewDrawerProps {
  member: TreeOverviewMember | null;
  onClose: () => void;
}

export function formatRelativeCheckIn(
  iso: string | null,
  language: 'en' | 'hi'
): string {
  if (!iso) {
    return language === 'hi' ? 'अभी तक कोई जांच दर्ज नहीं' : 'No check-ins recorded yet';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return language === 'hi' ? 'कोई हालिया जांच नहीं' : 'No recent check-ins';
  }
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.max(0, Math.floor(diffMs / 60000));

  if (diffMins < 2) {
    return language === 'hi' ? 'अभी' : 'Just now';
  }
  if (diffMins < 60) {
    return language === 'hi' ? `${diffMins} मिनट पहले` : `${diffMins} minutes ago`;
  }
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) {
    return language === 'hi'
      ? `${diffHours} घंटे पहले`
      : `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return language === 'hi' ? 'कल' : 'Yesterday';
  }
  if (diffDays < 7) {
    return language === 'hi' ? `${diffDays} दिन पहले` : `${diffDays} days ago`;
  }
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getStatusPresentation(
  status: TreeOverviewStatus,
  language: 'en' | 'hi'
) {
  switch (status) {
    case 'optimal':
      return {
        label: language === 'hi' ? 'सामान्य (Optimal)' : 'Optimal',
        subtitle:
          language === 'hi'
            ? 'हालिया स्वास्थ्य जांच सामान्य दायरे में है'
            : 'Recent wellness check-ins are within normal range',
        badgeClass:
          'bg-[#ECFDF5] dark:bg-[#052E2B] text-[#047857] dark:text-[#34D399] border-[#10B981]/30 dark:border-[#14B8A6]/40',
        icon: CheckCircle2,
      };
    case 'watch':
      return {
        label: language === 'hi' ? 'निगरानी में (Monitoring)' : 'Monitoring',
        subtitle:
          language === 'hi'
            ? 'सावधानीपूर्वक नियमित जांच की सलाह है'
            : 'Keeping an eye on recent routine check-ins',
        badgeClass:
          'bg-[#FFFBEB] dark:bg-[#2A1E08] text-[#B45309] dark:text-[#FBBF24] border-[#F59E0B]/35 dark:border-[#F59E0B]/40',
        icon: AlertTriangle,
      };
    case 'critical':
      return {
        label: language === 'hi' ? 'ध्यान देने की ज़रूरत' : 'Needs Attention',
        subtitle:
          language === 'hi'
            ? 'हाल ही में उच्च मान दर्ज हुआ — हालचाल पूछें'
            : 'Recent check-in flagged for follow-up',
        badgeClass:
          'bg-[#FEF2F2] dark:bg-[#2C1013] text-[#B91C1C] dark:text-[#FCA5A5] border-[#EF4444]/35 dark:border-[#EF4444]/40',
        icon: AlertCircle,
      };
    case 'awaiting':
    default:
      return {
        label: language === 'hi' ? 'कोई हालिया जांच नहीं' : 'No recent check-in',
        subtitle:
          language === 'hi'
            ? 'अभी तक कोई हालिया अपडेट साझा नहीं किया गया'
            : 'Waiting for next wellness check-in',
        badgeClass:
          'bg-[#F8FAFC] dark:bg-[#171719] text-[#475569] dark:text-[#A1A1AA] border-slate-900/[0.1] dark:border-[#2C2C2E]',
        icon: Sprout,
      };
  }
}

export const MemberOverviewDrawer: React.FC<MemberOverviewDrawerProps> = ({
  member,
  onClose,
}) => {
  const { language } = usePreferences();

  useEffect(() => {
    if (!member) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [member, onClose]);

  if (!member) return null;

  const statusInfo = getStatusPresentation(member.overviewStatus, language);
  const StatusIcon = statusInfo.icon;
  const lastCheckInText = formatRelativeCheckIn(member.lastActiveAt, language);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/45 dark:bg-black/70 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`${member.name} Overview`}
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="drawer-enter-desktop w-full sm:max-w-[440px] max-h-[88vh] sm:h-full bg-white dark:bg-[#0F0F0F] border-t sm:border-t-0 sm:border-l border-slate-900/[0.08] dark:border-[#1F1F1F] rounded-t-[24px] sm:rounded-none sm:rounded-l-[24px] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Mobile sheet drag handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-[#2C2C2E]" />
        </div>

        {/* Drawer Header */}
        <div className="px-5 pt-4 pb-4 border-b border-slate-900/[0.07] dark:border-[#1F1F1F] shrink-0">
          <div className="flex items-center justify-between gap-2 mb-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#A1A1AA]">
              <Lock className="w-3 h-3 text-[#0D9488] dark:text-[#14B8A6]" aria-hidden="true" />
              <span>
                {language === 'hi' ? 'सदस्य अवलोकन' : 'Family Member Overview'}
              </span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close member overview"
              className="w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1C] hover:bg-slate-200 dark:hover:bg-[#262629] text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <MemberAvatar member={member} size="lg" isSelected animated />
            <div className="min-w-0 flex-1">
              <h3 className="text-xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight truncate">
                {member.name}
              </h3>
              <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] mt-0.5 truncate">
                {member.relation || 'Family Member'}
              </p>
              <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                {member.isManager ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFF3ED] dark:bg-[#FF6B2B]/15 text-[#EA580C] dark:text-[#FB923C] border border-[#FF6B2B]/25 text-[11px] font-bold">
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                    <span>{language === 'hi' ? 'फैमिली मैनेजर' : 'Family Manager'}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#475569] dark:text-[#A1A1AA] border border-slate-900/[0.07] dark:border-[#242428] text-[11px] font-semibold">
                    {language === 'hi' ? 'परिवार के सदस्य' : 'Family Member'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {/* General Wellness Status Card */}
          <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#141416] border border-slate-900/[0.08] dark:border-[#1F1F1F] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
                {language === 'hi' ? 'सामान्य स्वास्थ्य स्थिति' : 'General Wellness Status'}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold ${statusInfo.badgeClass}`}
              >
                <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{statusInfo.label}</span>
              </span>
            </div>

            <p className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
              {statusInfo.subtitle}
            </p>

            <div className="pt-2.5 border-t border-slate-900/[0.06] dark:border-[#1F1F1F] flex items-center gap-2 text-xs text-[#64748B] dark:text-[#A1A1AA]">
              <Clock className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#14B8A6] shrink-0" aria-hidden="true" />
              <span className="font-medium">
                {language === 'hi' ? 'अंतिम जांच:' : 'Last check-in:'}
              </span>
              <span className="font-bold text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums">
                {lastCheckInText}
              </span>
            </div>
          </div>

          {/* Calm Frosted Privacy Notice Box */}
          <div className="p-4 rounded-2xl bg-[#F0FDFA]/70 dark:bg-[#0B1716] border border-[#14B8A6]/20 dark:border-[#14B8A6]/25 backdrop-blur-sm flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-white dark:bg-[#141416] border border-[#14B8A6]/20 flex items-center justify-center shrink-0 mt-0.5">
              <Lock className="w-4 h-4 text-[#0D9488] dark:text-[#14B8A6]" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                {language === 'hi' ? 'गोपनीयता सुरक्षित' : 'Private Health Records'}
              </p>
              <p className="text-xs font-medium text-[#475569] dark:text-[#A1A1AA] leading-relaxed">
                {language === 'hi'
                  ? `विस्तृत स्वास्थ्य मान, लॉग और दवाइयों की सूची गोपनीय रखी जाती है। केवल ${member.name} और फैमिली मैनेजर ही पूरा रिकॉर्ड देख सकते हैं।`
                  : `Detailed vitals, health logs, and prescriptions are kept private. Only ${member.name} and the Family Manager can view or manage full medical records.`}
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-900/[0.07] dark:border-[#1F1F1F] bg-white dark:bg-[#0F0F0F] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] hover:bg-slate-200/80 dark:hover:bg-[#262629] text-[#0E1B2C] dark:text-[#F8FAFC] font-heading font-bold text-sm cursor-pointer active:scale-[0.99] transition-all"
          >
            {language === 'hi' ? 'बंद करें' : 'Done'}
          </button>
        </div>
      </aside>
    </div>
  );
};
