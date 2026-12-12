import { Check, Plus } from 'lucide-react';
import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BigButton } from '../components/BigButton';
import { StatusCard } from '../components/StatusCard';
import { TopHeader } from '../components/TopHeader';
import { usePreferences } from '../context/PreferencesContext';
import { Reading } from '../types';

export const ReadingResult: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { language } = usePreferences();

  const reading: Reading | undefined = location.state?.reading;
  const memberName: string = location.state?.memberName || 'Family Member';

  if (!reading) {
    return (
      <div className="min-h-screen bg-[#F2F2F7] dark:bg-black p-6 flex flex-col items-center justify-center max-w-md mx-auto">
        <p className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">No reading found.</p>
        <button
          onClick={() => navigate('/')}
          className="mt-4 px-6 py-3 bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-xl font-semibold cursor-pointer"
        >
          Go to Home
        </button>
      </div>
    );
  }

  let headline = '';
  let subValue = '';
  let unit = '';

  if (reading.type === 'bp') {
    headline = `${reading.systolic} / ${reading.diastolic}`;
    unit = 'mmHg';
    if (reading.pulse) {
      subValue = language === 'hi' ? `धड़कन (Pulse): ${reading.pulse} bpm` : `Pulse: ${reading.pulse} bpm`;
    }
  } else if (reading.type === 'sugar') {
    headline = `${reading.sugar}`;
    unit = 'mg/dL';
    const ctx = reading.sugarContext === 'fasting'
      ? (language === 'hi' ? 'खाली पेट (Fasting)' : 'Before food (Fasting)')
      : reading.sugarContext === 'after_meal'
      ? (language === 'hi' ? 'खाने के बाद' : 'After meal')
      : (language === 'hi' ? 'दिन में कभी भी' : 'Anytime');
    subValue = ctx;
  } else if (reading.type === 'weight') {
    headline = `${reading.weightKg}`;
    unit = 'kg';
  }

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black pb-24 pb-safe transition-colors">
      <TopHeader />

      <main className="max-w-md md:max-w-lg mx-auto px-4 py-6 space-y-6">
        <div className="text-center">
          <span className="inline-flex px-3.5 py-1 rounded-full text-xs font-semibold bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF]">
            {memberName}
          </span>
          <h2 className="text-[28px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight mt-2">
            {language === 'hi' ? 'माप सुरक्षित हो गया' : 'Reading Saved!'}
          </h2>
          <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1 tabular-nums">
            {new Date(reading.takenAt).toLocaleString()}
          </p>
        </div>

        <StatusCard
          status={reading.status}
          headlineValue={headline}
          unit={unit}
          subValue={subValue}
          explanation={reading.statusText}
          title={
            reading.type === 'bp'
              ? language === 'hi'
                ? 'रक्तचाप परिणाम'
                : 'Blood Pressure Result'
              : reading.type === 'sugar'
              ? language === 'hi'
                ? 'शुगर परिणाम'
                : 'Blood Sugar Result'
              : language === 'hi'
              ? 'वज़न परिणाम'
              : 'Weight Result'
          }
        />

        {reading.note && reading.note.trim() && (
          <div className="rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-800/50 px-4 py-3 flex items-start gap-2 text-left">
            <span aria-hidden="true" className="text-sm shrink-0 mt-0.5">
              💬
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0D9488] dark:text-teal-400">
                {language === 'hi' ? 'सहेजी गई टिप्पणी' : 'Saved Remark'}
              </p>
              <p className="text-sm italic text-[#0E1B2C] dark:text-neutral-200 break-words mt-0.5">
                &ldquo;{reading.note.trim()}&rdquo;
              </p>
            </div>
          </div>
        )}

        <div className="space-y-3 pt-2">
          <BigButton
            variant="primary"
            onClick={() => navigate('/')}
            icon={<Check className="w-7 h-7" strokeWidth={2.75} />}
          >
            {language === 'hi' ? 'हो गया (Done)' : 'Done'}
          </BigButton>

          <div className="text-center">
            <button
              type="button"
              onClick={() => navigate(`/add-reading?memberId=${reading.memberId}`)}
              className="inline-flex items-center gap-1.5 text-base font-semibold text-[#FF6B2B] hover:underline py-2 px-4 cursor-pointer"
            >
              <Plus className="w-5 h-5" strokeWidth={2.5} />
              <span>{language === 'hi' ? 'एक और माप दर्ज करें' : 'Add another reading'}</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
