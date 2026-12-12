import { Check, Crown, ShieldCheck, Sparkles, X } from 'lucide-react';
import React from 'react';
import { usePreferences } from '../context/PreferencesContext';

interface PaywallSheetProps {
  isOpen: boolean;
  onClose: () => void;
  price: { amount: number; offer: boolean; regular: number };
  used: number;
  freeLimit: number;
  isManager: boolean;
  onPay: () => void;
  paying: boolean;
}

export const PaywallSheet: React.FC<PaywallSheetProps> = ({
  isOpen,
  onClose,
  price,
  used,
  freeLimit,
  isManager,
  onPay,
  paying,
}) => {
  const { language } = usePreferences();

  if (!isOpen) return null;

  const formatPaise = (paise: number) => `₹${(paise / 100).toFixed(0)}`;

  return (
    <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="card-apple w-full max-w-md p-6 shadow-2xl relative animate-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full text-[#64748B] hover:text-[#0E1B2C] dark:hover:text-white hover:bg-[#F2F2F7] dark:hover:bg-[#242426] cursor-pointer"
          aria-label="Close upgrade sheet"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-5">
          <div className="w-14 h-14 rounded-2xl bg-[#FFF3ED] dark:bg-[#FF6B2B]/20 text-[#FF6B2B] flex items-center justify-center mx-auto mb-3.5">
            <Crown className="w-7 h-7" />
          </div>
          <h3 className="text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight">
            {language === 'hi' ? 'pehleCURE PRO अनलॉक करें' : 'Unlock pehleCURE PRO'}
          </h3>
          <p className="text-xs sm:text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1">
            {language === 'hi'
              ? 'परिवार के लिए अलिमिटेड रीडिंग्स, 6 महीने'
              : 'Unlimited readings for your family, 6 months'}
          </p>
        </div>

        <div className="bg-[#F8FAFC] dark:bg-[#141414] border border-slate-900/[0.06] dark:border-[#222224] rounded-2xl p-4 mb-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]">
              {language === 'hi' ? 'मुफ्त रीडिंग्स इस्तेमाल हो गईं' : 'Free readings used'}
            </span>
            <span className="text-xs font-bold text-[#FF6B2B] tabular-nums">
              {used} / {freeLimit}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-[#1A1A1C] overflow-hidden">
            <div
              className="h-full bg-[#FF6B2B] rounded-full"
              style={{ width: `${Math.min((used / freeLimit) * 100, 100)}%` }}
            />
          </div>
        </div>

        <div className="bg-[#FFF3ED] dark:bg-[#FF6B2B]/12 rounded-2xl p-4 mb-5 border border-[#FF6B2B]/25">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] uppercase tracking-[0.06em]">
                {language === 'hi' ? 'सीमित समय ऑफर' : 'Limited Time Offer'}
              </p>
              <div className="flex items-baseline gap-2 mt-1 tabular-nums">
                <span className="text-3xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC]">
                  {formatPaise(price.amount)}
                </span>
                {price.offer && (
                  <span className="text-base font-semibold text-[#64748B] dark:text-[#A1A1AA] line-through">
                    {formatPaise(price.regular)}{language === 'hi' ? '/महीना' : '/month'}
                  </span>
                )}
              </div>
              <p className="text-xs font-semibold text-[#047857] dark:text-[#6EE7B7] mt-1">
                {language === 'hi' ? '६ महीने के लिए' : 'for 6 months'}
              </p>
            </div>
            {price.offer && (
              <span className="px-2.5 py-1 rounded-full bg-[#FF6B2B] text-white text-[11px] font-bold">
                {language === 'hi' ? 'ऑफर' : 'OFFER'}
              </span>
            )}
          </div>
        </div>

        <div className="space-y-2.5 mb-6">
          {[
            language === 'hi' ? 'अनंत रीडिंग्स - कोई सीमा नहीं' : 'Infinite Vital Readings (No Cap)',
            language === 'hi' ? 'परिवार के सभी सदस्यों को जोड़ें' : 'Add ALL Family Members & Profiles',
            language === 'hi' ? 'पूर्ण ट्रैक कंट्रोल व सेफ ज़ोन' : 'Complete Track Control & Safe Bands',
            language === 'hi' ? 'डॉक्टर प्रिस्क्रिप्शन व रिपोर्ट एक्सपोर्ट' : 'Official Doctor Rx & PDF Export',
          ].map((perk, idx) => (
            <div key={idx} className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#0E1B2C] dark:text-[#F8FAFC]">
              <span className="w-5 h-5 rounded-full bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF] flex items-center justify-center shrink-0">
                <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
              </span>
              <span>{perk}</span>
            </div>
          ))}
        </div>

        {isManager ? (
          <button
            type="button"
            onClick={onPay}
            disabled={paying}
            className="w-full min-h-[54px] rounded-2xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-base font-bold flex items-center justify-center gap-2 shadow-sm shadow-[#FF6B2B]/25 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
          >
            {paying ? (
              <Sparkles className="w-5 h-5 animate-spin" />
            ) : (
              <ShieldCheck className="w-5 h-5" />
            )}
            <span>
              {paying
                ? language === 'hi'
                  ? 'प्रोसेसिंग...'
                  : 'Processing...'
                : `${language === 'hi' ? 'UPI से भुगतान करें' : 'Pay with UPI'} - ${formatPaise(price.amount)}`}
            </span>
          </button>
        ) : (
          <div className="p-4 rounded-2xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-center">
            <p className="text-xs sm:text-sm font-semibold text-[#64748B] dark:text-[#A1A1AA]">
              {language === 'hi'
                ? 'कृपया अपने फैमिली मैनेजर से pehleCURE PRO अनलॉक करने को कहें'
                : 'Please ask your Family Manager to unlock pehleCURE PRO'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};