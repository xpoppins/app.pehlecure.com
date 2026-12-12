import Fuse from 'fuse.js';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Droplets,
  Heart,
  Loader2,
  MessageCircle,
  Pill,
  Plus,
  RefreshCw,
  Scale,
  Search,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FoodDishIllustration } from '../components/FoodDishIllustration';
import { MemberAvatar } from '../components/MemberAvatar';
import { TopHeader } from '../components/TopHeader';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { SMART_FOODS } from '../data/foodData';
import * as api from '../services/apiClient';
import { FoodItem, FoodVerdict, MealSlot, Medicine, Reading } from '../types';
import {
  analyzeMemberNutritionProfile,
  buildDeterministicDailyInsight,
  detectTimeOfDaySlot,
  EvaluatedFood,
  evaluateFoodForMember,
  evaluateMealPlate,
  getMedicineMealTips,
  getRecommendedForCurrentMeal,
  TimeOfDaySlot,
} from '../utils/foodRecommendationEngine';

type QuickFocusToggle = 'bp_friendly' | 'sugar_safe' | 'elder_light';

const MEAL_TABS: Array<{ id: 'all' | MealSlot; label: string; labelHi: string }> = [
  { id: 'all', label: 'All', labelHi: 'सभी' },
  { id: 'breakfast', label: 'Breakfast', labelHi: 'नाश्ता' },
  { id: 'lunch_dinner', label: 'Lunch & Dinner', labelHi: 'लंच व डिनर' },
  { id: 'tea_snacks', label: 'Tea & Snacks', labelHi: 'चाय व स्नैक्स' },
  { id: 'sweets_drinks', label: 'Sweets & Drinks', labelHi: 'मिठाई व पेय' },
];

const TIME_SLOT_PILLS: Array<{ id: TimeOfDaySlot; label: string; labelHi: string }> = [
  { id: 'breakfast', label: 'Breakfast', labelHi: 'नाश्ता' },
  { id: 'lunch', label: 'Lunch', labelHi: 'दोपहर' },
  { id: 'tea_snacks', label: 'Tea & Snacks', labelHi: 'शाम' },
  { id: 'dinner', label: 'Dinner', labelHi: 'रात' },
];

