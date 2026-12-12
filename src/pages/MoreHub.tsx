import {
  ChevronRight,
  FileText,
  LogOut,
  Moon,
  Pill,
  Search,
  Settings,
  Sparkles,
  Stethoscope,
  Sun,
  Utensils,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmergencyButton } from '../components/EmergencyButton';
import { MemberAvatar } from '../components/MemberAvatar';
import { TopHeader } from '../components/TopHeader';
import { useAuth } from '../context/AuthContext';
import { TextSize, usePreferences } from '../context/PreferencesContext';
import { getPaymentStatus } from '../services/payments';

interface ServiceTile {
  id: string;
  to: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
  keywords: string;
}

const SERVICE_TILES: ServiceTile[] = [
  {
    id: 'reports',
    to: '/reports',
    icon: FileText,
    titleEn: 'Reports & Records',
    titleHi: 'रिपोर्ट्स और रिकॉर्ड्स',
    subtitleEn: 'Lab PDFs, prescriptions & offline vault',
    subtitleHi: 'लैब PDF, पर्चे और ऑफलाइन वॉल्ट',
    keywords: 'reports records lab pdf vault upload prescriptions documents',
  },
  {
    id: 'medicines',
    to: '/medicines',
    icon: Pill,
    titleEn: 'Medicines & Savings',
    titleHi: 'दवाइयाँ व बचत',
    subtitleEn: 'Daily cabinet & same-salt generic savings',
    subtitleHi: 'रोज़ की दवाइयाँ व जेनेरिक बचत',
    keywords: 'medicines meds cabinet pills dosage jan aushadhi generic savings',
  },
  {
    id: 'food-guide',
    to: '/food-guide',
    icon: Utensils,
    titleEn: 'Food Guide',
    titleHi: 'भोजन गाइड',
    subtitleEn: 'Indian food safety checker for BP & Sugar',
    subtitleHi: 'बीपी और शुगर के लिए भारतीय भोजन गाइड',
    keywords: 'food diet nutrition guide indian thali sugar bp glycemic',
  },
  {
    id: 'consult',
    to: '/consult',
    icon: Stethoscope,
    titleEn: 'Doctor Consult',
    titleHi: 'डॉक्टर परामर्श',
    subtitleEn: 'Online consultations & 1-click clinical PDF',
    subtitleHi: 'ऑनलाइन सलाह व डॉक्टर रिपोर्ट PDF',
    keywords: 'doctor consult teleconsult appointment clinical pdf physician',
  },
  {
    id: 'insights',
    to: '/insights',
    icon: Sparkles,
    titleEn: 'Insights',
    titleHi: 'स्वास्थ्य सलाह',
    subtitleEn: 'Weekly health summaries & vital trends',
    subtitleHi: 'साप्ताहिक सारांश और स्वास्थ्य रुझान',
    keywords: 'insights weekly summary trends analysis hba1c score',
  },
  {
    id: 'settings',
    to: '/settings',
    icon: Settings,
    titleEn: 'Settings',
    titleHi: 'सेटिंग्स',
    subtitleEn: 'Accessibility (A/A+/A++), alerts, theme & language',
    subtitleHi: 'अक्षर आकार, अलर्ट, थीम व भाषा',
    keywords: 'settings preferences accessibility alerts theme dark mode language account profile',
  },
];

