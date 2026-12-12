import { Download, Share2, X } from 'lucide-react';
import React, { useState } from 'react';
import { usePreferences } from '../context/PreferencesContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const { language } = usePreferences();

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full min-h-[52px] rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-semibold text-base flex items-center justify-center gap-2.5 px-4 py-2 cursor-pointer shadow-xs active:scale-[0.98] transition-all"
      >
        <Download className="w-5 h-5" />
        <span>
          {language === 'hi'
            ? 'फ़ोन पर ऐप इंस्टॉल करें (PWA)'
            : 'Install App on Phone (PWA)'}
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-full min-h-[52px] rounded-2xl bg-[#E6F7F5] dark:bg-[#0D9488]/15 border border-[#0D9488]/30 text-[#0D9488] dark:text-[#2DD4BF] font-semibold text-sm flex items-center justify-center gap-2.5 px-4 py-2 cursor-pointer active:scale-[0.98] transition-all"
        >
          <Share2 className="w-4 h-4 text-[#FF6B2B]" />
          <span>{language === 'hi' ? 'iPhone पर इंस्टॉल करें' : 'Install on iPhone / iPad'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
            <div className="card-apple w-full max-w-sm p-6 shadow-2xl relative">
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="absolute top-4 right-4 p-2 rounded-full text-[#64748B] hover:bg-[#F2F2F7] dark:hover:bg-[#242426] cursor-pointer"
                aria-label="Close iOS install instructions"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] pr-8 font-heading">
                {language === 'hi' ? 'iPhone पर कैसे जोड़ें:' : 'Install on iPhone'}
              </h3>
              <div className="mt-4 space-y-3 text-sm font-medium text-[#0E1B2C] dark:text-[#F8FAFC]">
                <p className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#0D9488] text-white flex items-center justify-center shrink-0 text-xs font-bold">
                    1
                  </span>
                  <span>
                    {language === 'hi'
                      ? 'नीचे सफ़ारी (Safari) में "Share" बटन दबाएं'
                      : 'Tap the Share icon in Safari toolbar at the bottom'}
                  </span>
                </p>
                <p className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#0D9488] text-white flex items-center justify-center shrink-0 text-xs font-bold">
                    2
                  </span>
                  <span>
                    {language === 'hi'
                      ? '"Add to Home Screen" चुनें'
                      : 'Scroll down and tap "Add to Home Screen"'}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full min-h-[48px] rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold cursor-pointer"
              >
                {language === 'hi' ? 'समझ गए' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