export const FoodGuide: React.FC = () => {
  const navigate = useNavigate();
  const { user, members, currentMember, isManager } = useAuth();
  const { language } = usePreferences();

  // Role-scoped selectable members: manager sees all family members, normal member strictly locked to self
  const selectableMembers = useMemo(() => {
    if (isManager) return members;
    const own = members.find((m) => m.id === user?.memberId) || currentMember;
    return own ? [own] : [];
  }, [isManager, members, user?.memberId, currentMember]);

  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [showMemberMenu, setShowMemberMenu] = useState<boolean>(false);
  const memberMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isManager) {
      const ownId = user?.memberId || currentMember?.id || '';
      setSelectedMemberId(ownId);
      return;
    }
    if (
      selectableMembers.length > 0 &&
      !selectableMembers.some((m) => m.id === selectedMemberId)
    ) {
      setSelectedMemberId(currentMember?.id || selectableMembers[0].id);
    }
  }, [isManager, selectableMembers, selectedMemberId, user?.memberId, currentMember?.id]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!showMemberMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (memberMenuRef.current && !memberMenuRef.current.contains(e.target as Node)) {
        setShowMemberMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showMemberMenu]);

  const activeMember = useMemo(() => {
    if (!isManager) {
      return members.find((m) => m.id === user?.memberId) || currentMember || null;
    }
    return members.find((m) => m.id === selectedMemberId) || currentMember || members[0] || null;
  }, [isManager, members, selectedMemberId, user?.memberId, currentMember]);

  // Real member vitals & medicines (strictly scoped to activeMember)
  const [readings, setReadings] = useState<Reading[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loadingVitals, setLoadingVitals] = useState<boolean>(true);

  useEffect(() => {
    if (!activeMember?.id) {
      setLoadingVitals(false);
      return;
    }
    let active = true;
    const loadMemberData = async () => {
      setLoadingVitals(true);
      try {
        const [r, m] = await Promise.all([
          api.getReadings({ memberId: activeMember.id, days: 30 }),
          api.getMedicines(activeMember.id),
        ]);
        if (!active) return;
        setReadings(Array.isArray(r) ? r : []);
        setMedicines(Array.isArray(m) ? m : []);
      } catch (err) {
        if (!active) return;
        console.error('Failed to load member data for Food Guide:', err);
        setReadings([]);
        setMedicines([]);
      } finally {
        if (active) setLoadingVitals(false);
      }
    };
    loadMemberData();
    return () => {
      active = false;
    };
  }, [activeMember?.id]);

  // Deterministic nutrition profile & meal recommendations
  const profile = useMemo(
    () => analyzeMemberNutritionProfile(activeMember, readings, medicines),
    [activeMember, readings, medicines]
  );

  const [selectedTimeSlot, setSelectedTimeSlot] = useState<TimeOfDaySlot>(() =>
    detectTimeOfDaySlot(new Date().getHours())
  );

  const evaluatedFoods = useMemo(
    () => SMART_FOODS.map((food) => evaluateFoodForMember(food, profile, SMART_FOODS)),
    [profile]
  );

  const mealBundle = useMemo(
    () => getRecommendedForCurrentMeal(SMART_FOODS, profile, new Date().getHours(), selectedTimeSlot),
    [profile, selectedTimeSlot]
  );

  const medicineTips = useMemo(() => getMedicineMealTips(medicines), [medicines]);

  // Daily Diet Insight (instant deterministic copy + optional anonymised server Gemini enhancement)
  const deterministicInsight = useMemo(
    () =>
      buildDeterministicDailyInsight(
        activeMember?.name || 'Family Member',
        profile,
        mealBundle.bestPicks,
        language
      ),
    [activeMember?.name, profile, mealBundle.bestPicks, language]
  );

  const [aiInsightText, setAiInsightText] = useState<string | null>(null);
  const [loadingAiInsight, setLoadingAiInsight] = useState<boolean>(false);

  useEffect(() => {
    setAiInsightText(null);
    if (!activeMember?.id || loadingVitals || !profile.hasReadings) return;

    let active = true;
    const fetchInsight = async () => {
      setLoadingAiInsight(true);
      try {
        const res = await api.getFoodInsight({
          memberId: activeMember.id,
          bpStatus: profile.bpStatus,
          bpAvg:
            profile.bpAvgSys && profile.bpAvgDia
              ? `${profile.bpAvgSys}/${profile.bpAvgDia}`
              : undefined,
          sugarStatus: profile.sugarStatus,
          sugarAvg: profile.sugarAvg ? `${profile.sugarAvg}` : undefined,
          bmiCategory: profile.bmiCategoryLabel,
          trendDirection: profile.trendDirection,
          language,
        });
        if (active && res?.insight && res.source === 'ai') {
          setAiInsightText(res.insight);
        }
      } catch {
        // Silently keep deterministic local insight when offline or unavailable
      } finally {
        if (active) setLoadingAiInsight(false);
      }
    };
    fetchInsight();
    return () => {
      active = false;
    };
  }, [
    activeMember?.id,
    loadingVitals,
    profile.hasReadings,
    profile.bpStatus,
    profile.bpAvgSys,
    profile.bpAvgDia,
    profile.sugarStatus,
    profile.sugarAvg,
    profile.bmiCategoryLabel,
    profile.trendDirection,
    language,
  ]);

  // Interactive Plate Simulator state (up to 4 items)
  const [plateFoodIds, setPlateFoodIds] = useState<string[]>([]);
  const [plateCollapsed, setPlateCollapsed] = useState<boolean>(false);
  const [plateToast, setPlateToast] = useState<string | null>(null);

  const plateFoods = useMemo(
    () =>
      plateFoodIds
        .map((id) => SMART_FOODS.find((f) => f.id === id))
        .filter((f): f is FoodItem => Boolean(f)),
    [plateFoodIds]
  );

  const plateEval = useMemo(() => evaluateMealPlate(plateFoods, profile), [plateFoods, profile]);

  const showToast = (msg: string) => {
    setPlateToast(msg);
    window.setTimeout(() => setPlateToast(null), 2600);
  };

  const toggleFoodOnPlate = (food: FoodItem) => {
    setPlateFoodIds((prev) => {
      if (prev.includes(food.id)) {
        return prev.filter((id) => id !== food.id);
      }
      if (prev.length >= 4) {
        showToast(
          language === 'hi'
            ? 'प्लेट में अधिकतम 4 भोजन चुने जा सकते हैं'
            : 'Plate holds up to 4 items — remove one to test another'
        );
        return prev;
      }
      setPlateCollapsed(false);
      return [...prev, food.id];
    });
  };

  // Search (Fuse.js), Traffic-light filter, Meal slot tabs, & Quick focus chips
  const [searchInput, setSearchInput] = useState<string>('');
  const [verdictFilter, setVerdictFilter] = useState<'all' | FoodVerdict>('all');
  const [mealFilter, setMealFilter] = useState<'all' | MealSlot>('all');
  const [focusToggles, setFocusToggles] = useState<QuickFocusToggle[]>([]);
  const [highlightedFoodId, setHighlightedFoodId] = useState<string | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const fuse = useMemo(
    () =>
      new Fuse(evaluatedFoods, {
        keys: [
          { name: 'food.name', weight: 0.45 },
          { name: 'food.hindiName', weight: 0.25 },
          { name: 'food.category', weight: 0.12 },
          { name: 'food.tags', weight: 0.1 },
          { name: 'actionTip', weight: 0.08 },
        ],
        threshold: 0.34,
        ignoreLocation: true,
      }),
    [evaluatedFoods]
  );

  const filteredFoods = useMemo(() => {
    const trimmed = searchInput.trim();
    let list: EvaluatedFood[] = trimmed
      ? fuse.search(trimmed).map((r) => r.item)
      : evaluatedFoods;

    if (verdictFilter !== 'all') {
      list = list.filter((e) => e.verdict === verdictFilter);
    }

    if (mealFilter !== 'all') {
      list = list.filter((e) => e.food.mealSlot.includes(mealFilter));
    }

    if (focusToggles.includes('bp_friendly')) {
      list = list.filter((e) => e.food.sodiumLevel === 'low');
    }
    if (focusToggles.includes('sugar_safe')) {
      list = list.filter((e) => e.food.glycemicImpact === 'low');
    }
    if (focusToggles.includes('elder_light')) {
      list = list.filter((e) => e.food.elderEasyDigest);
    }

    if (!trimmed) {
      // Keep safe & high-match personalized foods prioritized while showing a clear spread
      return [...list].sort((a, b) => b.matchScore - a.matchScore);
    }
    return list;
  }, [evaluatedFoods, fuse, searchInput, verdictFilter, mealFilter, focusToggles]);

  const toggleQuickFocus = (key: QuickFocusToggle) => {
    setFocusToggles((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleJumpToSwap = (targetFoodId: string) => {
    // Clear filters that could hide the healthier swap
    setSearchInput('');
    setVerdictFilter('all');
    setMealFilter('all');
    setFocusToggles([]);
    setHighlightedFoodId(targetFoodId);

    window.setTimeout(() => {
      const el = cardRefs.current[targetFoodId];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);

    window.setTimeout(() => {
      setHighlightedFoodId((curr) => (curr === targetFoodId ? null : curr));
    }, 2600);
  };

  // Safe WhatsApp menu export link (never uses window.open)
  const shareMenuUrl = useMemo(() => {
    const name = activeMember?.name || 'Family Member';
    const modes = profile.activeModes.map((m) => m.label).join(', ');
    const safeLines = mealBundle.bestPicks
      .map((p, idx) => `${idx + 1}. ${p.food.name} — ${p.whyLine}`)
      .join('\n');
    const swapLines = mealBundle.smartSwaps
      .map((s) => `• Instead of ${s.from.food.name} → ${s.to.name} (${s.benefit})`)
      .join('\n');

    const text = [
      `pehleCURE Smart Safe Menu — ${name}`,
      `Focus: ${modes}`,
      ``,
      `Top ${mealBundle.slotLabel} Picks:`,
      safeLines || '• Moong Dal Khichdi, Oats Vegetable Upma, Fresh Curd',
      swapLines ? `\nSmart Kitchen Swaps:\n${swapLines}` : '',
      ``,
      `For nutrition awareness only. Not medical advice.`,
    ]
      .filter(Boolean)
      .join('\n');

    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [activeMember?.name, profile.activeModes, mealBundle]);

  const firstName = activeMember?.name?.split(' ')[0] || 'Member';

  const verdictBadgeMeta = (verdict: FoodVerdict) => {
    if (verdict === 'safe') {
      return {
        label: language === 'hi' ? 'सुरक्षित / अच्छा' : 'SAFE / GOOD',
        cls: 'bg-[#DCFCE7] text-[#047857] dark:bg-emerald-500/15 dark:text-emerald-300',
        icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />,
      };
    }
    if (verdict === 'moderate') {
      return {
        label: language === 'hi' ? 'संतुलित मात्रा' : 'MODERATE',
        cls: 'bg-[#FEF3C7] text-[#B45309] dark:bg-amber-500/15 dark:text-amber-300',
        icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />,
      };
    }
    return {
      label: language === 'hi' ? 'सीमित / बचें' : 'LIMIT / AVOID',
      cls: 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-red-500/15 dark:text-red-300',
      icon: <AlertOctagon className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />,
    };
  };

  const vitalStatusTone = (status: string) => {
    if (status === 'green') {
      return 'text-[#047857] dark:text-emerald-400';
    }
    if (status === 'amber' || status === 'yellow') {
      return 'text-[#B45309] dark:text-amber-400';
    }
    if (status === 'red') {
      return 'text-[#B91C1C] dark:text-red-400';
    }
    return 'text-[#64748B] dark:text-[#A1A1AA]';
  };

  const statusWord = (status: string) => {
    if (status === 'green') return language === 'hi' ? 'उत्तम' : 'Optimal';
    if (status === 'amber' || status === 'yellow') return language === 'hi' ? 'ध्यान दें' : 'Watch';
    if (status === 'red') return language === 'hi' ? 'उच्च' : 'Elevated';
    return language === 'hi' ? 'डेटा नहीं' : 'Not logged';
  };

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black pb-28 lg:pb-12 transition-colors">
      <TopHeader />

      {/* Lightweight Toast */}
      {plateToast && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-70 px-4 py-2.5 rounded-full bg-[#0E1B2C] text-white dark:bg-white dark:text-[#0E1B2C] text-xs font-semibold shadow-xl flex items-center gap-2"
        >
          <Utensils className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
          <span>{plateToast}</span>
        </div>
      )}

      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 text-left">
        {/* A. PAGE HEADER & MEMBER CONTEXT SWITCHER */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[28px] sm:text-[34px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-[-0.025em] leading-tight">
              {language === 'hi' ? 'भोजन गाइड (Food Guide)' : 'Food Guide'}
            </h1>
            <p className="text-xs sm:text-[13px] font-semibold text-[#64748B] dark:text-[#A1A1AA] mt-1 tracking-[0.02em]">
              {language === 'hi'
                ? 'ताज़ा वाइटल्स और रुझानों के आधार पर व्यक्तिगत भोजन मार्गदर्शन'
                : 'Personalized meal guidance powered by live vitals & trends'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            {/* Member Context Switcher (Interactive for Manager, Strictly Locked for Member) */}
            <div ref={memberMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  if (isManager && selectableMembers.length > 1) {
                    setShowMemberMenu((v) => !v);
                  }
                }}
                aria-haspopup={isManager && selectableMembers.length > 1 ? 'listbox' : undefined}
                aria-expanded={showMemberMenu}
                className={`min-h-[44px] pl-2 pr-3.5 py-1.5 rounded-full bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.08] dark:border-[#1F1F1F] shadow-2xs inline-flex items-center gap-2.5 transition-all ${
                  isManager && selectableMembers.length > 1
                    ? 'cursor-pointer hover:border-[#0D9488]'
                    : 'cursor-default'
                }`}
              >
                {activeMember && <MemberAvatar member={activeMember} size="xs" />}
                <span className="text-xs sm:text-sm font-medium text-[#475569] dark:text-[#A1A1AA] whitespace-nowrap">
                  {language === 'hi' ? 'जांच:' : 'Checking for:'}{' '}
                  <strong className="font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                    {firstName}
                  </strong>
                  <span className="hidden sm:inline text-xs text-[#64748B] dark:text-[#A1A1AA]">
                    {' '}
                    ({profile.conditionSummary})
                  </span>
                </span>
                {isManager && selectableMembers.length > 1 && (
                  <ChevronDown
                    className={`w-4 h-4 text-[#64748B] transition-transform ${
                      showMemberMenu ? 'rotate-180' : ''
                    }`}
                  />
                )}
              </button>

              {isManager && showMemberMenu && selectableMembers.length > 1 && (
                <div
                  role="listbox"
                  aria-label="Switch family member for food recommendations"
                  className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-[#0D0D0F] border border-slate-900/10 dark:border-[#242428] shadow-xl py-1.5 z-40"
                >
                  <p className="px-3.5 py-1.5 text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                    Switch family member
                  </p>
                  {selectableMembers.map((member) => {
                    const selected = member.id === activeMember?.id;
                    return (
                      <button
                        key={member.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setSelectedMemberId(member.id);
                          setShowMemberMenu(false);
                        }}
                        className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#E6F7F5] dark:bg-teal-950/50 text-[#0D9488] dark:text-teal-300'
                            : 'hover:bg-[#F8FAFC] dark:hover:bg-[#161618] text-[#0E1B2C] dark:text-[#F8FAFC]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <MemberAvatar member={member} size="xs" isSelected={selected} />
                          <div className="min-w-0">
                            <p className="text-sm font-bold truncate">
                              {member.name}
                              {member.id === user?.memberId ? ' (You)' : ''}
                            </p>
                            <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA] truncate">
                              {member.relation}
                            </p>
                          </div>
                        </div>
                        {selected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Share Safe Menu (WhatsApp) */}
            <a
              href={shareMenuUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 py-2 rounded-full bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.08] dark:border-[#1F1F1F] hover:border-[#0D9488] text-[#0E1B2C] dark:text-[#F8FAFC] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 text-[#16A34A]" />
              <span>{language === 'hi' ? 'सुरक्षित मेनू शेयर करें' : 'Share Safe Menu'}</span>
            </a>
          </div>
        </div>

        {/* B. LIVE VITALS-TO-PLATE PROFILE + DAILY DIET INSIGHT (2-COLUMN BENTO) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
          {/* Left Card (60% ≈ 7/12): Today's Nutrition Profile */}
          <div className="lg:col-span-7 rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                  {language === 'hi'
                    ? `${firstName} की आज की पोषण प्रोफ़ाइल`
                    : `Today's Nutrition Profile for ${firstName}`}
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                  {loadingVitals
                    ? 'Reading latest 30-day vitals...'
                    : profile.hasReadings
                    ? `Live deterministic food verdicts based on ${firstName}'s recent readings & Asian BMI`
                    : 'Using preventive heart-healthy defaults until first vital check is logged'}
                </p>
              </div>
              {loadingVitals && (
                <Loader2 className="w-4 h-4 animate-spin text-[#0D9488] shrink-0" />
              )}
            </div>

            {!loadingVitals && !profile.hasReadings ? (
              <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                    {language === 'hi'
                      ? 'व्यक्तिगत भोजन सुझाव के लिए BP या शुगर लॉग करें'
                      : 'Log BP or Sugar to unlock vitals-based meal recommendations'}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                    Every dish card automatically adapts once readings are recorded.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/add-reading')}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" strokeWidth={2.5} />
                  <span>{language === 'hi' ? 'माप जोड़ें' : 'Log Vitals'}</span>
                </button>
              </div>
            ) : (
              /* Real Live Vital Metrics Row */
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#A1A1AA] font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-rose-500" />
                      BP Avg
                    </span>
                    <span className={`font-bold ${vitalStatusTone(profile.bpStatus)}`}>
                      {statusWord(profile.bpStatus)}
                    </span>
                  </div>
                  <p className="text-base sm:text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] mt-1 tabular-nums">
                    {profile.bpAvgSys && profile.bpAvgDia
                      ? `${profile.bpAvgSys}/${profile.bpAvgDia}`
                      : '--'}
                    <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] ml-1">
                      mmHg
                    </span>
                  </p>
                </div>

                <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#A1A1AA] font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <Droplets className="w-3.5 h-3.5 text-[#0D9488]" />
                      {profile.sugarIsFasting ? 'Fasting Sugar' : 'Avg Sugar'}
                    </span>
                    <span className={`font-bold ${vitalStatusTone(profile.sugarStatus)}`}>
                      {statusWord(profile.sugarStatus)}
                    </span>
                  </div>
                  <p className="text-base sm:text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] mt-1 tabular-nums">
                    {profile.sugarAvg ?? '--'}
                    <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] ml-1">
                      mg/dL
                    </span>
                  </p>
                </div>

                <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#A1A1AA] font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <Scale className="w-3.5 h-3.5 text-amber-500" />
                      Asian BMI
                    </span>
                    <span className={`font-bold ${vitalStatusTone(profile.bmiStatus)}`}>
                      {profile.bmiValue !== null ? statusWord(profile.bmiStatus) : 'Not logged'}
                    </span>
                  </div>
                  <p className="text-base sm:text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] mt-1 tabular-nums">
                    {profile.bmiValue !== null ? profile.bmiValue.toFixed(1) : '--'}
                    {profile.latestWeightKg ? (
                      <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] ml-1.5">
                        ({profile.latestWeightKg} kg)
                      </span>
                    ) : null}
                  </p>
                </div>
              </div>
            )}

            {/* Active Diet Focus Modes */}
            <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-slate-900/[0.06] dark:border-[#1F1F1F]">
              <span className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                {language === 'hi' ? 'सक्रिय आहार फोकस:' : 'Active Focus:'}
              </span>
              {profile.activeModes.map((mode) => {
                const modeColor =
                  mode.tone === 'rose'
                    ? 'text-[#B91C1C] dark:text-red-300 bg-[#FEE2E2]/80 dark:bg-red-500/15'
                    : mode.tone === 'amber'
                    ? 'text-[#B45309] dark:text-amber-300 bg-[#FEF3C7]/85 dark:bg-amber-500/15'
                    : mode.tone === 'emerald'
                    ? 'text-[#047857] dark:text-emerald-300 bg-[#DCFCE7]/85 dark:bg-emerald-500/15'
                    : 'text-[#0D9488] dark:text-teal-300 bg-[#E6F7F5] dark:bg-teal-500/15';
                return (
                  <span
                    key={mode.id}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold ${modeColor}`}
                  >
                    {language === 'hi' ? mode.labelHi : mode.label}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Right Card (40% ≈ 5/12): Daily Diet Insight (matches reference screenshot!) */}
          <div className="lg:col-span-5 rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#FF6B2B] shrink-0" />
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                    {language === 'hi' ? 'दैनिक आहार सलाह' : 'Daily Diet Insight'}
                  </h2>
                </div>
                {loadingAiInsight && (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#94A3B8]" />
                )}
              </div>

              <p className="text-sm sm:text-[15px] leading-relaxed text-[#334155] dark:text-[#CBD5E1] font-medium">
                {aiInsightText || deterministicInsight}
              </p>
            </div>

            <p className="text-[11px] sm:text-xs text-[#94A3B8] dark:text-[#71717A] pt-3 border-t border-slate-900/[0.06] dark:border-[#1F1F1F]">
              {language === 'hi'
                ? 'केवल पोषण जागरूकता के लिए। यह चिकित्सीय सलाह नहीं है। हमेशा अपने डॉक्टर या आहार विशेषज्ञ से परामर्श लें।'
                : 'For nutrition awareness only. Not medical advice. Always consult your doctor or dietitian.'}
            </p>
          </div>
        </section>

        {/* C. TIME-OF-DAY COACH RAIL ("BEST PICKS RIGHT NOW") + SMART SWAP + MEDICINE TIMING */}
        <section className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Clock className="w-5 h-5 text-[#0D9488] dark:text-teal-400 shrink-0" />
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                  {language === 'hi'
                    ? `${firstName} के लिए ${mealBundle.slotLabelHi} के श्रेष्ठ विकल्प`
                    : `Smart ${mealBundle.slotLabel} Picks for ${firstName}`}
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                  Top safe picks ranked for your current vital profile
                </p>
              </div>
            </div>

            {/* Compact Time-Slot Segmented Switcher */}
            <div
              role="tablist"
              aria-label="Choose meal time"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] border border-slate-900/[0.06] dark:border-[#1F1F1F] self-start sm:self-auto overflow-x-auto max-w-full"
            >
              {TIME_SLOT_PILLS.map((pill) => {
                const active = selectedTimeSlot === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedTimeSlot(pill.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white dark:bg-[#0A0A0A] text-[#0E1B2C] dark:text-white shadow-2xs'
                        : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                    }`}
                  >
                    {language === 'hi' ? pill.labelHi : pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3 Best Picks Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {mealBundle.bestPicks.map((pick) => {
              const onPlate = plateFoodIds.includes(pick.food.id);
              return (
                <div
                  key={pick.food.id}
                  className="rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <FoodDishIllustration iconKey={pick.food.iconKey} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#047857] dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Best Pick</span>
                      </div>
                      <h3 className="text-sm sm:text-[15px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] leading-snug mt-0.5 truncate">
                        {language === 'hi' && pick.food.hindiName
                          ? pick.food.hindiName
                          : pick.food.name}
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5 leading-snug">
                        {pick.whyLine}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-900/[0.06] dark:border-[#1F1F1F]">
                    <span className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] truncate">
                      {pick.food.tags.slice(0, 2).join(' · ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleFoodOnPlate(pick.food)}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                        onPlate
                          ? 'bg-[#0D9488] text-white'
                          : 'bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.08] dark:border-[#242428] text-[#0E1B2C] dark:text-[#F8FAFC] hover:border-[#0D9488]'
                      }`}
                    >
                      {onPlate ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      <span>{onPlate ? 'On Plate' : 'Plate'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Smart Kitchen Swap Highlight Row */}
          {mealBundle.smartSwaps.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {mealBundle.smartSwaps.map((swap) => (
                <div
                  key={swap.from.food.id}
                  className="rounded-2xl bg-[#FFF7ED]/70 dark:bg-orange-950/20 border border-[#FF6B2B]/20 dark:border-orange-900/50 px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[#C2410C] dark:text-orange-400">
                      Smart Kitchen Swap
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] mt-0.5">
                      Craving {swap.from.food.name}? →{' '}
                      <span className="text-[#0D9488] dark:text-teal-400">
                        Try {swap.to.name}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                      {swap.benefit}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleJumpToSwap(swap.to.id)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.08] dark:border-[#242428] hover:border-[#0D9488] text-xs font-bold text-[#0D9488] dark:text-teal-400 inline-flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <span>View</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Medicine-to-Meal Timing Awareness Strip (shown automatically when prescriptions exist) */}
          {medicineTips.length > 0 && (
            <div className="rounded-2xl bg-teal-50/75 dark:bg-teal-950/30 border border-teal-200/75 dark:border-teal-900/60 px-4 py-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0F766E] dark:text-teal-300">
                <Pill className="w-4 h-4 shrink-0" />
                <span>
                  {language === 'hi'
                    ? `${firstName} की दवा और भोजन समय जागरूकता`
                    : `Medicine & Meal Timing Awareness for ${firstName}`}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {medicineTips.map((mt) => (
                  <p
                    key={mt.id}
                    className="text-xs sm:text-[13px] text-[#115E59] dark:text-teal-100/90 leading-relaxed"
                  >
                    <strong className="font-bold">{mt.timingLabel}:</strong>{' '}
                    {language === 'hi' ? mt.tipHi : mt.tip}
                  </p>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* D. INTERACTIVE "BUILD & CHECK MY PLATE" SIMULATOR */}
        <section className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => setPlateCollapsed((v) => !v)}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400 flex items-center justify-center shrink-0">
                <Utensils className="w-4.5 h-4.5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                  {language === 'hi'
                    ? `मेरी प्लेट जांचें (${plateFoods.length}/4)`
                    : `Build & Check My Plate (${plateFoods.length}/4)`}
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                  Combine up to 4 items to check combined BP &amp; blood sugar impact for {firstName}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-2">
              {plateFoods.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPlateFoodIds([])}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA] hover:text-[#B91C1C] dark:hover:text-red-400 cursor-pointer whitespace-nowrap"
                >
                  Clear Plate
                </button>
              )}
              <button
                type="button"
                onClick={() => setPlateCollapsed((v) => !v)}
                aria-expanded={!plateCollapsed}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] text-xs font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <span>{plateCollapsed ? 'Open' : 'Hide'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    plateCollapsed ? '' : 'rotate-180'
                  }`}
                />
              </button>
            </div>
          </div>

          {!plateCollapsed && (
            <div className="mt-4 pt-4 border-t border-slate-900/[0.06] dark:border-[#1F1F1F] space-y-4">
              {plateFoods.length === 0 ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#121214] border border-dashed border-slate-300 dark:border-[#242428] px-4 py-3.5">
                  <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#A1A1AA]">
                    Tap <strong className="text-[#0E1B2C] dark:text-white">+ Add to Plate</strong> on
                    any dish below—or try a sample combo like Paratha + Curd + Pickle.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setPlateFoodIds(['aloo-paratha', 'greek-yogurt-curd', 'papad-pickle-achar'])
                    }
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    Try Sample Plate
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  {/* Selected Items + Coach Tip */}
                  <div className="lg:col-span-7 space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {plateFoods.map((item) => (
                        <span
                          key={item.id}
                          className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] border border-slate-900/[0.07] dark:border-[#242428] text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC]"
                        >
                          <span>{item.name}</span>
                          <button
                            type="button"
                            onClick={() => toggleFoodOnPlate(item)}
                            aria-label={`Remove ${item.name} from plate`}
                            className="w-5 h-5 rounded-full hover:bg-slate-300/60 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>

                    <div className="flex items-start gap-2.5">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold shrink-0 ${
                          plateEval.verdict === 'balanced'
                            ? 'bg-[#DCFCE7] text-[#047857] dark:bg-emerald-500/15 dark:text-emerald-300'
                            : plateEval.verdict === 'watch'
                            ? 'bg-[#FEF3C7] text-[#B45309] dark:bg-amber-500/15 dark:text-amber-300'
                            : 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-red-500/15 dark:text-red-300'
                        }`}
                      >
                        {plateEval.verdict === 'balanced' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : plateEval.verdict === 'watch' ? (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        ) : (
                          <AlertOctagon className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {language === 'hi' ? plateEval.verdictLabelHi : plateEval.verdictLabel}
                        </span>
                      </span>
                      <p className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                        {language === 'hi' ? plateEval.coachTipHi : plateEval.coachTip}
                      </p>
                    </div>
                  </div>

                  {/* BP Load & Sugar Spike Meters */}
                  <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] p-3">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-[#475569] dark:text-[#A1A1AA]">BP Load</span>
                        <span
                          className={`tabular-nums ${
                            plateEval.bpLoadLabel === 'High'
                              ? 'text-[#B91C1C] dark:text-red-400'
                              : plateEval.bpLoadLabel === 'Moderate'
                              ? 'text-[#B45309] dark:text-amber-400'
                              : 'text-[#047857] dark:text-emerald-400'
                          }`}
                        >
                          {plateEval.bpLoadLabel}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 dark:bg-[#242428] mt-2 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            plateEval.bpLoadLabel === 'High'
                              ? 'bg-[#EF4444]'
                              : plateEval.bpLoadLabel === 'Moderate'
                              ? 'bg-[#F59E0B]'
                              : 'bg-[#10B981]'
                          }`}
                          style={{ width: `${plateEval.bpLoadPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.06] dark:border-[#1F1F1F] p-3">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-[#475569] dark:text-[#A1A1AA]">Sugar Spike</span>
                        <span
                          className={`tabular-nums ${
                            plateEval.sugarSpikeLabel === 'High'
                              ? 'text-[#B91C1C] dark:text-red-400'
                              : plateEval.sugarSpikeLabel === 'Moderate'
                              ? 'text-[#B45309] dark:text-amber-400'
                              : 'text-[#047857] dark:text-emerald-400'
                          }`}
                        >
                          {plateEval.sugarSpikeLabel}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 dark:bg-[#242428] mt-2 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            plateEval.sugarSpikeLabel === 'High'
                              ? 'bg-[#EF4444]'
                              : plateEval.sugarSpikeLabel === 'Moderate'
                              ? 'bg-[#F59E0B]'
                              : 'bg-[#10B981]'
                          }`}
                          style={{ width: `${plateEval.sugarSpikePct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* E. SMART SEARCH, TRAFFIC-LIGHT FILTERS & MEAL TABS (Reference Aesthetic) */}
        <section className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
          {/* Search Bar */}
          <form
            onSubmit={(e) => e.preventDefault()}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <div className="relative flex-1">
              <label htmlFor="smart-food-search" className="sr-only">
                Search any food
              </label>
              <Search className="w-4.5 h-4.5 text-[#64748B] dark:text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="smart-food-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={
                  language === 'hi'
                    ? 'कोई भी भोजन खोजें: पराठा, करेला, ओट्स, दाल, चाय, फल...'
                    : 'Search any food: Paratha, Karela, Oats, Rice, Chai, Fruits...'
                }
                className="w-full min-h-[48px] pl-10 pr-16 rounded-xl bg-[#F8FAFC] dark:bg-[#121214] border border-slate-900/[0.09] dark:border-[#242428] text-sm sm:text-[15px] font-medium text-[#0E1B2C] dark:text-[#F8FAFC] placeholder:text-[#64748B] dark:placeholder:text-[#71717A] focus:outline-none focus:border-[#0D9488] focus:bg-white dark:focus:bg-[#141416] transition-all"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#0D9488] dark:text-teal-400 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <button
              type="submit"
              className="min-h-[48px] px-6 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-bold shadow-xs active:scale-[0.98] transition-all cursor-pointer shrink-0 whitespace-nowrap"
            >
              {language === 'hi' ? 'खोजें' : 'Search'}
            </button>
          </form>

          {/* Traffic-Light Filter Buttons */}
          <div
            role="group"
            aria-label="Filter by safety verdict"
            className="flex items-center gap-2 flex-wrap"
          >
            <button
              type="button"
              onClick={() => setVerdictFilter('all')}
              className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                verdictFilter === 'all'
                  ? 'bg-[#0E1B2C] text-white dark:bg-white dark:text-[#0E1B2C]'
                  : 'bg-[#F2F2F7] dark:bg-[#141416] text-[#475569] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
              }`}
            >
              {language === 'hi' ? 'सभी भोजन' : 'All Meals'}
            </button>

            <button
              type="button"
              onClick={() => setVerdictFilter('safe')}
              className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                verdictFilter === 'safe'
                  ? 'bg-[#047857] text-white ring-2 ring-[#047857]/25'
                  : 'bg-[#DCFCE7] text-[#047857] dark:bg-emerald-500/15 dark:text-emerald-300 hover:brightness-95'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'सुरक्षित / अच्छा' : 'Safe / Recommended'}</span>
            </button>

            <button
              type="button"
              onClick={() => setVerdictFilter('moderate')}
              className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                verdictFilter === 'moderate'
                  ? 'bg-[#B45309] text-white ring-2 ring-[#B45309]/25'
                  : 'bg-[#FEF3C7] text-[#B45309] dark:bg-amber-500/15 dark:text-amber-300 hover:brightness-95'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'संतुलित मात्रा' : 'Moderate Portion'}</span>
            </button>

            <button
              type="button"
              onClick={() => setVerdictFilter('limit')}
              className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                verdictFilter === 'limit'
                  ? 'bg-[#B91C1C] text-white ring-2 ring-[#B91C1C]/25'
                  : 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-red-500/15 dark:text-red-300 hover:brightness-95'
              }`}
            >
              <AlertOctagon className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'सीमित / बचें' : 'Limit / Avoid'}</span>
            </button>
          </div>

          {/* Meal Slot Tabs (Apple Health Underlined Style) + Quick Focus Toggles */}
          <div className="pt-2 border-t border-slate-900/[0.06] dark:border-[#1F1F1F] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Filter by meal category"
              className="flex items-center gap-5 overflow-x-auto pb-0.5"
            >
              {MEAL_TABS.map((tab) => {
                const active = mealFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMealFilter(tab.id)}
                    className={`pb-2 text-xs sm:text-sm font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#0D9488] text-[#0D9488] dark:text-teal-400 dark:border-teal-400'
                        : 'border-transparent text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                    }`}
                  >
                    {language === 'hi' ? tab.labelHi : tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {(
                [
                  { id: 'bp_friendly', label: 'BP Friendly' },
                  { id: 'sugar_safe', label: 'Sugar Safe' },
                  { id: 'elder_light', label: 'Light for Elders' },
                ] as const
              ).map((chip) => {
                const active = focusToggles.includes(chip.id);
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleQuickFocus(chip.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#E6F7F5] dark:bg-teal-950/60 border-[#0D9488] text-[#0D9488] dark:text-teal-300'
                        : 'bg-[#F8FAFC] dark:bg-[#141416] border-slate-900/[0.07] dark:border-[#242428] text-[#475569] dark:text-[#A1A1AA] hover:border-[#0D9488]/60'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* F. 3-COLUMN PERSONALIZED MEAL CARDS GRID */}
        <section aria-label="Personalized food list" className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
              Showing <strong className="text-[#0E1B2C] dark:text-white">{filteredFoods.length}</strong>{' '}
              personalized meals for {firstName}
            </p>
            {(searchInput || verdictFilter !== 'all' || mealFilter !== 'all' || focusToggles.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setVerdictFilter('all');
                  setMealFilter('all');
                  setFocusToggles([]);
                }}
                className="text-xs font-bold text-[#0D9488] dark:text-teal-400 hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>

          {filteredFoods.length === 0 ? (
            <div className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] p-10 text-center space-y-3">
              <p className="text-base font-bold text-[#0E1B2C] dark:text-white">
                No meals match your current search &amp; filters
              </p>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#A1A1AA]">
                Try searching simpler terms like Dal, Oats, Karela, Chai, Eggs, or reset filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setVerdictFilter('all');
                  setMealFilter('all');
                  setFocusToggles([]);
                }}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0D9488] text-white text-xs sm:text-sm font-bold cursor-pointer"
              >
                Show All Foods
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
              {filteredFoods.map((entry) => {
                const { food, verdict, personalizedReason, actionTip, smartSwap } = entry;
                const badge = verdictBadgeMeta(verdict);
                const onPlate = plateFoodIds.includes(food.id);
                const isHighlighted = highlightedFoodId === food.id;

                return (
                  <article
                    key={food.id}
                    ref={(el) => {
                      cardRefs.current[food.id] = el as HTMLDivElement | null;
                    }}
                    className={`rounded-[20px] bg-white dark:bg-[#0A0A0A] border p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4 transition-all ${
                      isHighlighted
                        ? 'border-[#0D9488] ring-2 ring-[#0D9488]/30 dark:ring-teal-400/30'
                        : 'border-slate-900/[0.07] dark:border-[#1F1F1F] hover:border-slate-900/15 dark:hover:border-[#2E2E32]'
                    }`}
                  >
                    <div className="space-y-3.5">
                      {/* Centered Dish Visual + Title + Traffic-Light Verdict (Matches Reference Layout) */}
                      <div className="flex flex-col items-center text-center gap-2.5">
                        <FoodDishIllustration iconKey={food.iconKey} size="md" />

                        <div className="space-y-0.5">
                          <h3 className="text-base sm:text-[17px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading leading-snug">
                            {language === 'hi' && food.hindiName ? food.hindiName : food.name}
                          </h3>
                          {food.hindiName && (
                            <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">
                              {language === 'hi' ? food.name : food.hindiName}
                            </p>
                          )}
                        </div>

                        <div
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold tracking-[0.03em] ${badge.cls}`}
                        >
                          {badge.icon}
                          <span>{badge.label}</span>
                        </div>

                        {personalizedReason && (
                          <p className="text-xs font-semibold text-[#0D9488] dark:text-teal-400">
                            For {firstName}: {personalizedReason}
                          </p>
                        )}
                      </div>

                      {/* Actionable Elder-Friendly Tip */}
                      <p className="text-xs sm:text-[13.5px] leading-relaxed text-[#334155] dark:text-[#CBD5E1] text-left">
                        {language === 'hi' ? food.portionAdviceHi : actionTip}
                      </p>

                      {/* Quiet Unboxed Metadata Line */}
                      <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] text-left">
                        {food.tags.slice(0, 3).join(' · ')}
                      </p>
                    </div>

                    {/* Bottom Card Action Row */}
                    <div className="pt-3 border-t border-slate-900/[0.06] dark:border-[#1F1F1F] flex items-center justify-between gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => toggleFoodOnPlate(food)}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                          onPlate
                            ? 'bg-[#0D9488] text-white shadow-2xs'
                            : 'bg-[#F2F2F7] dark:bg-[#141416] text-[#0E1B2C] dark:text-[#F8FAFC] hover:bg-[#E6F7F5] hover:text-[#0D9488] dark:hover:bg-teal-950/60 dark:hover:text-teal-300'
                        }`}
                      >
                        {onPlate ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        <span>{onPlate ? 'On Plate' : 'Add to Plate'}</span>
                      </button>

                      {verdict !== 'safe' && smartSwap && (
                        <button
                          type="button"
                          onClick={() => handleJumpToSwap(smartSwap.id)}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#0D9488] dark:text-teal-400 hover:bg-[#E6F7F5] dark:hover:bg-teal-950/50 inline-flex items-center gap-1 transition-colors cursor-pointer max-w-[190px]"
                          title={`Jump to healthier swap: ${smartSwap.name}`}
                        >
                          <span className="truncate">Swap: {smartSwap.name.split('(')[0].trim()}</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
