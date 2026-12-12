import { AlertOctagon, AlertTriangle, CheckCircle2 } from 'lucide-react';
import React from 'react';
import { usePreferences } from '../context/PreferencesContext';
import { HealthStatus } from '../types';

interface StatusCardProps {
  status: HealthStatus;
  headlineValue: string;
  subValue?: string;
  unit?: string;
  explanation: string;
  title?: string;
  className?: string;
}

export const StatusCard: React.FC<StatusCardProps> = ({
  status,
  headlineValue,
  subValue,
  unit,
  explanation,
  title,
  className = '',
}) => {
  const { language } = usePreferences();

  const normalizedStatus = status === 'amber' ? 'yellow' : status || 'green';

  const configs = {
    green: {
      bg: 'bg-[#DCFCE7]/70 dark:bg-[#10B981]/15',
      border: 'border-[#10B981]/40',
      textDark: 'text-[#047857] dark:text-[#6EE7B7]',
      badgeBg: 'bg-[#10B981]',
      badgeText: 'text-white',
      word: language === 'hi' ? 'अच्छा' : 'Optimal',
      icon: <CheckCircle2 className="w-8 h-8 text-[#10B981] shrink-0" strokeWidth={2.25} />,
    },
    yellow: {
      bg: 'bg-[#FEF3C7]/75 dark:bg-[#F59E0B]/15',
      border: 'border-[#F59E0B]/40',
      textDark: 'text-[#B45309] dark:text-[#FCD34D]',
      badgeBg: 'bg-[#F59E0B]',
      badgeText: 'text-white',
      word: language === 'hi' ? 'ध्यान दें' : 'Watch',
      icon: <AlertTriangle className="w-8 h-8 text-[#F59E0B] shrink-0" strokeWidth={2.25} />,
    },
    amber: {
      bg: 'bg-[#FEF3C7]/75 dark:bg-[#F59E0B]/15',
      border: 'border-[#F59E0B]/40',
      textDark: 'text-[#B45309] dark:text-[#FCD34D]',
      badgeBg: 'bg-[#F59E0B]',
      badgeText: 'text-white',
      word: language === 'hi' ? 'ध्यान दें' : 'Watch',
      icon: <AlertTriangle className="w-8 h-8 text-[#F59E0B] shrink-0" strokeWidth={2.25} />,
    },
    red: {
      bg: 'bg-[#FEE2E2]/80 dark:bg-[#EF4444]/15',
      border: 'border-[#EF4444]/40',
      textDark: 'text-[#B91C1C] dark:text-[#FCA5A5]',
      badgeBg: 'bg-[#EF4444]',
      badgeText: 'text-white',
      word: language === 'hi' ? 'डॉक्टर से मिलें' : 'See doctor',
      icon: <AlertOctagon className="w-8 h-8 text-[#EF4444] shrink-0" strokeWidth={2.25} />,
    },
  };

  const config = configs[normalizedStatus] || configs.green;

  return (
    <div
      className={`rounded-[20px] p-6 border ${config.bg} ${config.border} shadow-sm ${className}`}
      role="region"
      aria-label={`Status: ${config.word}`}
    >
      {title && (
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2">
          {title}
        </p>
      )}

      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          {config.icon}
          <span className="text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
            {config.word}
          </span>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-xs font-semibold tracking-wide uppercase ${config.badgeBg} ${config.badgeText}`}
        >
          {status.toUpperCase()}
        </span>
      </div>

      <div className="my-3">
        <div className="flex items-baseline gap-2">
          <span className="text-5xl font-extrabold tracking-tight text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums">
            {headlineValue}
          </span>
          {unit && (
            <span className="text-lg font-semibold text-[#64748B] dark:text-[#A1A1AA]">
              {unit}
            </span>
          )}
        </div>
        {subValue && (
          <p className="text-base font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1 tabular-nums">
            {subValue}
          </p>
        )}
      </div>

      <div className="pt-3.5 border-t border-slate-900/[0.08] dark:border-[#2C2C2E] mt-3.5">
        <p className={`text-base sm:text-lg font-bold leading-snug ${config.textDark}`}>
          {explanation}
        </p>
      </div>

      <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA] mt-3 italic">
        {language === 'hi'
          ? 'केवल रिकॉर्ड रखने के लिए। यह डॉक्टरी सलाह नहीं है।'
          : 'For tracking only. Not medical advice. Always confirm with your doctor.'}
      </p>
    </div>
  );
};

export const StatusChip: React.FC<{
  status: HealthStatus;
  label?: string;
  showIcon?: boolean;
}> = ({ status, label, showIcon = true }) => {
  const { language } = usePreferences();

  const normalizedStatus = status === 'amber' ? 'yellow' : status || 'green';

  const configs = {
    green: {
      bg: 'bg-[#DCFCE7] dark:bg-[#10B981]/20',
      text: 'text-[#047857] dark:text-[#6EE7B7]',
      defaultWord: language === 'hi' ? 'अच्छा' : 'Optimal',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" strokeWidth={2.5} />,
    },
    yellow: {
      bg: 'bg-[#FEF3C7] dark:bg-[#F59E0B]/20',
      text: 'text-[#B45309] dark:text-[#FCD34D]',
      defaultWord: language === 'hi' ? 'ध्यान दें' : 'Watch',
      icon: <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" strokeWidth={2.5} />,
    },
    amber: {
      bg: 'bg-[#FEF3C7] dark:bg-[#F59E0B]/20',
      text: 'text-[#B45309] dark:text-[#FCD34D]',
      defaultWord: language === 'hi' ? 'ध्यान दें' : 'Watch',
      icon: <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" strokeWidth={2.5} />,
    },
    red: {
      bg: 'bg-[#FEE2E2] dark:bg-[#EF4444]/20',
      text: 'text-[#B91C1C] dark:text-[#FCA5A5]',
      defaultWord: language === 'hi' ? 'डॉक्टर से मिलें' : 'See doctor',
      icon: <AlertOctagon className="w-3.5 h-3.5 text-[#EF4444] shrink-0" strokeWidth={2.5} />,
    },
  };

  const config = configs[normalizedStatus] || configs.green;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${config.bg} ${config.text}`}
    >
      {showIcon && config.icon}
      <span>{label || config.defaultWord}</span>
    </span>
  );
};
