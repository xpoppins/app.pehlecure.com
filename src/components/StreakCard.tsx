import { Award, Check, Flame } from 'lucide-react';
import React from 'react';
import { usePreferences } from '../context/PreferencesContext';

interface StreakCardProps {
  streakDays?: number;
}

export const StreakCard: React.FC<StreakCardProps> = ({ streakDays = 5 }) => {
  const { language } = usePreferences();

  const days = [
    { label: 'M', active: true },
    { label: 'T', active: true },
    { label: 'W', active: true },
    { label: 'T', active: true },
    { label: 'F', active: true },
    { label: 'S', active: false },
    { label: 'S', active: false },
  ];

  return (
    <div className="card-apple p-5 transition-colors">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#FFF1EB] dark:bg-[#FF6B2B]/15 text-[#FF6B2B] flex items-center justify-center shrink-0">
            <Flame className="w-6 h-6 fill-current" />
          </div>
          <div>
            <h4 className="text-base sm:text-lg font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tabular-nums">
              {streakDays} {language === 'hi' ? 'दिनों का सिलसिला' : 'Days in a Row'}
            </h4>
            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
              {language === 'hi'
                ? 'नियमित जांच सेहत को बेहतर रखती है'
                : 'Consistent daily tracking helps you & your doctor'}
            </p>
          </div>
        </div>

        <div className="px-2.5 py-1 rounded-full bg-[#DCFCE7] dark:bg-emerald-500/15 text-[#047857] dark:text-emerald-300 text-xs font-semibold shrink-0 flex items-center gap-1">
          <Award className="w-3.5 h-3.5" />
          <span>Active</span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-1.5 mt-4 pt-3.5 border-t border-slate-900/[0.07] dark:border-[#222224]">
        {days.map((d, idx) => (
          <div key={idx} className="flex flex-col items-center gap-1">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                d.active
                  ? 'bg-[#0D9488] text-white'
                  : 'bg-[#F2F2F7] dark:bg-[#141414] text-[#94A3B8]'
              }`}
            >
              {d.active ? <Check className="w-4 h-4" strokeWidth={2.5} /> : d.label}
            </div>
            <span className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA]">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
