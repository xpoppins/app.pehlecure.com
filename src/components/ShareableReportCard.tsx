import React, { forwardRef, useId, useMemo } from 'react';
import { Member, Medicine, Reading } from '../types';
import { calculateHealthScore } from '../utils/healthRules';
import { computeMemberWeeklyStreak } from '../utils/shareReportCard';
import {
  computeAgeYears,
  formatClinicalDate,
  formatSugarContextLabel,
  ReportDaysRange,
  STATUS_COLORS,
} from '../utils/vitalsReportHelpers';
import { MemberAvatar } from './MemberAvatar';

export interface ShareableReportCardProps {
  member: Member;
  /** All available readings for this member (used for vitality score, streak, and latest fallback) */
  allReadings: Reading[];
  /** Readings already filtered to the selected time window (sorted newest-first) */
  windowReadings: Reading[];
  medicines: Medicine[];
  daysRange: ReportDaysRange;
  generatedAt?: Date;
}

const HEADING_FONT = "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
const BODY_FONT = "'Atkinson Hyperlegible', 'Plus Jakarta Sans', -apple-system, sans-serif";

interface CardStatus {
  label: string;
  color: string;
}

// Plain colored status evaluators (zero background fill, zero pill box, zero border)
function getCardBpAvgStatus(sys: number | null, dia: number | null): CardStatus {
  if (!sys || !dia) return { label: 'No logs yet', color: STATUS_COLORS.muted };
  if (sys >= 140 || dia >= 90) return { label: 'High • Monitor Closely', color: '#DC2626' };
  if (sys >= 120 || dia >= 80) return { label: 'Pre-Hypertension • Watch', color: '#EA580C' };
  if (sys < 90 || dia < 60) return { label: 'Low • Monitor', color: '#D97706' };
  return { label: 'Optimal / Normal', color: '#0D9488' };
}

function getCardBpShortStatus(sys?: number, dia?: number): CardStatus {
  if (!sys || !dia) return { label: 'No logs yet', color: STATUS_COLORS.muted };
  if (sys >= 140 || dia >= 90) return { label: 'High', color: '#DC2626' };
  if (sys >= 120 || dia >= 80) return { label: 'Pre-Hypertension', color: '#EA580C' };
  if (sys < 90 || dia < 60) return { label: 'Low', color: '#D97706' };
  return { label: 'Normal', color: '#0D9488' };
}

function getCardFastingStatus(val: number | null): CardStatus {
  if (val === null) return { label: 'No logs yet', color: STATUS_COLORS.muted };
  if (val < 70) return { label: 'Low • Monitor', color: '#DC2626' };
  if (val < 100) return { label: 'Optimal / Normal', color: '#0D9488' };
  if (val <= 125) return { label: 'Slightly Raised', color: '#D97706' };
  return { label: 'High • Monitor', color: '#DC2626' };
}

function getCardPostMealOrRandomStatus(val: number | null): CardStatus {
  if (val === null) return { label: 'No logs yet', color: STATUS_COLORS.muted };
  if (val < 70) return { label: 'Low • Monitor', color: '#DC2626' };
  if (val < 140) return { label: 'Controlled', color: '#059669' };
  if (val <= 199) return { label: 'Slightly High', color: '#D97706' };
  return { label: 'High • Monitor', color: '#DC2626' };
}

function getCardSugarShortStatus(
  val?: number,
  context?: 'fasting' | 'after_meal' | 'random'
): CardStatus {
  if (!val) return { label: 'No logs yet', color: STATUS_COLORS.muted };
  if (val < 70) return { label: 'Low', color: '#DC2626' };
  if (context === 'fasting') {
    if (val < 100) return { label: 'Optimal', color: '#0D9488' };
    if (val <= 125) return { label: 'Slightly High', color: '#D97706' };
    return { label: 'High', color: '#DC2626' };
  }
  if (val < 140) return { label: 'Controlled', color: '#059669' };
  if (val <= 199) return { label: 'Slightly High', color: '#D97706' };
  return { label: 'High', color: '#DC2626' };
}

