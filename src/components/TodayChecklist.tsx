import { Check, Droplets, Flame, Footprints, Heart } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';

export const TodayChecklist: React.FC = () => {
  const { language } = usePreferences();
  const [items, setItems] = useState<api.ChecklistItem[]>([]);

  useEffect(() => {
    setItems(api.getTodayChecklist());
  }, []);

  const handleToggle = (id: string) => {
    const updated = api.toggleChecklistItem(id);
    setItems(updated);
  };

  const completedCount = items.filter((i) => i.completed).length;

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'sugar':
        return <Flame className="w-4 h-4 text-[#0D9488] dark:text-[#14B8A6]" />;
      case 'bp':
        return <Heart className="w-4 h-4 text-[#EF4444]" />;
      case 'water':
        return <Droplets className="w-4 h-4 text-[#3B82F6]" />;
      case 'walk':
      default:
        return <Footprints className="w-4 h-4 text-[#10B981]" />;
    }
  };

  return (
    <div className="card-apple p-5 space-y-3.5 transition-colors">
      <div className="flex items-center justify-between pb-3 border-b border-slate-900/[0.07] dark:border-[#222224]">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
            {language === 'hi' ? 'दैनिक स्वास्थ्य चेकलिस्ट' : 'Daily Wellness Routine'}
          </h3>
          <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
            {completedCount} of {items.length} {language === 'hi' ? 'कार्य पूरे हुए' : 'completed'}
          </p>
        </div>

        <div className="px-2.5 py-1 rounded-full bg-[#E6F7F5] dark:bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#14B8A6] text-xs font-bold tabular-nums">
          {Math.round((completedCount / (items.length || 1)) * 100)}%
        </div>
      </div>

      <div className="divide-y divide-slate-900/[0.06] dark:divide-[#222224]">
        {items.map((item) => (
          <div
            key={item.id}
            onClick={() => handleToggle(item.id)}
            className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#F2F2F7] dark:bg-[#141414] flex items-center justify-center shrink-0">
                {getCategoryIcon(item.category)}
              </div>
              <span
                className={`text-sm font-medium leading-snug truncate transition-colors ${
                  item.completed
                    ? 'line-through text-[#94A3B8]'
                    : 'text-[#0E1B2C] dark:text-[#F8FAFC] group-hover:text-[#0D9488] dark:group-hover:text-[#14B8A6]'
                }`}
              >
                {language === 'hi' ? item.textHi || item.titleHi : item.text || item.title}
              </span>
            </div>

            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center transition-all shrink-0 ${
                item.completed
                  ? 'bg-[#10B981] text-white'
                  : 'border-2 border-slate-300 dark:border-[#3A3A3C] bg-white dark:bg-[#141414]'
              }`}
            >
              {item.completed && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
