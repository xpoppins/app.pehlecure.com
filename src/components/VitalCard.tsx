import {
  Activity,
  ArrowRight,
  Droplet,
  Heart,
  Scale,
} from 'lucide-react';
import React, { useId } from 'react';
import { usePreferences } from '../context/PreferencesContext';
import { HealthStatus, ReadingType } from '../types';

interface VitalCardProps {
  type: ReadingType | 'bmi';
  title: string;
  titleHi: string;
  value: string;
  unit: string;
  status: HealthStatus;
  statusText?: string;
  timeAgo: string;
  sparklineData?: number[];
  onClick?: () => void;
  onRecordClick?: () => void;
}

export const VitalCard: React.FC<VitalCardProps> = ({
  type,
  title,
  titleHi,
  value,
  unit,
  status,
  statusText,
  timeAgo,
  sparklineData = [],
  onClick,
  onRecordClick,
}) => {
  const { language } = usePreferences();
  const sparkGradId = useId();

  const isBlankValue = !value || value === '—' || value === '--' || value === '--/--';
  const normalizedStatus = status === 'yellow' ? 'amber' : status || 'green';

  const configs = {
    green: {
      bg: 'bg-[#DCFCE7] dark:bg-emerald-500/15',
      text: 'text-[#047857] dark:text-emerald-300',
      label: statusText || (type === 'bmi' ? (language === 'hi' ? 'सामान्य' : 'Normal') : language === 'hi' ? 'सामान्य' : 'Optimal'),
      stroke: '#0D9488',
    },
    amber: {
      bg: 'bg-[#FEF3C7] dark:bg-amber-500/15',
      text: 'text-[#B45309] dark:text-amber-300',
      label: statusText || (language === 'hi' ? 'ध्यान दें' : 'Watch'),
      stroke: '#F59E0B',
    },
    yellow: {
      bg: 'bg-[#FEF3C7] dark:bg-amber-500/15',
      text: 'text-[#B45309] dark:text-amber-300',
      label: statusText || (language === 'hi' ? 'ध्यान दें' : 'Watch'),
      stroke: '#F59E0B',
    },
    red: {
      bg: 'bg-[#FEE2E2] dark:bg-red-500/15',
      text: 'text-[#B91C1C] dark:text-red-300',
      label: statusText || (language === 'hi' ? 'डॉक्टर से मिलें' : 'Critical'),
      stroke: '#EF4444',
    },
  };

  const statusConfig = isBlankValue
    ? {
        bg: 'bg-[#F2F2F7] dark:bg-[#18181B]',
        text: 'text-[#64748B] dark:text-[#A1A1AA]',
        label: language === 'hi' ? 'प्रतीक्षारत' : 'Awaiting',
        stroke: '#94A3B8',
      }
    : configs[normalizedStatus] || configs.green;

  const getIconBadge = () => {
    switch (type) {
      case 'bp':
        return (
          <div className="w-7 h-7 rounded-lg bg-[#FEE2E2] dark:bg-red-500/15 text-[#EF4444] flex items-center justify-center shrink-0">
            <Heart className="w-3.5 h-3.5" strokeWidth={2.2} />
          </div>
        );
      case 'sugar':
        return (
          <div className="w-7 h-7 rounded-lg bg-[#E6F7F5] dark:bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
            <Droplet className="w-3.5 h-3.5" strokeWidth={2.2} />
          </div>
        );
      case 'weight':
        return (
          <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#1A1A1E] text-[#475569] dark:text-slate-300 flex items-center justify-center shrink-0">
            <Scale className="w-3.5 h-3.5" strokeWidth={2.1} />
          </div>
        );
      case 'bmi':
        return (
          <div className="w-7 h-7 rounded-lg bg-[#E6F7F5] dark:bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
            <Activity className="w-3.5 h-3.5" strokeWidth={2.1} />
          </div>
        );
      case 'pulse':
      default:
        return (
          <div className="w-7 h-7 rounded-lg bg-[#FEF3C7] dark:bg-amber-500/15 text-[#D97706] dark:text-amber-400 flex items-center justify-center shrink-0">
            <Heart className="w-3.5 h-3.5" strokeWidth={2.1} />
          </div>
        );
    }
  };

  const renderInlineSparkline = () => {
    if (!sparklineData || sparklineData.length < 2) return null;

    const min = Math.min(...sparklineData);
    const max = Math.max(...sparklineData);
    const range = max - min || 1;
    const width = 68;
    const height = 26;
    const pad = 3;

    const coords = sparklineData.map((val, idx) => {
      const x = pad + (idx / (sparklineData.length - 1)) * (width - pad * 2);
      const y = height - pad - ((val - min) / range) * (height - pad * 2);
      return { x, y };
    });

    const pointsStr = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const areaPoints = `${coords[0].x},${height} ${pointsStr} ${coords[coords.length - 1].x},${height}`;
    const last = coords[coords.length - 1];

    return (
      <svg
        className="w-[68px] h-[26px] shrink-0 overflow-visible"
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={sparkGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={statusConfig.stroke} stopOpacity="0.22" />
            <stop offset="100%" stopColor={statusConfig.stroke} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <polygon fill={`url(#${sparkGradId})`} points={areaPoints} />
        <polyline
          fill="none"
          stroke={statusConfig.stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={pointsStr}
        />
        <circle
          cx={last.x}
          cy={last.y}
          r="2.8"
          fill={statusConfig.stroke}
          stroke="#FFFFFF"
          strokeWidth="1.2"
        />
      </svg>
    );
  };

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : 'region'}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] shadow-[0_2px_12px_rgba(15,23,42,0.04)] p-4 flex flex-col justify-between gap-3 transition-all duration-150 text-left ${
        onClick
          ? 'cursor-pointer hover:border-[#0D9488]/40 dark:hover:border-[#14B8A6]/45 active:scale-[0.985]'
          : ''
      }`}
    >
      {/* Row 1: Icon + Label */}
      <div className="flex items-center gap-2 min-w-0">
        {getIconBadge()}
        <span className="text-[13px] font-semibold font-heading text-[#0E1B2C] dark:text-[#F8FAFC] truncate">
          {language === 'hi' ? titleHi : title}
        </span>
      </div>

      {/* Row 2: Value + Unit on left, Inline Sparkline or Quick Record Link on right */}
      <div className="flex items-end justify-between gap-2 min-h-[34px]">
        <div className="flex items-baseline gap-1 min-w-0">
          <span className="text-[22px] sm:text-[25px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums tracking-tight leading-none">
            {value}
          </span>
          {!isBlankValue && (
            <span className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] truncate">
              {unit}
            </span>
          )}
        </div>

        {isBlankValue ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (onRecordClick) onRecordClick();
              else if (onClick) onClick();
            }}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#0D9488] dark:text-[#14B8A6] hover:text-[#0F766E] dark:hover:text-teal-300 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{language === 'hi' ? 'दर्ज करें' : 'Record'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          renderInlineSparkline()
        )}
      </div>

      {/* Row 3: Status Pill + Relative Timestamp */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 ${statusConfig.bg} ${statusConfig.text}`}
        >
          {statusConfig.label}
        </span>
        <span className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] truncate text-right tabular-nums">
          {timeAgo}
        </span>
      </div>
    </div>
  );
};