function getCardAsianBmiStatus(bmi: number | null): CardStatus {
  if (bmi === null) return { label: 'No logs yet', color: STATUS_COLORS.muted };
  if (bmi < 18.5) return { label: 'Underweight', color: '#D97706' };
  if (bmi <= 22.9) return { label: 'Healthy Range', color: '#0D9488' };
  if (bmi <= 24.9) return { label: 'Slightly Overweight', color: '#EA580C' };
  return { label: 'High BMI', color: '#DC2626' };
}

function getVitalityHeadline(score: number, hasLogs: boolean): CardStatus {
  if (!hasLogs || score <= 0) return { label: 'Start Tracking', color: '#64748B' };
  if (score >= 85) return { label: 'Excellent Control', color: '#0D9488' };
  if (score >= 70) return { label: 'Good Control', color: '#059669' };
  if (score >= 55) return { label: 'Needs Attention', color: '#EA580C' };
  return { label: 'Consult Doctor', color: '#DC2626' };
}

function formatShortTimestamp(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d
    .toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    .replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
}

/**
 * Pure inline SVG Sparkline tailored for the 4:5 Shareable Report Card (2x2 grid).
 * Renders a soft vertical gradient fill, crisp polyline, and circular data dots,
 * or a balanced subtle horizontal dashed baseline when fewer than 2 points exist.
 */
const CardSparkline: React.FC<{
  values: number[];
  secondaryValues?: number[];
  color: string;
  secondaryColor?: string;
  showEndDotsOnly?: boolean;
}> = ({ values, secondaryValues, color, secondaryColor = '#14B8A6', showEndDotsOnly = false }) => {
  const gradId = useId().replace(/:/g, '');
  const width = 200;
  const height = 38;
  const padX = 6;
  const padY = 7;

  const validPrimary = values.filter((v) => Number.isFinite(v));
  const validSecondary = (secondaryValues || []).filter((v) => Number.isFinite(v));

  if (validPrimary.length < 2) {
    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[36px] block overflow-visible">
        <line
          x1={padX}
          y1={height / 2 + 2}
          x2={width - padX}
          y2={height / 2 + 2}
          stroke="#CBD5E1"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        {validPrimary.length === 1 && (
          <circle
            cx={width / 2}
            cy={height / 2 + 2}
            r="3.8"
            fill={color}
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
        )}
      </svg>
    );
  }

  const pSlice = validPrimary.slice(-8);
  const sSlice = validSecondary.length >= 2 ? validSecondary.slice(-8) : [];
  const allVals = [...pSlice, ...sSlice];
  const minRaw = Math.min(...allVals);
  const maxRaw = Math.max(...allVals);
  const spread = Math.max(8, maxRaw - minRaw);
  const minVal = minRaw - spread * 0.14;
  const maxVal = maxRaw + spread * 0.14;
  const range = Math.max(1, maxVal - minVal);

  const mapPoints = (arr: number[]) =>
    arr.map((v, idx) => ({
      x: Number((padX + (idx / Math.max(1, arr.length - 1)) * (width - padX * 2)).toFixed(1)),
      y: Number((height - padY - ((v - minVal) / range) * (height - padY * 2)).toFixed(1)),
    }));

  const pPts = mapPoints(pSlice);
  const sPts = sSlice.length >= 2 ? mapPoints(sSlice) : [];

  const pLine = pPts.map((p) => `${p.x},${p.y}`).join(' ');
  const sLine = sPts.map((p) => `${p.x},${p.y}`).join(' ');
  const areaD = `M ${pPts[0].x},${height - 1} L ${pPts
    .map((p) => `${p.x},${p.y}`)
    .join(' L ')} L ${pPts[pPts.length - 1].x},${height - 1} Z`;

  const pDots = showEndDotsOnly ? [pPts[pPts.length - 1]] : pPts;
  const sDots = showEndDotsOnly && sPts.length > 0 ? [sPts[sPts.length - 1]] : sPts;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[36px] block overflow-visible">
      <defs>
        <linearGradient id={`grad-${gradId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.18" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>

      <path d={areaD} fill={`url(#grad-${gradId})`} />

      {sPts.length >= 2 && (
        <>
          <polyline
            fill="none"
            stroke={secondaryColor}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={sLine}
          />
          {sDots.map((pt, i) => (
            <circle
              key={`sd-${i}`}
              cx={pt.x}
              cy={pt.y}
              r="3.4"
              fill={secondaryColor}
              stroke="#FFFFFF"
              strokeWidth="1"
            />
          ))}
        </>
      )}

      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pLine}
      />
      {pDots.map((pt, i) => (
        <circle
          key={`pd-${i}`}
          cx={pt.x}
          cy={pt.y}
          r="3.6"
          fill={color}
          stroke="#FFFFFF"
          strokeWidth="1"
        />
      ))}
    </svg>
  );
};

