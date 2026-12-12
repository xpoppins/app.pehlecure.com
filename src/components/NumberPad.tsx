import { Delete } from 'lucide-react';
import React from 'react';
import { usePreferences } from '../context/PreferencesContext';

interface NumberPadProps {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  allowDecimal?: boolean;
}

export const NumberPad: React.FC<NumberPadProps> = ({
  onDigit,
  onBackspace,
  onClear,
  allowDecimal = false,
}) => {
  const { language } = usePreferences();

  const handlePress = (val: string) => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(10);
      } catch {
        // ignore
      }
    }
    onDigit(val);
  };

  const handleBackspace = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(15);
      } catch {
        // ignore
      }
    }
    onBackspace();
  };

  const handleClear = () => {
    onClear();
  };

  return (
    <div className="w-full max-w-sm mx-auto select-none mt-2" aria-label="Large Touch Keypad">
      <div className="grid grid-cols-3 gap-2.5 md:gap-3">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
          <button
            key={num}
            type="button"
            onClick={() => handlePress(num.toString())}
            className="h-[64px] md:h-[68px] rounded-[18px] bg-white dark:bg-[#0D0D0D] border border-slate-900/[0.08] dark:border-[#222224] shadow-2xs text-2xl sm:text-3xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums flex items-center justify-center transition-all active:scale-95 active:bg-[#E6F7F5] dark:active:bg-[#0D9488]/20 focus-visible:outline-2 focus-visible:outline-[#0D9488] cursor-pointer"
            aria-label={`Digit ${num}`}
          >
            {num}
          </button>
        ))}

        {allowDecimal ? (
          <button
            type="button"
            onClick={() => handlePress('.')}
            className="h-[64px] md:h-[68px] rounded-[18px] bg-white dark:bg-[#0D0D0D] border border-slate-900/[0.08] dark:border-[#222224] shadow-2xs text-3xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center transition-all active:scale-95 active:bg-[#E6F7F5] dark:active:bg-[#0D9488]/20 focus-visible:outline-2 focus-visible:outline-[#0D9488] cursor-pointer"
            aria-label="Decimal point"
          >
            •
          </button>
        ) : (
          <button
            type="button"
            onClick={handleClear}
            className="h-[64px] md:h-[68px] rounded-[18px] bg-[#FEE2E2]/80 dark:bg-[#EF4444]/15 border border-[#EF4444]/25 text-sm font-bold text-[#B91C1C] dark:text-[#FCA5A5] flex items-center justify-center transition-all active:scale-95 cursor-pointer"
            aria-label="Clear entry"
          >
            {language === 'hi' ? 'साफ़' : 'Clear'}
          </button>
        )}

        <button
          type="button"
          onClick={() => handlePress('0')}
          className="h-[64px] md:h-[68px] rounded-[18px] bg-white dark:bg-[#0D0D0D] border border-slate-900/[0.08] dark:border-[#222224] shadow-2xs text-2xl sm:text-3xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums flex items-center justify-center transition-all active:scale-95 active:bg-[#E6F7F5] dark:active:bg-[#0D9488]/20 focus-visible:outline-2 focus-visible:outline-[#0D9488] cursor-pointer"
          aria-label="Digit 0"
        >
          0
        </button>

        <button
          type="button"
          onClick={handleBackspace}
          className="h-[64px] md:h-[68px] rounded-[18px] bg-[#E5E5EA]/70 dark:bg-[#1A1A1C] border border-slate-900/[0.07] dark:border-[#2C2C2E] text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center transition-all active:scale-95 cursor-pointer"
          aria-label="Backspace delete last digit"
        >
          <Delete className="w-7 h-7 text-[#0D9488] dark:text-[#2DD4BF]" strokeWidth={2.2} />
        </button>
      </div>

      {allowDecimal && (
        <div className="mt-2.5 text-center">
          <button
            type="button"
            onClick={handleClear}
            className="px-4 py-1.5 text-xs font-semibold text-[#EF4444] hover:underline cursor-pointer"
          >
            {language === 'hi' ? 'पूरा साफ़ करें (Clear all)' : 'Clear all numbers'}
          </button>
        </div>
      )}
    </div>
  );
};
