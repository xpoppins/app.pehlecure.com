import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';

export const RegisterManager: React.FC = () => {
  const navigate = useNavigate();
  const { registerManager } = useAuth();
  const { language } = usePreferences();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password.trim()) {
      setError('Please fill in your name, email, and password.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      await registerManager(name, email, password, familyName);
      navigate('/', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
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
          Create a Family
        </h2>
        <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1 mb-6">
          You will become the Family Manager and receive a 6-character invite code.
        </p>

        {error && (
          <div className="p-3.5 mb-4 rounded-xl bg-[#FEE2E2] dark:bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#B91C1C] dark:text-[#F87171] font-semibold text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
              Your Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Vikram Malhotra"
              className="w-full h-12 rounded-xl bg-[#F2F2F7] dark:bg-black text-[#0E1B2C] dark:text-white border border-slate-900/[0.08] dark:border-[#222224] px-4 font-semibold text-sm focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 outline-none transition-all placeholder-[#94A3B8]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
              Family Group Name
            </label>
            <input
              type="text"
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
              placeholder="e.g. Malhotra Family"
              className="w-full h-12 rounded-xl bg-[#F2F2F7] dark:bg-black text-[#0E1B2C] dark:text-white border border-slate-900/[0.08] dark:border-[#222224] px-4 font-semibold text-sm focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 outline-none transition-all placeholder-[#94A3B8]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. vikram@malhotra.in"
              className="w-full h-12 rounded-xl bg-[#F2F2F7] dark:bg-black text-[#0E1B2C] dark:text-white border border-slate-900/[0.08] dark:border-[#222224] px-4 font-semibold text-sm focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 outline-none transition-all placeholder-[#94A3B8]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
              Password
            </label>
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
              <ShieldCheck className="w-5 h-5" />
              <span>{loading ? 'Creating Family...' : 'Create Family & Start'}</span>
            </button>
          </div>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-900/[0.07] dark:border-[#222224] flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA]">
          <span>Already have an account?</span>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#0E1B2C] dark:bg-white text-white dark:text-[#0E1B2C] font-bold text-xs shadow-xs hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-1"
          >
            <span>Sign In</span>
            <span>→</span>
          </button>
        </div>
      </div>
    </div>
  );
};