/**
 * Pure inline SVG Health Vitality Score Ring (76x76) with Medical Teal progress sweep
 * and small Vibrant Orange start-cap accent matching the reference card.
 */
const VitalityScoreRingSvg: React.FC<{ score: number; hasLogs: boolean }> = ({ score, hasLogs }) => {
  const size = 76;
  const strokeWidth = 6.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeScore = hasLogs ? Math.max(0, Math.min(100, Math.round(score))) : 0;
  const progressOffset = circumference * (1 - safeScore / 100);

  // Small vibrant orange start-cap accent near top-left (~238deg)
  const accentAngleRad = ((-122 * Math.PI) / 180);
  const accentX = size / 2 + radius * Math.cos(accentAngleRad);
  const accentY = size / 2 + radius * Math.sin(accentAngleRad);

  return (
    <div className="relative w-[76px] h-[76px] flex items-center justify-center shrink-0">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block">
        {/* Background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={strokeWidth}
        />
        {/* Medical Teal sweep */}
        {safeScore > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#14B8A6"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={progressOffset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
        {/* Small Vibrant Orange start-cap dot accent */}
        <circle
          cx={Number(accentX.toFixed(1))}
          cy={Number(accentY.toFixed(1))}
          r="3.2"
          fill="#FF6B2B"
        />
      </svg>

      {/* Center Score Display */}
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span
          style={{ fontFamily: HEADING_FONT }}
          className="text-[22px] font-extrabold text-[#0E1B2C] tracking-[-0.03em]"
        >
          {hasLogs ? safeScore : '—'}
        </span>
        <span className="text-[10px] font-normal text-[#64748B] mt-0.5">/100</span>
      </div>
    </div>
  );
};

/**
 * Dedicated 4:5 Portrait Shareable Family Health Report Card (540x675 logical -> 1080x1350px Retina PNG).
 * Always rendered on crisp white #FFFFFF canvas with plain colored status text (zero pill boxes).
 * Privacy-safe: intentionally excludes medications, phone numbers, and emails.
 */
export const ShareableReportCard = forwardRef<HTMLDivElement, ShareableReportCardProps>(
  ({ member, allReadings, windowReadings, medicines, daysRange, generatedAt }, ref) => {
    const now = useMemo(() => generatedAt || new Date(), [generatedAt]);
    const formattedDate = formatClinicalDate(now);
    const windowTitle = daysRange === 'all' ? 'All Time' : `Past ${daysRange} Days`;

    // Streak & Health Vitality Score (consistent with Summary page)
    const weeklyStreak = useMemo(
      () => computeMemberWeeklyStreak(member.id, allReadings, medicines),
      [member.id, allReadings, medicines]
    );
    const vitality = useMemo(
      () => calculateHealthScore(allReadings, weeklyStreak),
      [allReadings, weeklyStreak]
    );
    const vitalityStatus = getVitalityHeadline(vitality.score, allReadings.length > 0);

    // Windowed metrics
    const bpLogs = useMemo(
      () => windowReadings.filter((r) => r.type === 'bp'),
      [windowReadings]
    );
    const sugarLogs = useMemo(
      () => windowReadings.filter((r) => r.type === 'sugar'),
      [windowReadings]
    );
    const weightLogs = useMemo(
      () => windowReadings.filter((r) => r.type === 'weight' && typeof r.weightKg === 'number'),
      [windowReadings]
    );

    const bpChrono = useMemo(() => [...bpLogs].reverse(), [bpLogs]);
    const avgSys = bpLogs.length
      ? Math.round(bpLogs.reduce((s, r) => s + (r.systolic || 0), 0) / bpLogs.length)
      : null;
    const avgDia = bpLogs.length
      ? Math.round(bpLogs.reduce((s, r) => s + (r.diastolic || 0), 0) / bpLogs.length)
      : null;
    const bpWithPulse = bpLogs.filter((r) => typeof r.pulse === 'number' && (r.pulse || 0) > 0);
    const avgPulse = bpWithPulse.length
      ? Math.round(bpWithPulse.reduce((s, r) => s + (r.pulse || 0), 0) / bpWithPulse.length)
      : null;
    const bpAvgStatus = getCardBpAvgStatus(avgSys, avgDia);

    const fastingLogs = useMemo(
      () => sugarLogs.filter((r) => r.sugarContext === 'fasting'),
      [sugarLogs]
    );
    const avgFasting = fastingLogs.length
      ? Math.round(fastingLogs.reduce((s, r) => s + (r.sugar || 0), 0) / fastingLogs.length)
      : null;
    const fastingStatus = getCardFastingStatus(avgFasting);

    const postMealLogs = useMemo(
      () => sugarLogs.filter((r) => r.sugarContext === 'after_meal'),
      [sugarLogs]
    );
    const randomLogs = useMemo(
      () => sugarLogs.filter((r) => r.sugarContext === 'random' || !r.sugarContext),
      [sugarLogs]
    );

    // Smart fallback for Card 3: if 0 Post-Meal logs but HAS Random Sugar logs, display RANDOM SUGAR AVG
    const useRandomFallback = postMealLogs.length === 0 && randomLogs.length > 0;
    const card3Logs = useRandomFallback ? randomLogs : postMealLogs;
    const card3Title = useRandomFallback ? 'RANDOM SUGAR AVG' : 'POST-MEAL SUGAR AVG';
    const avgCard3Sugar = card3Logs.length
      ? Math.round(card3Logs.reduce((s, r) => s + (r.sugar || 0), 0) / card3Logs.length)
      : null;
    const card3Status = getCardPostMealOrRandomStatus(avgCard3Sugar);

    // Weight & Asian BMI
    const allWeightsSorted = useMemo(
      () =>
        [...allReadings]
          .filter((r) => r.type === 'weight' && typeof r.weightKg === 'number')
          .sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime()),
      [allReadings]
    );
    const latestWindowWeight =
      weightLogs.length > 0 && typeof weightLogs[0].weightKg === 'number'
        ? weightLogs[0].weightKg
        : null;
    const latestOverallWeight = latestWindowWeight ?? (allWeightsSorted[0]?.weightKg ?? null);

    const computeBmiNumber = (kg: number | null): number | null => {
      if (!kg || !member.heightCm || member.heightCm <= 0) return null;
      const hm = member.heightCm / 100;
      return Number((kg / (hm * hm)).toFixed(1));
    };

    const windowBmi = computeBmiNumber(latestWindowWeight);
    const overallBmi = computeBmiNumber(latestOverallWeight);
    const weightCardStatus =
      latestWindowWeight !== null
        ? windowBmi !== null
          ? getCardAsianBmiStatus(windowBmi)
          : { label: 'Recorded', color: '#0D9488' }
        : { label: 'No logs yet', color: STATUS_COLORS.muted };

    // Last recorded single vitals (window first, fallback to overall newest so strip is helpful)
    const allSorted = useMemo(
      () =>
        [...allReadings].sort(
          (a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime()
        ),
      [allReadings]
    );
    const lastBp = bpLogs[0] || allSorted.find((r) => r.type === 'bp') || null;
    const lastSugar = sugarLogs[0] || allSorted.find((r) => r.type === 'sugar') || null;
    const lastWeight = weightLogs[0] || allWeightsSorted[0] || null;
    const lastWeightBmi = computeBmiNumber(lastWeight?.weightKg ?? null);

    // Clean Patient Hero metadata (never undefined, never raw ISO dates)
    const ageYears = computeAgeYears(member.dob);
    const genderLabel = member.gender
      ? member.gender.charAt(0).toUpperCase() + member.gender.slice(1)
      : null;
    const heroLine1Parts = [
      ageYears !== null ? `${ageYears} yrs` : null,
      genderLabel,
      member.relation?.trim() || null,
    ].filter(Boolean);

    const heroLine2Parts = [
      member.heightCm ? `Height ${member.heightCm} cm` : null,
      overallBmi !== null ? `Asian BMI ${overallBmi.toFixed(1)}` : null,
    ].filter(Boolean);

    return (
      <div
        ref={ref}
        id="pehleCURE-share-report-card-export"
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-9999px',
          top: 0,
          width: '540px',
          height: '675px',
          minWidth: '540px',
          maxWidth: '540px',
          minHeight: '675px',
          maxHeight: '675px',
          boxSizing: 'border-box',
          backgroundColor: '#FFFFFF',
          color: '#0E1B2C',
          fontFamily: BODY_FONT,
          fontVariantNumeric: 'tabular-nums',
          padding: '26px 28px 20px 28px',
          zIndex: -9999,
          pointerEvents: 'none',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
        className="bg-white text-[#0E1B2C] text-left select-none"
      >
        {/* ================================================================
            1. TOP HEADER ROW + 2.5px MEDICAL TEAL DIVIDER
           ================================================================ */}
        <div>
          <div className="flex items-center justify-between gap-3 pb-3">
            {/* Left: Official pehleCURE emblem + wordmark + subtitle */}
            <div className="flex items-center gap-2.5">
              <img
                src="/brand/mark-light.png"
                alt="pehleCURE"
                referrerPolicy="no-referrer"
                className="w-[38px] h-[38px] object-contain shrink-0 block"
              />
              <div className="leading-tight">
                <div
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[22px] font-extrabold tracking-[-0.03em] leading-none flex items-baseline"
                >
                  <span className="text-[#0E1B2C]">pehle</span>
                  <span className="text-[#14B8A6]">CURE</span>
                </div>
                <p
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[9px] font-semibold tracking-[0.09em] text-[#64748B] uppercase mt-1"
                >
                  FAMILY HEALTH REPORT CARD
                </p>
              </div>
            </div>

            {/* Right: Reporting Window + Generated Date */}
            <div className="text-right leading-tight shrink-0">
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[14px] font-extrabold text-[#0E1B2C]"
              >
                {windowTitle}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">{formattedDate}</p>
            </div>
          </div>

          {/* Full-width 2.5px Solid Medical Teal Divider */}
          <div className="w-full h-[2.5px] bg-[#14B8A6] rounded-full" />
        </div>

        {/* ================================================================
            2. HERO PATIENT & VITALITY SCORE CARD
           ================================================================ */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[16px] px-4 py-3.5 flex items-center justify-between gap-3">
          {/* Left: Circular Illustrated Avatar + Stacked Patient Info */}
          <div className="flex items-center gap-3.5 min-w-0">
            <MemberAvatar
              member={member}
              size="lg"
              animated={false}
              className="!w-16 !h-16 !bg-[#E6F7F5] !ring-2 !ring-[#14B8A6] !ring-offset-2 !ring-offset-white shrink-0"
            />
            <div className="min-w-0">
              <h2
                style={{ fontFamily: HEADING_FONT }}
                className="text-[20px] font-extrabold text-[#0E1B2C] tracking-[-0.02em] leading-tight truncate"
              >
                {member.name}
              </h2>
              {heroLine1Parts.length > 0 && (
                <p className="text-[11.5px] text-[#475569] mt-1 truncate">
                  {heroLine1Parts.join(' • ')}
                </p>
              )}
              {heroLine2Parts.length > 0 && (
                <p className="text-[11.5px] text-[#475569] mt-0.5 truncate">
                  {heroLine2Parts.join(' • ')}
                </p>
              )}
            </div>
          </div>

          {/* Right: Health Vitality Score Ring + Plain Colored Headline */}
          <div className="flex flex-col items-center shrink-0 pl-1">
            <VitalityScoreRingSvg score={vitality.score} hasLogs={allReadings.length > 0} />
            <span
              style={{ color: vitalityStatus.color, fontFamily: HEADING_FONT }}
              className="text-[10.5px] font-semibold mt-1 whitespace-nowrap"
            >
              {vitalityStatus.label}
            </span>
          </div>
        </div>

        {/* ================================================================
            3. MAIN 2x2 VITALS AVERAGES GRID (PLAIN COLORED STATUS TEXT ONLY)
           ================================================================ */}
        <div className="grid grid-cols-2 gap-3.5">
          {/* Card 1: BLOOD PRESSURE AVG */}
          <div className="bg-white border border-[#E2E8F0] rounded-[16px] px-4 py-3.5 flex flex-col justify-between h-[142px]">
            <div>
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[10px] font-bold tracking-[0.04em] text-[#0E1B2C] uppercase"
              >
                BLOOD PRESSURE AVG
              </p>
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[21px] font-extrabold text-[#0E1B2C] tracking-[-0.02em] leading-tight mt-1"
              >
                {avgSys && avgDia ? (
                  <>
                    {avgSys} / {avgDia}{' '}
                    <span className="text-[12px] font-bold text-[#0E1B2C]">mmHg</span>
                  </>
                ) : (
                  '—'
                )}
              </p>
              <p className="text-[10.5px] text-[#64748B] mt-0.5">
                {avgPulse ? `Pulse ${avgPulse} bpm • ` : ''}
                {bpLogs.length} {bpLogs.length === 1 ? 'log' : 'logs'}
              </p>
              <p
                style={{ color: bpAvgStatus.color }}
                className="text-[11px] font-semibold leading-snug mt-1.5"
              >
                {bpAvgStatus.label}
              </p>
            </div>
            <div className="mt-1">
              <CardSparkline
                values={bpChrono.map((r) => r.systolic || 0)}
                secondaryValues={bpChrono.map((r) => r.diastolic || 0)}
                color="#FF6B2B"
                secondaryColor="#14B8A6"
                showEndDotsOnly
              />
            </div>
          </div>

          {/* Card 2: FASTING SUGAR AVG */}
          <div className="bg-white border border-[#E2E8F0] rounded-[16px] px-4 py-3.5 flex flex-col justify-between h-[142px]">
            <div>
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[10px] font-bold tracking-[0.04em] text-[#0E1B2C] uppercase"
              >
                FASTING SUGAR AVG
              </p>
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[21px] font-extrabold text-[#0E1B2C] tracking-[-0.02em] leading-tight mt-1"
              >
                {avgFasting !== null ? (
                  <>
                    {avgFasting}{' '}
                    <span className="text-[12px] font-bold text-[#0E1B2C]">mg/dL</span>
                  </>
                ) : (
                  '—'
                )}
              </p>
              <p className="text-[10.5px] text-[#64748B] mt-0.5">
                Target &lt; 100 • {fastingLogs.length}{' '}
                {fastingLogs.length === 1 ? 'log' : 'logs'}
              </p>
              <p
                style={{ color: fastingStatus.color }}
                className="text-[11px] font-semibold leading-snug mt-1.5"
              >
                {fastingStatus.label}
              </p>
            </div>
            <div className="mt-1">
              <CardSparkline
                values={[...fastingLogs].reverse().map((r) => r.sugar || 0)}
                color="#14B8A6"
              />
            </div>
          </div>

          {/* Card 3: POST-MEAL SUGAR AVG (Smart fallback to RANDOM SUGAR AVG) */}
          <div className="bg-white border border-[#E2E8F0] rounded-[16px] px-4 py-3.5 flex flex-col justify-between h-[142px]">
            <div>
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[10px] font-bold tracking-[0.04em] text-[#0E1B2C] uppercase"
              >
                {card3Title}
              </p>
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[21px] font-extrabold text-[#0E1B2C] tracking-[-0.02em] leading-tight mt-1"
              >
                {avgCard3Sugar !== null ? (
                  <>
                    {avgCard3Sugar}{' '}
                    <span className="text-[12px] font-bold text-[#0E1B2C]">mg/dL</span>
                  </>
                ) : (
                  '—'
                )}
              </p>
              <p className="text-[10.5px] text-[#64748B] mt-0.5">
                Target &lt; 140 • {card3Logs.length} {card3Logs.length === 1 ? 'log' : 'logs'}
              </p>
              <p
                style={{ color: card3Status.color }}
                className="text-[11px] font-semibold leading-snug mt-1.5"
              >
                {card3Status.label}
              </p>
            </div>
            <div className="mt-1">
              <CardSparkline
                values={[...card3Logs].reverse().map((r) => r.sugar || 0)}
                color="#10B981"
              />
            </div>
          </div>

          {/* Card 4: WEIGHT & ASIAN BMI */}
          <div className="bg-white border border-[#E2E8F0] rounded-[16px] px-4 py-3.5 flex flex-col justify-between h-[142px]">
            <div>
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[10px] font-bold tracking-[0.04em] text-[#0E1B2C] uppercase"
              >
                WEIGHT &amp; ASIAN BMI
              </p>
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[21px] font-extrabold text-[#0E1B2C] tracking-[-0.02em] leading-tight mt-1"
              >
                {latestWindowWeight !== null ? (
                  <>
                    {latestWindowWeight}{' '}
                    <span className="text-[12px] font-bold text-[#0E1B2C]">kg</span>
                  </>
                ) : (
                  '—'
                )}
              </p>
              <p className="text-[10.5px] text-[#64748B] mt-0.5">
                {windowBmi !== null ? `BMI ${windowBmi.toFixed(1)} • ` : ''}
                {weightLogs.length} {weightLogs.length === 1 ? 'log' : 'logs'}
              </p>
              <p
                style={{ color: weightCardStatus.color }}
                className="text-[11px] font-semibold leading-snug mt-1.5"
              >
                {weightCardStatus.label}
              </p>
            </div>
            <div className="mt-1">
              <CardSparkline
                values={[...weightLogs].reverse().map((r) => r.weightKg || 0)}
                color="#14B8A6"
              />
            </div>
          </div>
        </div>

        {/* ================================================================
            4. BOTTOM STRIP: LAST RECORDED VITALS + 7-DAY STREAK
           ================================================================ */}
        <div className="bg-white border border-[#E2E8F0] rounded-[16px] px-4 py-3.5">
          {/* Strip Header Row */}
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h3
              style={{ fontFamily: HEADING_FONT }}
              className="text-[10.5px] font-extrabold tracking-[0.04em] text-[#0E1B2C] uppercase"
            >
              LAST RECORDED VITALS
            </h3>
            <span
              style={{
                color: weeklyStreak > 0 ? '#D97706' : '#64748B',
                fontFamily: HEADING_FONT,
              }}
              className="text-[10.5px] font-semibold whitespace-nowrap"
            >
              {weeklyStreak > 0 ? `${weeklyStreak}-Day Streak • Active` : 'Start Tracking Today'}
            </span>
          </div>

          {/* 3-Column Divider Grid */}
          <div className="grid grid-cols-3 divide-x divide-[#E2E8F0]">
            {/* Col 1: Blood Pressure */}
            <div className="pr-2.5">
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[8.5px] font-bold tracking-[0.04em] text-[#64748B] uppercase"
              >
                BLOOD PRESSURE
              </p>
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[13.5px] font-extrabold text-[#0E1B2C] leading-tight mt-0.5"
              >
                {lastBp?.systolic && lastBp?.diastolic ? (
                  <>
                    {lastBp.systolic} / {lastBp.diastolic}{' '}
                    <span className="text-[10px] font-bold">mmHg</span>
                  </>
                ) : (
                  '—'
                )}
              </p>
              <p className="text-[9px] text-[#64748B] mt-0.5 truncate">
                {lastBp
                  ? `${lastBp.pulse ? `${lastBp.pulse} bpm • ` : ''}${formatShortTimestamp(lastBp.takenAt)}`
                  : 'Not recorded'}
              </p>
              <p
                style={{
                  color: getCardBpShortStatus(lastBp?.systolic, lastBp?.diastolic).color,
                }}
                className="text-[10px] font-semibold mt-0.5 truncate"
              >
                {getCardBpShortStatus(lastBp?.systolic, lastBp?.diastolic).label}
              </p>
            </div>

            {/* Col 2: Blood Sugar */}
            <div className="px-2.5">
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[8.5px] font-bold tracking-[0.04em] text-[#64748B] uppercase"
              >
                BLOOD SUGAR
              </p>
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[13.5px] font-extrabold text-[#0E1B2C] leading-tight mt-0.5"
              >
                {lastSugar?.sugar ? (
                  <>
                    {lastSugar.sugar} <span className="text-[10px] font-bold">mg/dL</span>
                  </>
                ) : (
                  '—'
                )}
              </p>
              <p className="text-[9px] text-[#64748B] mt-0.5 truncate">
                {lastSugar
                  ? `${formatSugarContextLabel(lastSugar.sugarContext)} • ${formatShortTimestamp(lastSugar.takenAt)}`
                  : 'Not recorded'}
              </p>
              <p
                style={{
                  color: getCardSugarShortStatus(lastSugar?.sugar, lastSugar?.sugarContext).color,
                }}
                className="text-[10px] font-semibold mt-0.5 truncate"
              >
                {getCardSugarShortStatus(lastSugar?.sugar, lastSugar?.sugarContext).label}
              </p>
            </div>

            {/* Col 3: Body Weight */}
            <div className="pl-2.5">
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[8.5px] font-bold tracking-[0.04em] text-[#64748B] uppercase"
              >
                BODY WEIGHT
              </p>
              <p
                style={{ fontFamily: HEADING_FONT }}
                className="text-[13.5px] font-extrabold text-[#0E1B2C] leading-tight mt-0.5"
              >
                {lastWeight?.weightKg ? (
                  <>
                    {lastWeight.weightKg} <span className="text-[10px] font-bold">kg</span>
                  </>
                ) : (
                  '—'
                )}
              </p>
              <p className="text-[9px] text-[#64748B] mt-0.5 truncate">
                {lastWeight
                  ? `${lastWeightBmi !== null ? `BMI ${lastWeightBmi.toFixed(1)} • ` : ''}${formatShortTimestamp(lastWeight.takenAt)}`
                  : 'Not recorded'}
              </p>
              <p
                style={{
                  color: lastWeight
                    ? lastWeightBmi !== null
                      ? getCardAsianBmiStatus(lastWeightBmi).color
                      : '#0D9488'
                    : STATUS_COLORS.muted,
                }}
                className="text-[10px] font-semibold mt-0.5 truncate"
              >
                {lastWeight
                  ? lastWeightBmi !== null
                    ? getCardAsianBmiStatus(lastWeightBmi).label
                    : 'Recorded'
                  : 'No logs yet'}
              </p>
            </div>
          </div>
        </div>

        {/* ================================================================
            5. MINIMAL BOTTOM FOOTER
           ================================================================ */}
        <div className="pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between text-[10px]">
          <span className="text-[#64748B]">
            For tracking &amp; awareness only. Not medical advice.
          </span>
          <span
            style={{ fontFamily: HEADING_FONT }}
            className="font-semibold text-[#0D9488]"
          >
            pehlecure.com
          </span>
        </div>
      </div>
    );
  }
);

ShareableReportCard.displayName = 'ShareableReportCard';
