import { ArrowRight, Check } from 'lucide-react';
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';

interface OnboardingModalProps {
  isOpen: boolean;
  onComplete: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ isOpen, onComplete }) => {
  const { user } = useAuth();
  const { language } = usePreferences();
  const [step, setStep] = useState(1);

  const [name, setName] = useState(user?.name || '');
  const [avatarIndex, setAvatarIndex] = useState(0);

  const [dob, setDob] = useState('1958-04-12');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>('male');

  const [heightCm, setHeightCm] = useState('168');
  const [weightKg, setWeightKg] = useState('72');

  const [conditions, setConditions] = useState<string[]>(['Diabetes', 'High BP']);
  const [goals, setGoals] = useState<string[]>(['Control sugar', 'Keep BP stable']);

  if (!isOpen) return null;

  const avatars = ['A', 'B', 'C', 'D', 'E', 'F'];
  const avatarLabels = ['Elder M', 'Elder F', 'Adult M', 'Adult F', 'Active', 'Calm'];
  const allConditions = ['Diabetes', 'High BP', 'Heart', 'Thyroid', 'Kidney', 'None'];
  const allGoals = ['Control sugar', 'Reduce weight', 'Keep BP stable', 'Daily walks', 'Better sleep'];

  const toggleCondition = (c: string) => {
    if (c === 'None') {
      setConditions(['None']);
      return;
    }
    const filtered = conditions.filter((item) => item !== 'None');
    if (filtered.includes(c)) {
      setConditions(filtered.filter((item) => item !== c));
    } else {
      setConditions([...filtered, c]);
    }
  };

  const toggleGoal = (g: string) => {
    if (goals.includes(g)) {
      setGoals(goals.filter((item) => item !== g));
    } else {
      setGoals([...goals, g]);
    }
  };

  const handleFinish = async () => {
    try {
      await api.updateProfile({ onboardingCompleted: true, name });
    } catch {
      // ignore
    }
    onComplete();
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
      <div className="card-apple p-6 max-w-md w-full relative animate-in zoom-in-95 duration-200 shadow-2xl">
        <button
          type="button"
          onClick={onComplete}
          className="absolute top-5 right-5 text-xs font-semibold text-[#64748B] hover:text-[#0E1B2C] dark:hover:text-white cursor-pointer"
        >
          {language === 'hi' ? 'छोड़ें (Skip)' : 'Skip for now'}
        </button>

        <div className="mb-6">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0D9488] dark:text-[#2DD4BF] mb-2">
            <span>
              {language === 'hi' ? `चरण ${step} / 4` : `Step ${step} of 4 • Setup Profile`}
            </span>
            <span className="tabular-nums">{step * 25}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1C] overflow-hidden">
            <div
              className="h-full bg-[#0D9488] transition-all duration-300 rounded-full"
              style={{ width: `${step * 25}%` }}
            />
          </div>
        </div>

        {/* STEP 1 */}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight">
                {language === 'hi' ? 'pehleCURE में आपका स्वागत है' : 'Welcome to pehleCURE!'}
              </h3>
              <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1">
                {language === 'hi' ? 'कृपया अपनी पहचान चुनें' : "Let's personalize your daily health dashboard"}
              </p>
            </div>

            <div className="grid grid-cols-6 gap-2 my-3">
              {avatars.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAvatarIndex(idx)}
                  className={`h-12 rounded-2xl text-xs font-bold flex items-center justify-center transition-all cursor-pointer ${
                    avatarIndex === idx
                      ? 'bg-[#E6F7F5] dark:bg-[#0D9488]/25 text-[#0D9488] dark:text-[#2DD4BF] ring-2 ring-[#0D9488]'
                      : 'bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#64748B] dark:text-[#A1A1AA]'
                  }`}
                  title={avatarLabels[idx]}
                >
                  {(name?.charAt(0) || 'P').toUpperCase()}
                  {idx + 1}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
                Your Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-12 rounded-2xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-4 font-semibold text-base focus:border-[#0D9488]"
              />
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight">
                {language === 'hi' ? 'आयु एवं लिंग' : 'Age & Gender'}
              </h3>
              <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1">
                Used to tailor accurate BP and Sugar health standards.
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
                Date of Birth
              </label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full h-12 rounded-2xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-4 font-semibold text-base focus:border-[#0D9488]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
                Gender
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['male', 'female', 'other'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`py-3 rounded-xl font-semibold text-sm capitalize transition-all cursor-pointer ${
                      gender === g
                        ? 'bg-[#0D9488] text-white shadow-xs'
                        : 'bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight">
                {language === 'hi' ? 'कद और वज़न' : 'Height & Weight'}
              </h3>
              <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1">
                Computes BMI according to Asian cut-offs automatically.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
                  Height (cm)
                </label>
                <input
                  type="number"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="w-full h-12 rounded-2xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-4 font-bold text-lg text-center tabular-nums focus:border-[#0D9488]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full h-12 rounded-2xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-4 font-bold text-lg text-center tabular-nums focus:border-[#0D9488]"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {step === 4 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight">
                {language === 'hi' ? 'स्वास्थ्य स्थितियां व लक्ष्य' : 'Conditions & Goals'}
              </h3>
              <p className="text-sm font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1">
                Tap all that apply to highlight relevant health alerts.
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2">
                Health Conditions
              </label>
              <div className="flex flex-wrap gap-1.5">
                {allConditions.map((c) => {
                  const active = conditions.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleCondition(c)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1 ${
                        active
                          ? 'bg-[#FF6B2B] text-white shadow-2xs'
                          : 'bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC]'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                      <span>{c}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2">
                Optional Goals
              </label>
              <div className="flex flex-wrap gap-1.5">
                {allGoals.map((g) => {
                  const active = goals.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => toggleGoal(g)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1 ${
                        active
                          ? 'bg-[#0D9488] text-white shadow-2xs'
                          : 'bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC]'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                      <span>{g}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between gap-3 pt-4 border-t border-slate-900/[0.07] dark:border-[#222224]">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="py-2.5 px-4 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-sm font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] cursor-pointer"
            >
              Back
            </button>
          ) : (
            <div />
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="h-11 px-5 rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="h-11 px-5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Finish Setup</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
