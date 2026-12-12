import {
  AlertTriangle,
  Check,
  ChevronRight,
  Clock,
  ExternalLink,
  Filter,
  FlaskConical,
  Globe,
  Pill,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import {
  COMPREHENSIVE_MEDICINE_DATABASE,
  getGroupedMedicineSuggestions,
  lookupMedicineInfo,
  searchOpenFDAMedicines,
} from '../services/medicineService';
import { MedicineInfo } from '../types';
import { useBackDismiss } from '../utils/backNavigation';

interface AddMedicineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialMemberId?: string;
}

const CATEGORY_TABS = [
  'All Medicines',
  'Blood Pressure',
  'Diabetes',
  'Fever & Pain',
  'Acidity & GERD',
  'Thyroid',
  'Heart & Cholesterol',
  'Antibiotics',
  'Vitamins & Nerve',
  'Respiratory & Allergy',
] as const;

export const AddMedicineModal: React.FC<AddMedicineModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialMemberId,
}) => {
  const { members, user, family } = useAuth();
  useBackDismiss(isOpen, onClose);
  const { language } = usePreferences();

  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    initialMemberId || members[0]?.id || ''
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All Medicines');
  const [showDropdown, setShowDropdown] = useState(false);
  const [isSearchingAI, setIsSearchingAI] = useState(false);
  const [selectedMedicineInfo, setSelectedMedicineInfo] = useState<MedicineInfo | null>(null);

  const [name, setName] = useState('');
  const [dose, setDose] = useState('1 tablet');
  const [selectedTimes, setSelectedTimes] = useState<string[]>(['08:30 AM']);
  const [foodRelation, setFoodRelation] = useState<'After food' | 'Before food' | 'With food' | 'At bedtime'>('After food');
  const [condition, setCondition] = useState('');
  const [instructions, setInstructions] = useState('Take with plain water');
  const [prescribedBy, setPrescribedBy] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialMemberId) {
      setSelectedMemberId(initialMemberId);
    } else if (members.length > 0 && !selectedMemberId) {
      setSelectedMemberId(members[0].id);
    }
  }, [initialMemberId, members]);

  if (!isOpen) return null;

  const filteredList = COMPREHENSIVE_MEDICINE_DATABASE.filter((m) => {
    if (activeCategory === 'All Medicines') return true;
    const cat = activeCategory.toLowerCase();
    const medCat = (m.category || '').toLowerCase();
    if (cat.includes('pressure') || cat.includes('bp')) {
      return medCat.includes('pressure') || medCat.includes('arb') || medCat.includes('calcium');
    }
    if (cat.includes('diabetes')) {
      return medCat.includes('diabetes') || medCat.includes('sugar') || medCat.includes('biguanide');
    }
    if (cat.includes('fever') || cat.includes('pain')) {
      return medCat.includes('analgesic') || medCat.includes('nsaid') || medCat.includes('pain');
    }
    if (cat.includes('acidity') || cat.includes('gerd')) {
      return medCat.includes('acidity') || medCat.includes('ppi') || medCat.includes('antacid');
    }
    if (cat.includes('thyroid')) {
      return medCat.includes('thyroid') || medCat.includes('endocrine');
    }
    if (cat.includes('cholesterol') || cat.includes('heart')) {
      return medCat.includes('lipid') || medCat.includes('statin') || medCat.includes('cardio');
    }
    if (cat.includes('antibiotic')) {
      return medCat.includes('antibiotic') || medCat.includes('cephalosporin');
    }
    if (cat.includes('vitamin') || cat.includes('nerve')) {
      return medCat.includes('vitamin') || medCat.includes('neuro') || medCat.includes('mineral');
    }
    if (cat.includes('respiratory') || cat.includes('allergy')) {
      return medCat.includes('respiratory') || medCat.includes('allergic') || medCat.includes('antihistamine');
    }
    return true;
  });

  const suggestions = getGroupedMedicineSuggestions(searchQuery);

  const handleSelectMedicine = (med: MedicineInfo) => {
    setName(med.name);
    setSearchQuery(med.name);
    setShowDropdown(false);
    setSelectedMedicineInfo(med);

    if (med.strength) {
      setDose(med.strength);
    } else if (med.standardDosage) {
      setDose(med.standardDosage.split(',')[0].trim());
    }

    if (med.conditions && med.conditions.length > 0) {
      setCondition(med.conditions[0]);
    }

    if (med.usageTiming) {
      setInstructions(med.usageTiming);
      const lower = med.usageTiming.toLowerCase();
      if (lower.includes('before') || lower.includes('empty stomach')) {
        setFoodRelation('Before food');
      } else if (lower.includes('bedtime') || lower.includes('night')) {
        setFoodRelation('At bedtime');
      } else {
        setFoodRelation('After food');
      }
    }
  };

  const handleLookupAI = async () => {
    if (!searchQuery.trim()) return;
    setIsSearchingAI(true);
    try {
      const info = await lookupMedicineInfo(searchQuery.trim());
      handleSelectMedicine(info);
    } finally {
      setIsSearchingAI(false);
    }
  };

  const handleLookupOpenFDA = async () => {
    if (!searchQuery.trim()) return;
    setIsSearchingAI(true);
    try {
      const results = await searchOpenFDAMedicines(searchQuery.trim(), 1);
      if (results.length > 0) {
        handleSelectMedicine(results[0]);
      } else {
        await handleLookupAI();
      }
    } catch {
      await handleLookupAI();
    } finally {
      setIsSearchingAI(false);
    }
  };

  const toggleTimePreset = (timeStr: string) => {
    if (selectedTimes.includes(timeStr)) {
      if (selectedTimes.length > 1) {
        setSelectedTimes(selectedTimes.filter((t) => t !== timeStr));
      }
    } else {
      setSelectedTimes([...selectedTimes, timeStr]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || searchQuery.trim();
    if (!cleanName) {
      setError('Please select or enter a medicine name');
      return;
    }

    if (!selectedMemberId) {
      setError('Please select a family member');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const combinedInstructions = `${foodRelation} • ${instructions.trim()}`;
      await api.addMedicine({
        familyId: family?.id || user?.familyId || 'f1',
        memberId: selectedMemberId,
        name: cleanName,
        dose: dose.trim() || selectedMedicineInfo?.strength || '1 tablet',
        times: selectedTimes.length > 0 ? selectedTimes : ['08:30 AM'],
        days: ['Daily'],
        instructions: combinedInstructions,
        condition: condition.trim() || selectedMedicineInfo?.conditions?.[0] || 'General Care',
        use: selectedMedicineInfo?.use || '',
        usageTiming: selectedMedicineInfo?.usageTiming || '',
        precautions: selectedMedicineInfo?.precautions || [],
        genericName: selectedMedicineInfo?.genericName || '',
        dosageForm: selectedMedicineInfo?.dosageForm || 'Tablet',
        strength: selectedMedicineInfo?.strength || dose.trim(),
        manufacturer: selectedMedicineInfo?.manufacturer || '',
        composition: selectedMedicineInfo?.composition,
        prescriptionRequired: selectedMedicineInfo?.prescriptionRequired,
        prescribedBy: prescribedBy.trim() || 'Consulting Physician',
      });

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save medicine');
    } finally {
      setSaving(false);
    }
  };

  const currentSelectedMember = members.find((m) => m.id === selectedMemberId);

  return (
    <div className="fixed inset-0 z-60 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="card-apple !rounded-b-none sm:!rounded-b-[20px] !rounded-t-[28px] sm:!rounded-t-[20px] p-5 sm:p-6 pb-safe max-w-xl w-full max-h-[92dvh] sm:max-h-[92vh] overflow-y-auto relative shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#64748B] hover:text-[#0E1B2C] dark:hover:text-white flex items-center justify-center cursor-pointer"
          aria-label="Close add medicine modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-5 pr-8">
          <div className="w-11 h-11 rounded-2xl bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
            <Pill className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight">
              {language === 'hi' ? 'दवाई जोड़ें व खोजें' : 'Clinical Medicine Search & Add'}
            </h3>
            <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">
              {language === 'hi'
                ? 'सभी साल्ट कंपोज़ीशन व ब्रांड लिस्ट से सीधे चुनें'
                : 'Select from verified compositions, brands & active molecules'}
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 mb-4 rounded-xl bg-[#FEE2E2] dark:bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#B91C1C] dark:text-[#FCA5A5] font-semibold text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          {/* 1. Pick Family Member */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2">
              1. {language === 'hi' ? 'किस सदस्य के लिए?' : 'For Family Member'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMemberId(m.id)}
                  className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer ${
                    selectedMemberId === m.id
                      ? 'bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF] border-[#0D9488] font-bold'
                      : 'bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] border-slate-900/[0.07] dark:border-[#222224] hover:border-[#0D9488]/40'
                  }`}
                >
                  <p className="font-semibold text-xs truncate">{m.name}</p>
                  <p className="text-[10px] opacity-75 truncate">{m.relation}</p>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Medicine Search Bar */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
                2. {language === 'hi' ? 'दवाई या साल्ट का नाम खोजें' : 'Search Medicine or Active Salt'}
              </label>
              <button
                type="button"
                onClick={handleLookupAI}
                disabled={isSearchingAI || !searchQuery.trim()}
                className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF] flex items-center gap-1 hover:underline cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isSearchingAI ? 'Searching...' : 'AI Global Lookup'}</span>
              </button>
            </div>

            <div className="relative">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setName(e.target.value);
                    setShowDropdown(true);
                  }}
                  onFocus={() => setShowDropdown(true)}
                  placeholder="Type brand, salt or symptom (e.g., Calpol, Metformin, Augmentin)..."
                  className="w-full h-12 rounded-2xl bg-[#F2F2F7] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] border border-slate-900/[0.08] dark:border-[#222224] pl-10 pr-4 font-medium text-sm focus:border-[#0D9488] focus:bg-white dark:focus:bg-[#141414] transition-all placeholder-[#64748B]"
                />
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              </div>

              {showDropdown && searchQuery.trim().length > 1 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white dark:bg-[#0D0D0D] border border-slate-900/[0.1] dark:border-[#222224] rounded-2xl shadow-2xl max-h-72 overflow-y-auto divide-y divide-slate-900/[0.06] dark:divide-[#222224]">
                  {suggestions.byBrand.length > 0 && (
                    <div className="p-2">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#0D9488] dark:text-[#2DD4BF] px-2 py-1 flex items-center gap-1.5">
                        <Pill className="w-3 h-3" />
                        <span>Brand & Dosage Strength</span>
                      </p>
                      {suggestions.byBrand.map((item, idx) => (
                        <button
                          key={`b-${idx}`}
                          type="button"
                          onClick={() => handleSelectMedicine(item)}
                          className="w-full p-2.5 rounded-xl text-left hover:bg-[#F2F2F7] dark:hover:bg-[#242426] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-xs text-[#0E1B2C] dark:text-[#F8FAFC]">
                                {item.name}
                              </span>
                              {item.dosageForm && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F2F2F7] dark:bg-[#1A1A1C] font-medium text-[#64748B] dark:text-[#A1A1AA]">
                                  {item.dosageForm}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-medium text-[#FF6B2B]">
                              Active: {item.genericName}
                            </p>
                          </div>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF] shrink-0">
                            Select
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {suggestions.bySalt.length > 0 && (
                    <div className="p-2 bg-[#F8FAFC] dark:bg-[#141414]">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-sky-600 dark:text-sky-400 px-2 py-1 flex items-center gap-1.5">
                        <FlaskConical className="w-3 h-3" />
                        <span>Generic Salt Compositions</span>
                      </p>
                      {suggestions.bySalt.map((item, idx) => (
                        <button
                          key={`s-${idx}`}
                          type="button"
                          onClick={() => handleSelectMedicine(item)}
                          className="w-full p-2.5 rounded-xl text-left hover:bg-white dark:hover:bg-[#242426] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div>
                            <p className="font-semibold text-xs text-[#0E1B2C] dark:text-[#F8FAFC]">
                              {item.genericName}
                            </p>
                            <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA]">
                              Available as: {item.brandName || item.name} ({item.strength})
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                        </button>
                      ))}
                    </div>
                  )}

                  {suggestions.bySymptom.length > 0 && (
                    <div className="p-2">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#B45309] dark:text-[#FCD34D] px-2 py-1 flex items-center gap-1.5">
                        <Stethoscope className="w-3 h-3" />
                        <span>By Indication & Symptoms</span>
                      </p>
                      {suggestions.bySymptom.map((item, idx) => (
                        <button
                          key={`sym-${idx}`}
                          type="button"
                          onClick={() => handleSelectMedicine(item)}
                          className="w-full p-2.5 rounded-xl text-left hover:bg-[#F2F2F7] dark:hover:bg-[#242426] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div>
                            <p className="font-semibold text-xs text-[#0E1B2C] dark:text-[#F8FAFC]">
                              {item.name}
                            </p>
                            <p className="text-[11px] font-medium text-[#047857] dark:text-[#6EE7B7]">
                              Indicated for: {item.conditions.join(', ')}
                            </p>
                          </div>
                          <span className="text-[10px] font-medium text-[#64748B] dark:text-[#A1A1AA]">
                            {item.strength}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleLookupOpenFDA}
                    className="w-full p-2.5 text-left bg-sky-50/70 dark:bg-sky-500/10 hover:bg-sky-50 dark:hover:bg-sky-500/20 transition-colors flex items-center justify-between gap-2 cursor-pointer font-semibold text-xs text-sky-700 dark:text-sky-300"
                  >
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 shrink-0" />
                      <span>Search Live US OpenFDA NDC Registry for &ldquo;{searchQuery}&rdquo;</span>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                  </button>

                  <button
                    type="button"
                    onClick={handleLookupAI}
                    className="w-full p-2.5 text-left bg-[#E6F7F5]/70 dark:bg-[#0D9488]/10 hover:bg-[#E6F7F5] dark:hover:bg-[#0D9488]/20 transition-colors flex items-center gap-2 cursor-pointer font-semibold text-xs text-[#0D9488] dark:text-[#2DD4BF]"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>
                      {isSearchingAI
                        ? 'Looking up composition...'
                        : `AI Clinical Molecule Analysis for "${searchQuery}"`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 3. QUICK SELECTION LIST */}
          <div className="border border-slate-900/[0.07] dark:border-[#222224] rounded-2xl p-3.5 bg-[#F8FAFC] dark:bg-[#141414] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-[#0D9488]" />
                <span>Quick-Select from Verified Catalog</span>
              </span>
              <span className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
                {filteredList.length} medications
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {CATEGORY_TABS.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-all cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-[#0D9488] text-white shadow-2xs'
                      : 'bg-white dark:bg-[#0D0D0D] text-[#64748B] dark:text-[#A1A1AA] border border-slate-900/[0.06] dark:border-[#222224] hover:text-[#0E1B2C] dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
              {filteredList.slice(0, 15).map((med) => {
                const isSelected = name === med.name || searchQuery === med.name;
                return (
                  <div
                    key={med.id || med.name}
                    onClick={() => handleSelectMedicine(med)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#E6F7F5] dark:bg-[#0D9488]/20 border-[#0D9488]'
                        : 'bg-white dark:bg-[#0D0D0D] border-slate-900/[0.06] dark:border-[#222224] hover:border-[#0D9488]/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-xs text-[#0E1B2C] dark:text-[#F8FAFC]">
                          {med.name}
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FFF3ED] dark:bg-[#FF6B2B]/15 text-[#EA580C] dark:text-[#FB923C]">
                          {med.strength}
                        </span>
                        {med.manufacturer && (
                          <span className="text-[10px] font-medium text-[#64748B] truncate hidden sm:inline">
                            • {med.manufacturer.split(' ')[0]}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] truncate mt-0.5">
                        Salt: {med.genericName}
                      </p>
                    </div>

                    <button
                      type="button"
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold shrink-0 transition-all ${
                        isSelected
                          ? 'bg-[#0D9488] text-white'
                          : 'bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC] hover:bg-[#0D9488] hover:text-white'
                      }`}
                    >
                      {isSelected ? 'Selected' : '+ Use'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4. Structured Composition Card */}
          {selectedMedicineInfo && (
            <div className="p-4 rounded-2xl bg-[#E6F7F5]/60 dark:bg-[#0D9488]/10 border border-[#0D9488]/25 text-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold uppercase tracking-[0.06em] text-[10px] text-[#0D9488] dark:text-[#2DD4BF] flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>Verified Clinical Composition</span>
                </span>
                <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] bg-white dark:bg-[#0D0D0D] px-2 py-0.5 rounded-full">
                  {selectedMedicineInfo.dosageForm || 'Oral Tablet'}
                </span>
              </div>

              <div>
                <p className="font-bold text-sm text-[#0E1B2C] dark:text-[#F8FAFC]">
                  {selectedMedicineInfo.name}
                </p>
                {selectedMedicineInfo.composition?.salts && (
                  <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                    {selectedMedicineInfo.composition.salts.map((s, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-[#0D0D0D] border border-slate-900/[0.08] dark:border-[#2C2C2E] text-[11px] font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]"
                      >
                        <FlaskConical className="w-3 h-3 text-[#0D9488]" />
                        <span>{s.name}:</span>
                        <span className="text-[#0D9488] dark:text-[#2DD4BF]">{s.amount}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1">
                <div className="bg-white dark:bg-[#0D0D0D] p-2.5 rounded-xl border border-slate-900/[0.06] dark:border-[#222224]">
                  <p className="font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center gap-1">
                    <Stethoscope className="w-3.5 h-3.5 text-[#0D9488]" />
                    <span>Primary Indication</span>
                  </p>
                  <p className="text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                    {selectedMedicineInfo.conditions.join(', ')}
                  </p>
                </div>
                <div className="bg-white dark:bg-[#0D0D0D] p-2.5 rounded-xl border border-slate-900/[0.06] dark:border-[#222224]">
                  <p className="font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#FF6B2B]" />
                    <span>Recommended Timing</span>
                  </p>
                  <p className="text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                    {selectedMedicineInfo.usageTiming}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 5. Dosage & Meal Instructions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1">
                Dosage Strength
              </label>
              <input
                type="text"
                required
                value={dose}
                onChange={(e) => setDose(e.target.value)}
                placeholder="e.g. 650mg, 1 tablet, 5ml"
                className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] border border-slate-900/[0.1] dark:border-[#2C2C2E] px-3 text-sm font-medium focus:border-[#0D9488]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1">
                Food / Meal Relation
              </label>
              <select
                value={foodRelation}
                onChange={(e: any) => setFoodRelation(e.target.value)}
                className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] border border-slate-900/[0.1] dark:border-[#2C2C2E] px-3 text-sm font-medium focus:border-[#0D9488]"
              >
                <option value="After food">After food (Post-Meal)</option>
                <option value="Before food">Before food (Empty Stomach)</option>
                <option value="With food">With major meal</option>
                <option value="At bedtime">At bedtime (Night)</option>
              </select>
            </div>
          </div>

          {/* Daily Timings */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5">
              Daily Prescribed Timings
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Morning (08:30 AM)', val: '08:30 AM' },
                { label: 'Afternoon (01:30 PM)', val: '01:30 PM' },
                { label: 'Night (08:30 PM)', val: '08:30 PM' },
              ].map((t) => (
                <button
                  key={t.val}
                  type="button"
                  onClick={() => toggleTimePreset(t.val)}
                  className={`py-2.5 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer text-center tabular-nums ${
                    selectedTimes.includes(t.val)
                      ? 'bg-[#0D9488] text-white shadow-2xs'
                      : 'bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#64748B] dark:text-[#A1A1AA]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Submit */}
          <div className="pt-2 flex items-center gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-3.5 bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] cursor-pointer disabled:opacity-50"
            >
              <Check className="w-5 h-5" strokeWidth={2.5} />
              <span>
                {saving
                  ? 'Adding...'
                  : `Save for ${currentSelectedMember?.name?.split(' ')[0] || 'Member'}`}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-xs font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
