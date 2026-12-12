import { ArrowLeft, CheckCircle2, Eye, EyeOff, LogIn } from 'lucide-react';
import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { language } = usePreferences();

  const navState = (location.state as { email?: string; resetSuccess?: boolean } | null) || null;

  const [email, setEmail] = useState(navState?.email || '');
  const [password, setPassword] = useState(navState?.resetSuccess ? '' : 'password123');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetSuccessBanner, setResetSuccessBanner] = useState(Boolean(navState?.resetSuccess));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError(language === 'hi' ? 'कृपया ईमेल दर्ज करें' : 'Please enter your email');
      return;
    }

    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Could not log in. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      await login('rakesh@sharma.in', 'password123');
      navigate('/', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black p-4 sm:p-6 flex flex-col justify-center items-center transition-colors">
      <div className="w-full max-w-md card-apple p-6 sm:p-8">
        <button
          type="button"
          onClick={() => navigate('/welcome')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white py-1 cursor-pointer mb-5 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{language === 'hi' ? 'पीछे' : 'Back to Welcome'}</span>
        </button>

        <div className="flex justify-center mb-6">
          <BrandLogo variant="stacked" size="md" />
        </div>

        <h2 className="text-2xl sm:text-[28px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-[-0.025em]">
          {language === 'hi' ? 'लॉग इन करें' : 'Welcome Back'}
        </h2>
        <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1 mb-6">
          Sign in to access your family health vault.
        </p>

        {error && (
          <div className="p-3.5 mb-4 rounded-xl bg-[#FEE2E2] dark:bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#B91C1C] dark:text-[#F87171] font-semibold text-xs">
            {error}
          </div>
        )}

        {resetSuccessBanner && (
          <div className="p-3.5 mb-4 rounded-xl bg-[#ECFDF5] dark:bg-[#10B981]/15 border border-[#10B981]/35 text-[#047857] dark:text-[#34D399] font-semibold text-xs flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {language === 'hi'
                ? 'पासवर्ड अपडेट हो गया! अपने नए पासवर्ड से साइन इन करें।'
                : 'Password updated! Sign in with your new password.'}
            </span>
          </div>
        )}

        {/* Continue with Google button */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          className="w-full min-h-[52px] rounded-2xl bg-[#F8FAFC] dark:bg-black border border-slate-900/[0.1] dark:border-[#222224] font-heading font-bold text-sm text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center gap-3 cursor-pointer hover:bg-slate-100 dark:hover:bg-[#1E1E20] active:scale-[0.98] transition-all mb-4"
        >
          <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="flex items-center gap-3 my-4">
          <div className="h-px bg-slate-900/[0.08] dark:bg-[#1A1A1C] flex-1" />
          <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#94A3B8]">or email</span>
          <div className="h-px bg-slate-900/[0.08] dark:bg-[#1A1A1C] flex-1" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. rakesh@sharma.in"
              className="w-full h-12 rounded-xl bg-[#F2F2F7] dark:bg-black text-[#0E1B2C] dark:text-white border border-slate-900/[0.08] dark:border-[#222224] px-4 font-semibold text-sm focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 outline-none transition-all placeholder-[#94A3B8]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
                Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setResetSuccessBanner(false);
                  navigate('/forgot-password', { state: { email: email.trim() } });
                }}
                className="text-xs font-bold text-[#0D9488] dark:text-[#14B8A6] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-12 rounded-xl bg-[#F2F2F7] dark:bg-black text-[#0E1B2C] dark:text-white border border-slate-900/[0.08] dark:border-[#222224] px-4 pr-12 font-semibold text-sm focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 outline-none transition-all placeholder-[#94A3B8]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0E1B2C] dark:hover:text-white cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="btn-action-gradient text-base"
            >
              <LogIn className="w-5 h-5" />
              <span>{loading ? 'Logging in...' : 'Sign In'}</span>
            </button>
          </div>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-900/[0.07] dark:border-[#222224] flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA]">
          <span>New to pehleCURE?</span>
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#E6F7F5] hover:bg-[#CCFBF1] dark:bg-[#14B8A6]/15 dark:hover:bg-[#14B8A6]/25 text-[#0D9488] dark:text-[#14B8A6] font-bold text-xs active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-1"
          >
            <span>Create a Family</span>
            <span>→</span>
          </button>
        </div>
      </div>
    </div>
  );
};
