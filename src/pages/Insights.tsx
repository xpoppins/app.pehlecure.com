import { ArrowRight, FileText, Sparkles, Utensils } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MedicinesSchedule } from '../components/MedicinesSchedule';
import { ShareDoctorReport } from '../components/ShareDoctorReport';
import { TopHeader } from '../components/TopHeader';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import { Medicine, Reading } from '../types';

export const Insights: React.FC = () => {
  const navigate = useNavigate();
  const { user, members } = useAuth();
  const { language } = usePreferences();

  const currentMember = members.find((m) => m.id === user?.memberId) || members[0];
  const [readings, setReadings] = useState<Reading[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [summaryLines, setSummaryLines] = useState<string[]>([]);
  const [summaryLinesHi, setSummaryLinesHi] = useState<string[]>([]);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [showDoctorReport, setShowDoctorReport] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoadingSummary(true);
      try {
        const [r, m] = await Promise.all([
          api.getReadings({ memberId: currentMember?.id, days: 7 }),
          api.getMedicines(currentMember?.id),
        ]);
        setReadings(r);
        setMedicines(m);

        const ai = await api.getWeeklySummary(currentMember?.name || 'Member', r);
        setSummaryLines(ai.lines);
        setSummaryLinesHi(ai.linesHi);
      } finally {
        setLoadingSummary(false);
      }
    };
    fetchData();
  }, [currentMember]);

  const refreshMedicines = async () => {
    const m = await api.getMedicines(currentMember?.id);
    setMedicines(m);
  };

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black pb-28 lg:pb-12 transition-colors">
      <TopHeader />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5 text-left">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
            AI Weekly Summary • Food Guide • Clinical Share
          </p>
          <h2 className="text-[28px] sm:text-[32px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight leading-tight mt-0.5">
            {language === 'hi' ? 'स्वास्थ्य इनसाइट्स' : 'Wellness Insights'}
          </h2>
        </div>

        {/* 1. WEEKLY SUMMARY CARD */}
        <div className="card-apple p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-[17px] font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                  {language === 'hi' ? 'साप्ताहिक स्वास्थ्य विश्लेषण' : 'Weekly AI Health Summary'}
                </h3>
                <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">
                  7-Day Trend Analysis • {currentMember?.name}
                </p>
              </div>
            </div>

            <span className="px-3 py-1 rounded-full bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF] text-xs font-semibold">
              7 Days
            </span>
          </div>

          <div className="space-y-2.5">
            {loadingSummary ? (
              <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] py-3">
                Analyzing readings and generating gentle guidance...
              </p>
            ) : (
              (language === 'hi' ? summaryLinesHi : summaryLines).map((line, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#141414] border border-slate-900/[0.06] dark:border-[#222224] text-xs sm:text-sm font-medium text-[#0E1B2C] dark:text-[#F8FAFC]"
                >
                  <span className="w-6 h-6 rounded-full bg-[#0D9488] text-white flex items-center justify-center text-xs font-bold shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <p className="leading-relaxed">{line}</p>
                </div>
              ))
            )}
          </div>

          <p className="text-[11px] text-[#94A3B8] mt-4 italic text-center">
            For tracking and awareness only. Not medical advice. Always consult your doctor.
          </p>
        </div>

        {/* 2. DOCTOR VISIT REPORT BANNER */}
        <div className="card-apple p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0D9488] dark:text-[#2DD4BF]">
                Clinical PDF & Share
              </span>
              <h4 className="text-lg font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading mt-0.5">
                Vitals Report
              </h4>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-1 max-w-md">
                Generate a clean, printable 1-page report with 30-day vitals, BMI, and prescriptions.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowDoctorReport(true)}
            className="h-11 px-5 rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-sm font-semibold shrink-0 shadow-xs active:scale-[0.98] transition-all cursor-pointer self-start sm:self-center"
          >
            Open Report
          </button>
        </div>

        {/* 3. SMART FOOD GUIDE PREVIEW CARD (SINGLE SOURCE OF TRUTH -> /#/food-guide) */}
        <div className="card-apple p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0D9488] dark:text-[#2DD4BF]">
                {language === 'hi' ? 'वाइटल्स-आधारित पोषण' : 'Vitals-Aware Nutrition'}
              </span>
              <h4 className="text-lg font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading mt-0.5">
                {language === 'hi' ? 'भोजन गाइड (Food Guide)' : 'Food Guide'}
              </h4>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-1 max-w-md">
                {language === 'hi'
                  ? 'अपने हालिया BP, शुगर और Asian BMI के आधार पर सुरक्षित भोजन, स्मार्ट स्वैप और प्लेट सिम्युलेटर देखें।'
                  : 'Check personalized safe meals, smart kitchen swaps, medicine-meal timing, and the interactive plate simulator tailored to live vitals.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/food-guide')}
            className="h-11 px-5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold shrink-0 shadow-xs active:scale-[0.98] transition-all cursor-pointer inline-flex items-center gap-1.5 self-start sm:self-center whitespace-nowrap"
          >
            <span>
              {language === 'hi' ? 'पूर्ण भोजन गाइड खोलें' : 'Open Full Smart Food Guide'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* 4. MEDICINE SCHEDULE */}
        <MedicinesSchedule
          medicines={medicines}
          onRefresh={refreshMedicines}
          memberId={currentMember?.id}
        />
      </main>

      {showDoctorReport && (
        <ShareDoctorReport
          member={currentMember}
          readings={readings}
          medicines={medicines}
          onClose={() => setShowDoctorReport(false)}
        />
      )}
    </div>
  );
};
