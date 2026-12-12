import { ArrowLeft, Eye, EyeOff, UserPlus } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';

const RELATION_OPTIONS = [
  { value: 'Mother', labelEn: 'Mother (Mummy / Maa)', labelHi: 'माता (मम्मी / माँ)' },
  { value: 'Father', labelEn: 'Father (Papa / Dad)', labelHi: 'पिता (पापा)' },
  { value: 'Spouse', labelEn: 'Spouse / Partner', labelHi: 'जीवनसाथी (पति / पत्नी)' },
  { value: 'Son', labelEn: 'Son (Beta)', labelHi: 'बेटा' },
  { value: 'Daughter', labelEn: 'Daughter (Beti)', labelHi: 'बेटी' },
  { value: 'Brother', labelEn: 'Brother (Bhai)', labelHi: 'भाई' },
  { value: 'Sister', labelEn: 'Sister (Didi / Behen)', labelHi: 'बहन' },
  { value: 'Grandfather', labelEn: 'Grandfather (Dada / Nana)', labelHi: 'दादा / नाना' },
  { value: 'Grandmother', labelEn: 'Grandmother (Dadi / Nani)', labelHi: 'दादी / नानी' },
  { value: 'Uncle', labelEn: 'Uncle (Chacha / Mama)', labelHi: 'चाचा / मामा' },
  { value: 'Aunt', labelEn: 'Aunt (Bua / Mausi)', labelHi: 'बुआ / मौसी' },
  { value: 'Other', labelEn: 'Other relative', labelHi: 'अन्य रिश्तेदार' },
] as const;

