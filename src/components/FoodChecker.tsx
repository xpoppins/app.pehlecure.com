import { AlertOctagon, AlertTriangle, CheckCircle2, Search, Utensils } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import * as api from '../api/client';
import { usePreferences } from '../context/PreferencesContext';
import { FoodItem, HealthStatus } from '../types';

export const FoodChecker: React.FC = () => {
  const { language } = usePreferences();
  const [query, setQuery] = useState('');
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchFoods = async () => {
      setLoading(true);
      try {
        const res = await api.searchFood(query);
        if (active) setFoods(res);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchFoods();
    return () => {
      active = false;
    };
  }, [query]);

  const getTrafficIcon = (status: HealthStatus) => {
    const s = status === 'amber' ? 'yellow' : status;
    switch (s) {
      case 'green':
        return <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" strokeWidth={2.2} />;
      case 'yellow':
        return <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0" strokeWidth={2.2} />;
      case 'red':
        return <AlertOctagon className="w-5 h-5 text-[#EF4444] shrink-0" strokeWidth={2.2} />;
      default:
        return <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" strokeWidth={2.2} />;
    }
  };

  const getTrafficBadge = (status: HealthStatus) => {
    const s = status === 'amber' ? 'yellow' : status;
    switch (s) {
      case 'green':
        return {
          bg: 'bg-[#DCFCE7] dark:bg-[#10B981]/15',
          text: 'text-[#047857] dark:text-[#6EE7B7]',
          label: language === 'hi' ? 'अच्छा (Safe)' : 'Safe / Good',
        };
      case 'yellow':
        return {
          bg: 'bg-[#FEF3C7] dark:bg-[#F59E0B]/15',
          text: 'text-[#B45309] dark:text-[#FCD34D]',
          label: language === 'hi' ? 'कम मात्रा (Moderate)' : 'Moderate portion',
        };
      case 'red':
        return {
          bg: 'bg-[#FEE2E2] dark:bg-[#EF4444]/15',
          text: 'text-[#B91C1C] dark:text-[#FCA5A5]',
          label: language === 'hi' ? 'परहेज करें (Limit)' : 'Limit / Avoid',
        };
      default:
        return {
          bg: 'bg-[#DCFCE7] dark:bg-[#10B981]/15',
          text: 'text-[#047857] dark:text-[#6EE7B7]',
          label: language === 'hi' ? 'अच्छा (Safe)' : 'Safe / Good',
        };
    }
  };

  return (
    <div className="card-apple p-5 sm:p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
          <Utensils className="w-5 h-5" strokeWidth={2} />
        </div>
        <div>
          <h3 className="text-[17px] font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
            {language === 'hi' ? 'भारतीय आहार जांच (Food Safety Guide)' : 'Indian Food Safety Checker'}
          </h3>
          <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">
            {language === 'hi'
              ? 'देखें क्या खाना BP और शुगर के लिए अनुकूल है'
              : 'Elder-friendly guidance for diabetes & blood pressure'}
          </p>
        </div>
      </div>

      {/* iOS Search Input */}
      <div className="relative mb-4">
        <label htmlFor="food-search" className="sr-only">
          Search food
        </label>
        <input
          id="food-search"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            language === 'hi'
              ? 'खोजें: पराठा, खीर, करेला, चाय...'
              : 'Search Indian meals: Dal, Roti, Paratha, Karela, Rice...'
          }
          className="w-full min-h-[50px] rounded-2xl bg-[#F2F2F7] dark:bg-[#141414] border border-slate-900/[0.08] dark:border-[#222224] pl-11 pr-16 text-sm sm:text-base font-medium text-[#0E1B2C] dark:text-[#F8FAFC] placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8] focus:border-[#0D9488] focus:bg-white dark:focus:bg-[#141414] transition-all"
        />
        <Search className="w-5 h-5 text-[#64748B] dark:text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF] hover:underline cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      {/* Results List */}
      <div className="divide-y divide-slate-900/[0.07] dark:divide-[#222224]">
        {loading ? (
          <div className="p-4 text-center text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
            Checking food info...
          </div>
        ) : foods.length === 0 ? (
          <div className="p-5 text-center text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] bg-[#F8FAFC] dark:bg-[#141414] rounded-2xl">
            {language === 'hi'
              ? 'कोई भोजन नहीं मिला। कृपया दूसरा नाम लिखकर देखें।'
              : 'No matching foods found. Try searching simple words like Dal, Rice, Tea.'}
          </div>
        ) : (
          foods.map((food) => {
            const badge = getTrafficBadge(food.status);
            return (
              <div key={food.id} className="py-3.5 first:pt-1 last:pb-1">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    {getTrafficIcon(food.status)}
                    <h4 className="text-base font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                      {language === 'hi' && food.nameHi ? food.nameHi : food.name}
                    </h4>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${badge.bg} ${badge.text}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <p className="text-sm font-semibold text-[#0D9488] dark:text-[#2DD4BF] mt-1.5">
                  {language === 'hi' ? food.portionAdviceHi : food.portionAdvice}
                </p>

                <p className="text-xs sm:text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                  {language === 'hi' ? food.noteHi : food.note}
                </p>
              </div>
            );
          })
        )}
      </div>

      <p className="text-[11px] text-[#94A3B8] mt-4 text-center italic">
        {language === 'hi'
          ? 'केवल रिकॉर्ड और जानकारी के लिए। यह डॉक्टरी सलाह नहीं है।'
          : 'For tracking only. Not medical advice. Always check with your doctor.'}
      </p>
    </div>
  );
};
