import { UserPlus, Users } from 'lucide-react';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { usePreferences } from '../context/PreferencesContext';

export const Welcome: React.FC = () => {
  const navigate = useNavigate();
  const { language } = usePreferences();

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black flex flex-col justify-center items-center p-5 sm:p-8 transition-colors">
      <div className="w-full max-w-md card-apple p-7 sm:p-9 flex flex-col justify-between">
        {/* Brand Hero */}
        <div className="text-center">
          <div className="flex justify-center mb-5">
            <BrandLogo variant="stacked" size="lg" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F7F5] dark:bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#14B8A6] text-[11px] font-bold uppercase tracking-[0.06em] mb-3">
            <span>pehleCURE Family Health</span>
          </div>

          <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] leading-tight font-heading tracking-[-0.025em]">
            {language === 'hi'
              ? 'पूरे परिवार का स्वास्थ्य व वाइटल्स एक जगह'
              : "Your Family's Health & Vitals in One Place"}
          </h1>

          <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] mt-3 max-w-xs mx-auto leading-relaxed">
            {language === 'hi'
              ? 'बुजुर्गों और परिवार के लिए विशेष रूप से डिज़ाइन किया गया सरल व सुंदर डिजिटल हेल्थ ट्रैकर।'
              : 'Elder-friendly design with big text, voice inputs, and real-time family health tracking.'}
          </p>
        </div>

        {/* Main Actions */}
        <div className="space-y-3 my-8">
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="btn-action-gradient text-base"
          >
            <Users className="w-5 h-5" />
            <span>{language === 'hi' ? 'नया परिवार बनाएं (Manager)' : 'Create a Family'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/join')}
            className="w-full min-h-[54px] rounded-2xl bg-[#E6F7F5] hover:bg-[#CCFBF1] dark:bg-[#14B8A6]/15 dark:hover:bg-[#14B8A6]/25 text-[#0D9488] dark:text-[#14B8A6] font-bold text-base flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] cursor-pointer"
          >
            <UserPlus className="w-5 h-5" />
            <span>{language === 'hi' ? 'परिवार कोड से जुड़ें (Member)' : 'Join My Family'}</span>
          </button>

          <div className="pt-1.5 text-center">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full min-h-[52px] rounded-2xl bg-[#F2F2F7] dark:bg-black border border-slate-900/[0.08] dark:border-[#222224] text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center gap-1.5 hover:border-[#0D9488] dark:hover:border-[#14B8A6] active:scale-[0.98] transition-all cursor-pointer"
            >
              <span>{language === 'hi' ? 'पहले से खाता है? लॉग इन करें' : 'Already have an account? Log in'}</span>
              <span>→</span>
            </button>
          </div>
        </div>

        {/* Trust & Privacy Note */}
        <div className="pt-2 border-t border-slate-900/[0.07] dark:border-[#222224] text-center">
          <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] pt-3">
            {language === 'hi'
              ? '१००% सुरक्षित और निजी • पूरे परिवार के स्वास्थ्य की देखभाल'
              : '100% Private & Encrypted • Built for Family Health Care'}
          </p>
        </div>
      </div>
    </div>
  );
};