export const JoinFamily: React.FC = () => {
  const navigate = useNavigate();
  const { joinFamily } = useAuth();
  const { language } = usePreferences();

  const [name, setName] = useState('');
  const [relationOption, setRelationOption] = useState('');
  const [customRelation, setCustomRelation] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other' | ''>('');
  const [dob, setDob] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [codeBoxes, setCodeBoxes] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const todayIso = new Date().toISOString().split('T')[0];

  const boxRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];

  const handleBoxChange = (index: number, val: string) => {
    const char = val.toUpperCase().slice(-1);
    const updated = [...codeBoxes];
    updated[index] = char;
    setCodeBoxes(updated);

    if (char && index < 5) {
      boxRefs[index + 1].current?.focus();
    }
  };

  const handleBoxKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !codeBoxes[index] && index > 0) {
      boxRefs[index - 1].current?.focus();
    }
  };

  const handlePasteCode = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const updated = [...codeBoxes];
    for (let i = 0; i < 6; i++) {
      updated[i] = pasted[i] || '';
    }
    setCodeBoxes(updated);
    if (pasted.length >= 6) {
      boxRefs[5].current?.focus();
    }
  };

  const inviteCode = codeBoxes.join('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedRelation =
      relationOption === 'Other' ? customRelation.trim() : relationOption.trim();

    if (inviteCode.length < 6) {
      setError(
        language === 'hi'
          ? 'कृपया पूरा 6-अक्षरों का फैमिली इनवाइट कोड दर्ज करें।'
          : 'Please enter the full 6-character family invite code.'
      );
      return;
    }

    if (!name.trim()) {
      setError(
        language === 'hi' ? 'कृपया अपना पूरा नाम दर्ज करें।' : 'Please enter your full name.'
      );
      return;
    }

    if (!resolvedRelation) {
      setError(
        language === 'hi'
          ? 'कृपया परिवार में अपना रिश्ता चुनें।'
          : 'Please select or enter your relation to the family.'
      );
      return;
    }

    if (!gender) {
      setError(
        language === 'hi' ? 'कृपया अपना लिंग (Gender) चुनें।' : 'Please select your gender.'
      );
      return;
    }

    if (!dob) {
      setError(
        language === 'hi'
          ? 'कृपया अपनी जन्मतिथि दर्ज करें।'
          : 'Please enter your date of birth.'
      );
      return;
    }

    if (dob > todayIso) {
      setError(
        language === 'hi'
          ? 'जन्मतिथि भविष्य की नहीं हो सकती।'
          : 'Date of birth cannot be in the future.'
      );
      return;
    }

    if (!email.trim() || !password.trim()) {
      setError(
        language === 'hi'
          ? 'कृपया ईमेल और पासवर्ड दर्ज करें।'
          : 'Please enter your email and password.'
      );
      return;
    }

    if (password.length < 6) {
      setError(
        language === 'hi'
          ? 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।'
          : 'Password must be at least 6 characters long.'
      );
      return;
    }

    setError('');
    setLoading(true);
    try {
      await joinFamily(name.trim(), email.trim(), password, inviteCode, {
        gender,
        dob,
        relation: resolvedRelation,
      });
      navigate('/', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Could not join family.');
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
          {language === 'hi' ? 'परिवार से जुड़ें' : 'Join My Family'}
        </h2>
        <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1 mb-6">
          {language === 'hi'
            ? 'अपने फैमिली मैनेजर द्वारा साझा किया गया 6-अक्षरों का कोड और अपनी जानकारी दर्ज करें।'
            : 'Enter the 6-character code shared by your family manager and complete your profile.'}
        </p>

        {error && (
          <div className="p-3.5 mb-4 rounded-xl bg-[#FEE2E2] dark:bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#B91C1C] dark:text-[#F87171] font-semibold text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 6 Large Code Boxes */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2">
              {language === 'hi' ? '6-अक्षरों का इनवाइट कोड' : '6-Character Invite Code'}
            </label>
            <div className="grid grid-cols-6 gap-2" onPaste={handlePasteCode}>
              {codeBoxes.map((val, idx) => (
                <input
                  key={idx}
                  ref={boxRefs[idx]}
                  type="text"
                  maxLength={1}
                  value={val}
                  onChange={(e) => handleBoxChange(idx, e.target.value)}
                  onKeyDown={(e) => handleBoxKeyDown(idx, e)}
                  placeholder="•"
                  aria-label={`Invite code character ${idx + 1}`}
                  className="h-13 sm:h-14 rounded-xl bg-[#F2F2F7] dark:bg-black border border-slate-900/[0.08] dark:border-[#222224] text-center text-xl sm:text-2xl font-extrabold text-[#0E1B2C] dark:text-white uppercase tabular-nums focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 outline-none transition-all"
                />
              ))}
            </div>
            <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1.5">
              {language === 'hi'
                ? 'अपने फैमिली मैनेजर द्वारा दिया गया 6-अक्षरों का कोड दर्ज करें।'
                : 'Enter the 6-character invite code provided by your Family Manager.'}
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
              {language === 'hi' ? 'आपका पूरा नाम' : 'Your Full Name'}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Priya Sharma"
              className="w-full h-12 rounded-xl bg-[#F2F2F7] dark:bg-black text-[#0E1B2C] dark:text-white border border-slate-900/[0.08] dark:border-[#222224] px-4 font-semibold text-sm focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 outline-none transition-all placeholder-[#94A3B8]"
            />
          </div>

          {/* Relation to Family */}
          <div>
            <label
              htmlFor="join-relation-select"
              className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5"
            >
              {language === 'hi' ? 'परिवार में रिश्ता (Relation)' : 'Relation to Family'}
            </label>
            <select
              id="join-relation-select"
              required
              value={relationOption}
              onChange={(e) => setRelationOption(e.target.value)}
              className="w-full h-12 rounded-xl bg-[#F2F2F7] dark:bg-black text-[#0E1B2C] dark:text-white border border-slate-900/[0.08] dark:border-[#222224] px-3.5 font-semibold text-sm focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 outline-none transition-all cursor-pointer"
            >
              <option value="" disabled>
                {language === 'hi' ? 'रिश्ता चुनें...' : 'Select relation...'}
              </option>
              {RELATION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {language === 'hi' ? opt.labelHi : opt.labelEn}
                </option>
              ))}
            </select>

            {relationOption === 'Other' && (
              <input
                type="text"
                required
                value={customRelation}
                onChange={(e) => setCustomRelation(e.target.value)}
                placeholder={
                  language === 'hi'
                    ? 'अपना रिश्ता लिखें (जैसे: कजिन, ससुर)'
                    : 'Specify relation (e.g. Cousin, Father-in-law)'
                }
                className="mt-2.5 w-full h-11 rounded-xl bg-[#F2F2F7] dark:bg-black text-[#0E1B2C] dark:text-white border border-slate-900/[0.08] dark:border-[#222224] px-4 font-semibold text-sm focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 outline-none transition-all placeholder-[#94A3B8]"
              />
            )}
          </div>

          {/* Gender + Date of Birth */}
          <div className="space-y-4">
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
                {language === 'hi' ? 'लिंग (Gender)' : 'Gender'}
              </span>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Gender">
                {(
                  [
                    { value: 'male', label: language === 'hi' ? 'पुरुष' : 'Male' },
                    { value: 'female', label: language === 'hi' ? 'महिला' : 'Female' },
                    { value: 'other', label: language === 'hi' ? 'अन्य' : 'Other' },
                  ] as const
                ).map((g) => {
                  const selected = gender === g.value;
                  return (
                    <button
                      key={g.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setGender(g.value)}
                      className={`h-11 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'bg-[#0D9488] text-white border-[#0D9488] shadow-xs'
                          : 'bg-[#F2F2F7] dark:bg-black text-[#475569] dark:text-[#A1A1AA] border-slate-900/[0.08] dark:border-[#222224] hover:border-[#0D9488]/60 hover:text-[#0E1B2C] dark:hover:text-white'
                      }`}
                    >
                      {g.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="join-dob-input"
                className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5"
              >
                {language === 'hi' ? 'जन्मतिथि (Date of Birth)' : 'Date of Birth'}
              </label>
              <input
                id="join-dob-input"
                type="date"
                required
                min="1900-01-01"
                max={todayIso}
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full h-12 rounded-xl bg-[#F2F2F7] dark:bg-black text-[#0E1B2C] dark:text-white border border-slate-900/[0.08] dark:border-[#222224] px-3.5 font-semibold text-sm tabular-nums focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
              {language === 'hi' ? 'ईमेल पता' : 'Email Address'}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. priya@family.com"
              className="w-full h-12 rounded-xl bg-[#F2F2F7] dark:bg-black text-[#0E1B2C] dark:text-white border border-slate-900/[0.08] dark:border-[#222224] px-4 font-semibold text-sm focus:bg-white dark:focus:bg-[#141414] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 outline-none transition-all placeholder-[#94A3B8]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
              {language === 'hi' ? 'पासवर्ड' : 'Password'}
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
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
              <UserPlus className="w-5 h-5" />
              <span>
                {loading
                  ? language === 'hi'
                    ? 'जुड़ रहे हैं...'
                    : 'Joining Family...'
                  : language === 'hi'
                    ? 'परिवार से जुड़ें'
                    : 'Join Family'}
              </span>
            </button>
          </div>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-900/[0.07] dark:border-[#222224] flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA]">
          <span>{language === 'hi' ? 'पहले से खाता है?' : 'Already have an account?'}</span>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#0E1B2C] dark:bg-white text-white dark:text-[#0E1B2C] font-bold text-xs shadow-xs hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-1"
          >
            <span>{language === 'hi' ? 'साइन इन करें' : 'Sign In'}</span>
            <span>→</span>
          </button>
        </div>
      </div>
    </div>
  );
};