export const MoreHub: React.FC = () => {
  const navigate = useNavigate();
  const { user, currentMember, isManager, logout } = useAuth();
  const { textSize, setTextSize, language, setLanguage, isDarkMode, toggleDarkMode } = usePreferences();

  const [query, setQuery] = useState('');
  const [isPremium, setIsPremium] = useState(false);

  // Mobile-only hub: if opened on desktop (>= 1024px), redirect cleanly to Summary
  useEffect(() => {
    const checkViewport = () => {
      if (window.innerWidth >= 1024) {
        navigate('/', { replace: true });
      }
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, [navigate]);

  useEffect(() => {
    getPaymentStatus()
      .then((s) => setIsPremium(s.isPremium))
      .catch(() => {});
  }, []);

  const filteredTiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SERVICE_TILES;
    return SERVICE_TILES.filter(
      (t) =>
        t.titleEn.toLowerCase().includes(q) ||
        t.titleHi.toLowerCase().includes(q) ||
        t.subtitleEn.toLowerCase().includes(q) ||
        t.subtitleHi.toLowerCase().includes(q) ||
        t.keywords.includes(q)
    );
  }, [query]);

  const showPehleAiCard = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return 'pehleai pehle ai guru namaste voice assistant guide soon जल्द एआई स्वास्थ्य'.includes(
      q
    );
  }, [query]);

  const handleLogout = () => {
    logout();
    navigate('/welcome', { replace: true });
  };

  return (
    <div className="min-h-screen w-full bg-[#F2F2F7] dark:bg-black flex flex-col">
      <TopHeader />

      <main className="flex-1 w-full max-w-lg mx-auto px-4 pt-4 pb-8 space-y-4">
        {/* Heading + Live Search */}
        <div className="space-y-3">
          <h1 className="text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight">
            {language === 'hi' ? 'और सेवाएं' : 'More & Services'}
          </h1>

          <div className="relative">
            <Search className="w-4 h-4 text-[#64748B] dark:text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                language === 'hi'
                  ? 'रिपोर्ट्स, दवाइयाँ, भोजन गाइड या सेटिंग्स खोजें...'
                  : 'Search reports, medicines, food guide, or settings...'
              }
              aria-label={language === 'hi' ? 'सेवाएं खोजें' : 'Search services'}
              className="w-full min-h-[44px] pl-10 pr-9 py-2.5 rounded-2xl bg-white dark:bg-[#0D0D0D] border border-slate-200/80 dark:border-neutral-800 text-sm font-medium text-[#0E1B2C] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] dark:placeholder:text-neutral-500 focus:outline-none focus:border-[#0D9488] transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-100 dark:bg-[#1C1C1E] text-[#64748B] dark:text-[#A1A1AA] flex items-center justify-center cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Account Summary Row */}
        {user && (
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="w-full card-apple p-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-3 min-w-0">
              <MemberAvatar member={currentMember || { name: user.name }} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading truncate">
                  {user.name} •{' '}
                  <span className="font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                    {isManager
                      ? language === 'hi'
                        ? 'फैमिली मैनेजर'
                        : 'Family Manager'
                      : language === 'hi'
                      ? 'सदस्य'
                      : 'Member'}
                  </span>
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      isPremium
                        ? 'bg-[#E6F7F5] text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-400'
                        : 'bg-amber-100/80 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                    }`}
                  >
                    {isPremium
                      ? 'pehleCURE PRO'
                      : language === 'hi'
                      ? 'pehleCURE फ्री ट्रायल'
                      : 'pehleCURE Free Trial'}
                  </span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#94A3B8] shrink-0" />
          </button>
        )}

        {/* Featured pehleAI (Coming Soon) Card */}
        {showPehleAiCard && (
          <button
            type="button"
            onClick={() => navigate('/pehle-ai')}
            className="w-full rounded-[20px] p-3.5 bg-teal-50/80 hover:bg-teal-50 dark:bg-teal-950/35 dark:hover:bg-teal-950/50 border border-teal-200/80 dark:border-teal-800/60 flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.99] transition-all shadow-[0_2px_10px_rgba(13,148,136,0.06)] dark:shadow-none"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white dark:bg-[#0D0D0D] border border-teal-200/70 dark:border-teal-800/60 flex items-center justify-center shrink-0">
                <img
                  src="/images/pehleai-icon.png"
                  alt="pehleAI"
                  width={28}
                  height={28}
                  className="w-7 h-7 shrink-0 object-contain select-none dark:brightness-125"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold font-heading tracking-tight">
                    <span className="text-[#0E1B2C] dark:text-white">pehle</span>
                    <span className="text-[#0D9488] dark:text-teal-400">AI</span>
                  </span>
                  <span className="bg-orange-50 dark:bg-orange-950/60 text-[#FF6B2B] border border-orange-200/70 dark:border-orange-800/50 text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">
                    {language === 'hi' ? 'जल्द' : 'Soon'}
                  </span>
                </div>
                <p className="text-xs font-medium text-[#475569] dark:text-[#A1A1AA] truncate mt-0.5">
                  {language === 'hi'
                    ? 'भारतीय परिवारों के लिए प्रोएक्टिव AI स्वास्थ्य गाइड'
                    : 'Proactive AI health guide for Indian families'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#0D9488] dark:text-teal-400 shrink-0" />
          </button>
        )}

        {/* Prominent Emergency SOS Card */}
        <EmergencyButton variant="card" />

        {/* Symmetrical 2-Column Service Tile Grid (Exact 6 remaining desktop sidebar routes) */}
        <section aria-label={language === 'hi' ? 'स्वास्थ्य सेवाएं' : 'Health services'}>
          {filteredTiles.length === 0 && !showPehleAiCard ? (
            <div className="card-apple p-6 text-center space-y-1.5">
              <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                {language === 'hi' ? 'कोई मेल खाने वाली सेवा नहीं मिली' : 'No matching services found'}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                {language === 'hi'
                  ? 'कृपया रिपोर्ट्स, दवाइयाँ, भोजन या सेटिंग्स खोजें।'
                  : 'Try searching for reports, medicines, food guide, or settings.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {filteredTiles.map((tile) => {
                const Icon = tile.icon;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => navigate(tile.to)}
                    className="card-apple p-4 text-left flex flex-col justify-between min-h-[132px] cursor-pointer active:scale-[0.98] hover:border-[#0D9488]/40 transition-all"
                  >
                    <div className="w-10 h-10 rounded-2xl bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400 flex items-center justify-center mb-3 shrink-0">
                      <Icon className="w-5 h-5" strokeWidth={2} />
                    </div>
                    <div>
                      <h2 className="text-sm font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading leading-snug">
                        {language === 'hi' ? tile.titleHi : tile.titleEn}
                      </h2>
                      <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] leading-snug mt-1 line-clamp-2">
                        {language === 'hi' ? tile.subtitleHi : tile.subtitleEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Bottom Quick Utility Bar (Accessibility, Language, Theme, Log Out) */}
        <section
          aria-label={language === 'hi' ? 'त्वरित उपयोगिताएँ' : 'Quick controls'}
          className="card-apple p-4 space-y-3"
        >
          {/* Text Size Row */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#64748B] dark:text-[#A1A1AA]">
              {language === 'hi' ? 'अक्षर का आकार' : 'Text Size'}
            </span>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2F2F7] dark:bg-[#161618] border border-slate-200/70 dark:border-neutral-800">
              {(['A', 'A+', 'A++'] as TextSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setTextSize(sz)}
                  className={`min-w-[42px] h-8 px-2.5 rounded-lg text-xs font-heading font-bold transition-all cursor-pointer ${
                    textSize === sz
                      ? 'bg-[#0D9488] text-white shadow-xs'
                      : 'text-[#0E1B2C] dark:text-[#F8FAFC]'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Language + Theme + Log Out */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
              className="min-h-[44px] px-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#161618] border border-slate-200/70 dark:border-neutral-800 text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <span className="text-[#0D9488] dark:text-teal-400 font-extrabold">
                {language === 'en' ? 'अ' : 'A'}
              </span>
              <span>{language === 'en' ? 'हिंदी' : 'English'}</span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              className="min-h-[44px] px-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#161618] border border-slate-200/70 dark:border-neutral-800 text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              {isDarkMode ? (
                <>
                  <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{language === 'hi' ? 'लाइट' : 'Light'}</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-[#64748B] shrink-0" />
                  <span>{language === 'hi' ? 'डार्क' : 'Dark'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] px-2.5 rounded-xl bg-[#FEE2E2]/80 dark:bg-red-500/15 border border-red-200/70 dark:border-red-500/25 text-xs font-bold text-[#B91C1C] dark:text-red-300 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>{language === 'hi' ? 'लॉग आउट' : 'Log Out'}</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
