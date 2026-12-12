import {
  Activity,
  CheckCircle2,
  Crown,
  FileText,
  Infinity as InfinityIcon,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';

interface ProSidebarProps {
  isPremium: boolean;
  premiumUntil: string | null;
  price: { amount: number; offer: boolean; regular: number };
  onPay: () => void;
  paying: boolean;
  used?: number;
  freeLimit?: number;
  lastPayment?: {
    amount: number;
    paymentId: string;
    paidAt: string;
    orderId: string;
  } | null;
  memberSince?: string | null;
}

export const ProSidebar: React.FC<ProSidebarProps> = ({
  isPremium,
  premiumUntil,
  price,
  onPay,
  paying,
  used = 0,
  freeLimit = 5,
}) => {
  const { isManager } = useAuth();
  const { language } = usePreferences();
  const [showKnowMore, setShowKnowMore] = useState(false);

  const formatPaise = (paise: number) => `₹${(paise / 100).toFixed(0)}`;

  const daysRemaining = premiumUntil
    ? Math.max(0, Math.ceil((new Date(premiumUntil).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;

  return (
    <>
      <div className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] shadow-[0_2px_12px_rgba(15,23,42,0.04)] p-4 sm:p-5 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[15px] font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                {isPremium
                  ? 'pehleCURE PRO'
                  : language === 'hi'
                  ? 'pehleCURE फ्री ट्रायल'
                  : 'pehleCURE Free Trial'}
              </h3>

              {isPremium && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#DCFCE7] dark:bg-emerald-500/15 text-[#047857] dark:text-emerald-300 text-[11px] font-bold tabular-nums">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>
                    {language === 'hi'
                      ? `PRO सक्रिय • ${daysRemaining} दिन शेष`
                      : `PRO Active • ${daysRemaining} days left`}
                  </span>
                </span>
              )}
            </div>

            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] leading-relaxed tabular-nums">
              {isPremium
                ? language === 'hi'
                  ? 'पूरे परिवार के लिए असीमित रीडिंग्स और डॉक्टर रिपोर्ट अनलॉक हैं।'
                  : 'Unlimited family readings, Rx exports & priority alerts unlocked.'
                : isManager
                ? language === 'hi'
                  ? `${used} / ${freeLimit} मुफ्त रीडिंग्स उपयोग • ${formatPaise(price.amount || 11100)} में फुल फैमिली PRO अनलॉक करें`
                  : `${used} / ${freeLimit} free readings used • Unlock Full Family PRO for ${formatPaise(price.amount || 11100)}`
                : language === 'hi'
                ? 'आपके परिवार के प्लान के अंतर्गत सुरक्षित • PRO के लिए फैमिली मैनेजर से कहें'
                : 'Covered under your family workspace • Ask your Family Manager to unlock PRO'}
            </p>

            <button
              type="button"
              onClick={() => setShowKnowMore(true)}
              className="text-xs font-semibold text-[#0D9488] dark:text-[#14B8A6] hover:underline cursor-pointer inline-flex items-center gap-1 pt-0.5"
            >
              <span>{language === 'hi' ? 'PRO लाभ देखें' : 'View PRO benefits'}</span>
            </button>
          </div>

          {!isPremium && isManager && (
            <button
              type="button"
              onClick={onPay}
              disabled={paying}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white font-bold text-xs sm:text-[13px] inline-flex items-center justify-center gap-1.5 shadow-sm shadow-[#FF6B2B]/25 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {paying && <Sparkles className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {paying
                  ? language === 'hi'
                    ? 'प्रोसेसिंग...'
                    : 'Connecting...'
                  : language === 'hi'
                  ? 'UPI अपग्रेड'
                  : 'Upgrade UPI'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* View PRO Benefits Modal */}
      {showKnowMore && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pro-details-title"
          onClick={() => setShowKnowMore(false)}
          className="fixed inset-0 z-70 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white dark:bg-[#0D0D0D] rounded-[24px] p-5 sm:p-7 shadow-2xl relative border border-slate-900/[0.08] dark:border-[#222224] max-h-[92vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setShowKnowMore(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#64748B] hover:text-[#0E1B2C] dark:hover:text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4.5 h-4.5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-11 h-11 rounded-2xl bg-[#0D9488] text-white flex items-center justify-center shrink-0">
                <Crown className="w-5.5 h-5.5" />
              </div>
              <div className="min-w-0 pr-8">
                <h3
                  id="pro-details-title"
                  className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading"
                >
                  {language === 'hi' ? 'pehleCURE PRO की विशेषताएं' : 'pehleCURE PRO Features'}
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                  {language === 'hi'
                    ? 'पूरे परिवार के लिए संपूर्ण स्वास्थ्य नियंत्रण'
                    : 'Complete vital tracking and care control for your entire family'}
                </p>
              </div>
            </div>

            <div className="p-3.5 mb-5 rounded-2xl bg-[#E6F7F5] dark:bg-[#14B8A6]/15 border border-[#14B8A6]/25 text-xs text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center gap-2.5">
              <Zap className="w-4 h-4 text-[#0D9488] dark:text-[#14B8A6] shrink-0" />
              <span>
                <strong>pehleCURE:</strong>{' '}
                {language === 'hi'
                  ? 'शुरुआती 5 रीडिंग्स मुफ्त हैं। इसके बाद PRO में असीमित रीडिंग्स मिलती हैं।'
                  : 'First 5 readings are completely free. Upgrade to PRO for infinite readings & family hub.'}
              </span>
            </div>

            <div className="space-y-2.5 mb-6">
              {[
                {
                  icon: InfinityIcon,
                  title: language === 'hi' ? '1. अनंत रीडिंग्स (Infinite Readings)' : '1. Infinite Readings in PRO',
                  desc:
                    language === 'hi'
                      ? 'कोई सीमा नहीं! दिन में जितनी बार चाहें ब्लड प्रेशर, शुगर, वजन और पल्स लॉग करें।'
                      : 'Zero limits. Log blood pressure, blood glucose, weight, and pulse as often as needed with permanent history.',
                },
                {
                  icon: Users,
                  title: language === 'hi' ? '2. परिवार के सभी सदस्यों को जोड़ें' : '2. Add ALL Family Members',
                  desc:
                    language === 'hi'
                      ? 'माता-पिता, सास-ससुर, जीवनसाथी और बच्चों के अलग-अलग प्रोफाइल बनाएं।'
                      : 'Create profiles for elderly parents, spouse, and children. Switch between family members with 1 tap.',
                },
                {
                  icon: Activity,
                  title: language === 'hi' ? '3. संपूर्ण स्वास्थ्य ट्रैक कंट्रोल' : '3. Complete Health Track Control',
                  desc:
                    language === 'hi'
                      ? 'क्लिनिकल सेफ ज़ोन, ट्रेंड ग्राफ, और स्वास्थ्य स्कोर (0-100) के साथ उतार-चढ़ाव की पहचान।'
                      : 'Clinical safe bands, trend analytics, and real-time vitality score (0-100) to keep vitals in control.',
                },
                {
                  icon: FileText,
                  title: language === 'hi' ? '4. डॉक्टर प्रिस्क्रिप्शन व रिपोर्ट एक्सपोर्ट' : '4. Official Rx & Vitals Reports',
                  desc:
                    language === 'hi'
                      ? 'अस्पताल व डॉक्टर विज़िट के लिए प्रिस्क्रिप्शन समरी और विस्तृत रिपोर्ट 1 क्लिक में डाउनलोड करें।'
                      : 'Generate doctor-ready prescription cards and comprehensive clinical reports for consultations.',
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#141414] border border-slate-900/[0.06] dark:border-[#222224]"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-7 h-7 rounded-lg bg-[#E6F7F5] dark:bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
                      <item.icon className="w-4 h-4" />
                    </div>
                    <h4 className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                      {item.title}
                    </h4>
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] pl-9 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>

            {isManager && !isPremium ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowKnowMore(false);
                    onPay();
                  }}
                  disabled={paying}
                  className="w-full min-h-[48px] rounded-[14px] bg-[#FF6B2B] hover:bg-[#EA580C] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
                >
                  <ShieldCheck className="w-5 h-5" />
                  <span>
                    {language === 'hi'
                      ? `परिवार के लिए PRO अनलॉक करें — ${formatPaise(price.amount || 11100)}`
                      : `Upgrade Family to PRO — ${formatPaise(price.amount || 11100)} / 6 Mos`}
                  </span>
                </button>
                <p className="text-[11px] font-medium text-center text-[#64748B] dark:text-[#A1A1AA]">
                  {language === 'hi'
                    ? 'सुरक्षित UPI भुगतान • तुरंत सक्रियण • कोई छुपा शुल्क नहीं'
                    : '100% Secure UPI Payment • Instant Activation • Cancel Anytime'}
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowKnowMore(false)}
                className="w-full py-3 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC] cursor-pointer"
              >
                Close
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
};