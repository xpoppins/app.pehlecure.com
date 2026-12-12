import { Calendar, Check, Flame } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { usePreferences } from '../context/PreferencesContext';
import { HealthScoreDetails } from '../types';

export interface WeeklyStreakDay {
  /** Short weekday label (M, T, W, T, F, S, S) */
  label: string;
  /** Local ISO date string (YYYY-MM-DD) for tooltip clarity */
  dateKey: string;
  /** True when the member logged a reading, medicine, or routine item on this day */
  completed: boolean;
  /** True for today's slot in the current 7-day cycle */
  isToday: boolean;
}

export interface StreakMetrics {
  /** 7-day cycle (Mon -> Sun) that automatically resets every 7 days on Monday */
  weekDays: WeeklyStreakDay[];
  /** Number of completed days in the current 7-day cycle (0..7) */
  weeklyCompleted: number;
  /** Number of unique active tracking days in the current calendar month */
  monthlyCompleted: number;
  /** Total days in the current calendar month (28..31) */
  daysInMonth: number;
  /** Monthly consistency percentage (0..100) */
  monthlyScorePercent: number;
  /** Short current month label (e.g., "Dec" or "दिसं") */
  monthLabel: string;
}

interface ScoreRingProps {
  scoreDetails: HealthScoreDetails;
  streakDays?: number;
  streakMetrics?: StreakMetrics;
}

const WEEK_DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

