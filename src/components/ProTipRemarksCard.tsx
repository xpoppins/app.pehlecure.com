import { Check } from 'lucide-react';
import React from 'react';

export interface ProTipRemarksCardProps {
  type: 'bp' | 'sugar';
  value: string;
  onChange: (next: string) => void;
  language?: 'en' | 'hi';
  compact?: boolean;
}

const BP_CHIPS = [
  'Sitting position',
  'Lying down',
  'Standing position',
  'After 5-min rest',
  'Left arm',
  'Right arm',
  'Feeling dizzy',
] as const;

const SUGAR_CHIPS = [
  'Fasting / Before Food',
  '2 hrs Post-Meal',
  'After Breakfast',
  'After Lunch',
  'Before Dinner',
  'Random / Mid-day',
  'Feeling tired',
] as const;

const MAX_LENGTH = 150;

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasChip(text: string, chip: string): boolean {
  if (!text) return false;
  return text.toLowerCase().includes(chip.toLowerCase());
}

function toggleChipInRemark(prev: string, chip: string): string {
  if (hasChip(prev, chip)) {
    const pattern = new RegExp(`(?:,\\s*)?${escapeRegExp(chip)}`, 'i');
    return prev
      .replace(pattern, '')
      .replace(/,\s*,+/g, ', ')
      .replace(/^\s*,\s*|\s*,\s*$/g, '')
      .trim();
  }

  const trimmed = prev.trim().replace(/,\s*$/, '');
  const next = trimmed ? `${trimmed}, ${chip}` : chip;
  return next.length <= MAX_LENGTH ? next : prev;
}

export const ProTipRemarksCard: React.FC<ProTipRemarksCardProps> = ({
  type,
  value,
  onChange,
  language = 'en',
  compact = false,
}) => {
  const chips = type === 'bp' ? BP_CHIPS : SUGAR_CHIPS;

  const proTipText =
    type === 'bp'
      ? language === 'hi'
        ? 'सीधे बैठकर, पैर ज़मीन पर टिकाकर और 5 मिनट आराम के बाद बांह को दिल के स्तर पर रखकर बीपी नापें।'
        : 'Measure while sitting upright, feet flat on the floor, resting arm at heart level after 5 mins of rest.'
      : language === 'hi'
      ? 'खाली पेट (Fasting) जांच रात भर 8–10 घंटे के आराम के बाद और खाने के बाद (Post-meal) पहले कौर के 2 घंटे बाद सबसे सटीक होती है।'
      : 'Fasting is best after 8–10 hrs of overnight rest. Post-meal is 2 hrs after first bite.';

  return (
    <div
      className={`bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200/60 dark:border-teal-800/50 rounded-2xl transition-all text-left ${
        compact ? 'p-3.5 mb-3' : 'p-4 sm:p-5 mt-4 mb-3'
      }`}
    >
      {/* Card Header */}
      <h3 className="font-semibold text-[#0E1B2C] dark:text-neutral-200 text-sm flex items-center gap-1.5 mb-2.5 font-heading">
        <span aria-hidden="true">💡</span>
        <span>
          {language === 'hi'
            ? 'प्रो टिप और टिप्पणी (वैकल्पिक)'
            : 'Pro Tip & Remarks (Optional)'}
        </span>
      </h3>

      {/* Contextual Pro Tip Banner */}
      <p className="text-slate-600 dark:text-slate-300 text-xs leading-relaxed bg-teal-500/5 dark:bg-teal-500/10 px-3 py-2 rounded-xl mb-3">
        <span className="font-semibold text-[#0E1B2C] dark:text-neutral-100">
          💡 {language === 'hi' ? 'प्रो टिप:' : 'Pro Tip:'}
        </span>{' '}
        {proTipText}
      </p>

      {/* Quick-Tap Contextual Suggestion Chips */}
      <div className="flex flex-wrap gap-1.5 mb-3" role="group" aria-label="Quick remark suggestions">
        {chips.map((chip) => {
          const active = hasChip(value, chip);
          return (
            <button
              key={chip}
              type="button"
              onClick={() => onChange(toggleChipInRemark(value, chip))}
              aria-pressed={active}
              className={`inline-flex items-center gap-1 border cursor-pointer text-xs py-1.5 px-3 rounded-full transition-all active:scale-95 select-none ${
                active
                  ? 'bg-[#0D9488] text-white border-transparent font-medium shadow-sm'
                  : 'bg-white dark:bg-neutral-900 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-800 hover:bg-slate-50 dark:hover:bg-neutral-800'
              }`}
            >
              {active && <Check className="w-3 h-3 shrink-0" strokeWidth={2.75} />}
              <span>{chip}</span>
            </button>
          );
        })}
      </div>

      {/* Optional Remarks Textarea */}
      <div>
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value.slice(0, MAX_LENGTH))}
          placeholder={
            language === 'hi'
              ? 'टिप्पणी, लक्षण या नोट जोड़ें (वैकल्पिक)... जैसे सुबह की सैर के बाद'
              : 'Add remarks, symptoms, or notes (optional)... e.g. After morning walk'
          }
          maxLength={MAX_LENGTH}
          rows={2}
          aria-label={language === 'hi' ? 'टिप्पणी या नोट (वैकल्पिक)' : 'Remarks or notes (optional)'}
          className="w-full text-sm bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 focus:outline-none rounded-xl p-2.5 resize-none text-slate-800 dark:text-neutral-200 placeholder-slate-400 dark:placeholder-neutral-500"
        />
        <div className="flex items-center justify-end gap-1 mt-1 text-[11px] font-medium text-slate-400 dark:text-neutral-500 tabular-nums">
          <span aria-hidden="true">✎</span>
          <span>
            {value.length} / {MAX_LENGTH}
          </span>
        </div>
      </div>
    </div>
  );
};