export const ScoreRing: React.FC<ScoreRingProps> = ({
  scoreDetails,
  streakDays = 0,
  streakMetrics,
}) => {
  const { language } = usePreferences();
  const [animatedScore, setAnimatedScore] = useState(0);

  useEffect(() => {
    let start = 0;
    const end = scoreDetails.score;
    const duration = 650;
    const stepTime = 16;
    const totalSteps = duration / stepTime;
    const increment = (end - start) / totalSteps;

    const timer = setInterval(() => {
      start += increment;
      if (start >= end) {
        setAnimatedScore(end);
        clearInterval(timer);
      } else {
        setAnimatedScore(Math.floor(start));
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, [scoreDetails.score]);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const isNoData =
    scoreDetails.category === 'New Member' ||
    (scoreDetails.greenCount === 0 &&
      scoreDetails.amberCount === 0 &&
      scoreDetails.redCount === 0);

  const progress = isNoData ? 0 : (animatedScore / 100) * circumference;
  const strokeDashoffset = circumference - progress;

  // Fallback if streakMetrics isn't passed directly
  const clampedFallback = Math.max(0, Math.min(7, streakDays));
  const todayIdx = (new Date().getDay() + 6) % 7;
  const displayWeekDays: WeeklyStreakDay[] =
    streakMetrics?.weekDays && streakMetrics.weekDays.length === 7
      ? streakMetrics.weekDays
      : WEEK_DAY_LABELS.map((label, idx) => ({
          label,
          dateKey: '',
          completed: idx < clampedFallback,
          isToday: idx === todayIdx,
        }));

  const weeklyCompleted =
    streakMetrics?.weeklyCompleted ??
    displayWeekDays.filter((d) => d.completed).length;

  const now = new Date();
  const daysInMonth =
    streakMetrics?.daysInMonth ??
    new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const monthlyCompleted = streakMetrics?.monthlyCompleted ?? weeklyCompleted;
  const monthlyScorePercent =
    streakMetrics?.monthlyScorePercent ??
    Math.round((monthlyCompleted / Math.max(1, daysInMonth)) * 100);
  const monthLabel =
    streakMetrics?.monthLabel ??
    now.toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-US', {
      month: 'short',
    });

  return (
    <div className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] shadow-[0_2px_12px_rgba(15,23,42,0.04)] p-5 flex flex-col justify-between gap-4 h-full transition-colors">
      <h2 className="text-[15px] sm:text-base font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
        {language === 'hi' ? 'स्वास्थ्य स्कोर व स्ट्रीक' : 'Health Vitality & Streak'}
      </h2>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 my-auto">
        {/* Left: Compact Vitality Ring + Score & Headline */}
        <div className="flex items-center gap-4 min-w-0 flex-1">
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
              <defs>
                <linearGradient id="scoreRingTealGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#14B8A6" />
                  <stop offset="100%" stopColor="#0D9488" />
                </linearGradient>
              </defs>
              <circle
                cx="40"
                cy="40"
                r={radius}
                className="stroke-[#E5E5EA] dark:stroke-[#1E293B]"
                strokeWidth="7.5"
                fill="none"
              />
              <circle
                cx="40"
                cy="40"
                r={radius}
                stroke="url(#scoreRingTealGrad)"
                strokeWidth="7.5"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="none"
                style={{ transition: 'stroke-dashoffset 0.65s ease-out' }}
              />
            </svg>
          </div>

          <div className="min-w-0">
            {isNoData ? (
              <>
                <p className="text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading leading-tight">
                  {language === 'hi' ? 'निगरानी के लिए तैयार' : 'Ready to Track'}
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-1 leading-snug">
                  {language === 'hi'
                    ? 'स्वास्थ्य स्कोर सक्रिय करने के लिए पहली रीडिंग दर्ज करें।'
                    : 'Log your first vital reading to unlock your score.'}
                </p>
              </>
            ) : (
              <>
                <div className="flex items-baseline gap-1 tabular-nums">
                  <span className="text-[30px] font-extrabold text-[#0D9488] dark:text-[#14B8A6] leading-none tracking-tight">
                    {animatedScore}
                  </span>
                  <span className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                    /100
                  </span>
                </div>
                <p className="text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC] mt-1.5 leading-snug">
                  {language === 'hi'
                    ? `${scoreDetails.category === 'Excellent' ? 'शानदार' : 'संतुलित'} नियंत्रण`
                    : `${scoreDetails.category} Control`}
                </p>
                <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] mt-0.5 leading-snug line-clamp-2">
                  {language === 'hi'
                    ? 'पिछले 7 दिनों में स्थिर'
                    : 'Stable over last 7 days'}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Hairline Divider */}
        <div className="hidden sm:block w-px h-24 bg-slate-900/[0.08] dark:bg-white/10 shrink-0" />

        {/* Right: Monthly Streak Score (Above) + Auto-Resetting 7-Day Streak Box */}
        <div className="flex flex-col gap-2 shrink-0">
          {/* Monthly Streak Score Bar */}
          <div className="rounded-xl bg-[#F0FDFA] dark:bg-teal-950/35 border border-teal-200/70 dark:border-teal-900/50 px-3.5 py-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0F766E] dark:text-teal-300">
              <Calendar className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#14B8A6] shrink-0" />
              <span>
                {language === 'hi'
                  ? `${monthLabel} मासिक स्ट्रीक`
                  : `${monthLabel} Monthly`}
              </span>
            </div>

            <div className="flex items-center gap-1.5 tabular-nums">
              <span className="text-xs font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC]">
                {monthlyCompleted}/{daysInMonth}
              </span>
              <span className="px-1.5 py-0.5 rounded-md bg-teal-600/12 dark:bg-teal-400/15 text-[10px] font-bold text-[#0D9488] dark:text-[#14B8A6]">
                {monthlyScorePercent}%
              </span>
            </div>
          </div>

          {/* 7-Day Weekly Auto-Resetting Streak Inset Box */}
          <div className="rounded-2xl bg-[#FFF7ED] dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-900/40 px-4 py-3">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#C2410C] dark:text-amber-300 tabular-nums">
                <Flame className="w-4 h-4 text-[#FF6B2B] shrink-0" strokeWidth={2.2} />
                <span>
                  {language === 'hi'
                    ? `${weeklyCompleted}/7-दिन स्ट्रीक`
                    : `${weeklyCompleted}/7-Day Streak`}
                </span>
              </div>
              <span className="text-[10px] font-semibold text-[#9A3412]/75 dark:text-amber-300/70">
                {language === 'hi' ? '7-दिन चक्र' : '7-Day Cycle'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {displayWeekDays.map((day, idx) => {
                const statusTitle = day.dateKey
                  ? `${day.dateKey} • ${day.completed ? 'Tracked' : day.isToday ? 'Today (Pending)' : 'Not tracked'}`
                  : undefined;

                return (
                  <div
                    key={day.dateKey || idx}
                    title={statusTitle}
                    className="flex flex-col items-center gap-1"
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                        day.completed
                          ? 'bg-[#0D9488] text-white shadow-2xs'
                          : day.isToday
                          ? 'bg-white dark:bg-amber-950/70 ring-2 ring-[#FF6B2B]/70 text-transparent'
                          : 'bg-[#EDE3D5] dark:bg-amber-950/60 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={3} />
                    </span>
                    <span
                      className={`text-[10px] ${
                        day.isToday
                          ? 'font-extrabold text-[#C2410C] dark:text-amber-300'
                          : 'font-semibold text-[#64748B] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

