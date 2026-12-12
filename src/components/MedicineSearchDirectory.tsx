import {
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FlaskConical,
  Globe,
  Info,
  Package,
  Pill,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { COMPREHENSIVE_MEDICINE_DATABASE } from '../data/medicineDatabase';
import {
  getGroupedMedicineSuggestions,
  lookupMedicineInfo,
  searchOpenFDAMedicines,
} from '../services/medicineService';
import { MedicineInfo } from '../types';

interface MedicineSearchDirectoryProps {
  onAddMedicineToMember?: (medInfo: MedicineInfo, memberId?: string) => void;
}

const CATEGORY_CHIPS = [
  'All',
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

export const MedicineSearchDirectory: React.FC<MedicineSearchDirectoryProps> = ({
  onAddMedicineToMember,
}) => {
  const { language } = usePreferences();
  const { members } = useAuth();

  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchSource, setSearchSource] = useState<'all' | 'openfda'>('all');
  const [loading, setLoading] = useState(false);
  const [selectedMed, setSelectedMed] = useState<MedicineInfo | null>(COMPREHENSIVE_MEDICINE_DATABASE[0]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string>(members[0]?.id || '');
  const [addedSuccess, setAddedSuccess] = useState(false);
  const [openFdaResults, setOpenFdaResults] = useState<MedicineInfo[]>([]);

  const suggestions = getGroupedMedicineSuggestions(query);

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setShowDropdown(val.trim().length > 1);
  };

  const handleSearch = async (searchTerm?: string, forceFda = false) => {
    const term = (searchTerm || query).trim();
    if (!term) return;

    setLoading(true);
    setShowDropdown(false);
    try {
      if (forceFda || searchSource === 'openfda') {
        const fdaList = await searchOpenFDAMedicines(term, 8);
        setOpenFdaResults(fdaList);
        if (fdaList.length > 0) {
          setSelectedMed(fdaList[0]);
        } else {
          const result = await lookupMedicineInfo(term);
          setSelectedMed(result);
        }
      } else {
        const result = await lookupMedicineInfo(term);
        setSelectedMed(result);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectMedicine = (med: MedicineInfo) => {
    setSelectedMed(med);
    setQuery(med.name);
    setShowDropdown(false);
  };

  const filteredCategoryList = COMPREHENSIVE_MEDICINE_DATABASE.filter((m) => {
    if (activeCategory === 'All') return true;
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

  return (
    <div className="card-apple p-5 sm:p-6 space-y-5">
      {/* Header with Source Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-900/[0.07] dark:border-[#222224]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" strokeWidth={2} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[17px] font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight">
                {language === 'hi' ? 'दवाइयों की संपूर्ण निर्देशिका' : 'Clinical Medicine & Drug Directory'}
              </h3>
              <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF]">
                Compositions & Salts
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 inline-flex items-center gap-1">
                <Globe className="w-2.5 h-2.5" />
                <span>OpenFDA NDC</span>
              </span>
            </div>
            <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
              {language === 'hi'
                ? 'सभी साल्ट कंपोज़ीशन, खुराक, सावधानी और US FDA ओपन डेटाबेस से लाइव दवाइयां देखें'
                : 'Browse, search, and inspect active salt compositions, strengths, indications & live US FDA NDC drug registry'}
            </p>
          </div>
        </div>

        {/* Apple Segmented Source Switcher */}
        <div className="inline-flex items-center gap-1 bg-[#F2F2F7] dark:bg-[#141414] p-1 rounded-xl border border-slate-900/[0.06] dark:border-[#222224] shrink-0 self-start sm:self-center">
          <button
            type="button"
            onClick={() => setSearchSource('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              searchSource === 'all'
                ? 'bg-white dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-white shadow-xs'
                : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
            }`}
          >
            Formulary Catalog
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchSource('openfda');
              if (query.trim()) handleSearch(query, true);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              searchSource === 'openfda'
                ? 'bg-[#0D9488] text-white shadow-xs'
                : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0D9488] dark:hover:text-[#14B8A6]'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>OpenFDA Live</span>
          </button>
        </div>
      </div>

      {/* iOS Search Input Bar with Live Autocomplete */}
      <div className="relative">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSearch();
          }}
          className="flex items-center gap-2.5"
        >
          <div className="relative flex-1">
            <input
              type="text"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              onFocus={() => {
                if (query.trim().length > 1) setShowDropdown(true);
              }}
              placeholder={
                searchSource === 'openfda'
                  ? 'Search live US FDA NDC Registry (e.g., Lisinopril, Metformin, Amoxicillin)...'
                  : language === 'hi'
                  ? 'दवाई या साल्ट का नाम लिखें (जैसे Calpol 650, Metformin, Pan D, Augmentin)...'
                  : 'Search brand, generic salt or condition (e.g., Calpol, Metformin, Augmentin 625, Pan D)...'
              }
              className="w-full h-12 rounded-2xl bg-[#F2F2F7] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] border border-slate-900/[0.08] dark:border-[#222224] pl-11 pr-9 font-medium text-sm focus:border-[#0D9488] focus:bg-white dark:focus:bg-[#141414] focus:ring-2 focus:ring-[#0D9488]/20 placeholder-[#64748B] dark:placeholder-[#94A3B8] transition-all"
            />
            <Search className="w-4 h-4 text-[#64748B] dark:text-[#A1A1AA] absolute left-4 top-1/2 -translate-y-1/2" />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setShowDropdown(false);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0E1B2C] dark:hover:text-white p-1 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="h-12 px-5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-semibold text-sm flex items-center gap-2 cursor-pointer shadow-xs active:scale-[0.98] transition-all disabled:opacity-50 shrink-0"
          >
            {loading ? (
              <Sparkles className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            <span>{loading ? 'Searching...' : 'Search'}</span>
          </button>
        </form>

        {/* Live Categorized Auto-complete Dropdown */}
        {showDropdown && query.trim().length > 1 && (
          <div className="absolute left-0 right-0 top-full mt-2 z-40 bg-white dark:bg-[#0D0D0D] border border-slate-900/[0.08] dark:border-[#222224] rounded-2xl shadow-xl divide-y divide-slate-900/[0.06] dark:divide-[#222224] overflow-hidden max-h-72 overflow-y-auto">
            {suggestions.byBrand.length > 0 && (
              <div className="p-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0D9488] dark:text-[#14B8A6] px-2.5 py-1 flex items-center gap-1.5">
                  <Pill className="w-3.5 h-3.5" />
                  <span>Brand & Dosage Form</span>
                </p>
                {suggestions.byBrand.map((item, idx) => (
                  <button
                    key={`d-b-${idx}`}
                    type="button"
                    onClick={() => handleSelectMedicine(item)}
                    className="w-full p-2.5 rounded-xl text-left hover:bg-[#F2F2F7] dark:hover:bg-[#242426] flex items-center justify-between gap-3 cursor-pointer transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-[#0E1B2C] dark:text-[#F8FAFC]">
                          {item.name}
                        </span>
                        <span className="text-[11px] font-semibold text-[#FF6B2B]">
                          {item.strength}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                        Active Salt: {item.genericName}
                      </p>
                    </div>
                    <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF] shrink-0">
                      View
                    </span>
                  </button>
                ))}
              </div>
            )}

            {suggestions.bySalt.length > 0 && (
              <div className="p-2 bg-[#F8FAFC] dark:bg-[#141414]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-sky-600 dark:text-sky-400 px-2.5 py-1 flex items-center gap-1.5">
                  <FlaskConical className="w-3.5 h-3.5" />
                  <span>Generic Salt Compositions</span>
                </p>
                {suggestions.bySalt.map((item, idx) => (
                  <button
                    key={`d-s-${idx}`}
                    type="button"
                    onClick={() => handleSelectMedicine(item)}
                    className="w-full p-2.5 rounded-xl text-left hover:bg-white dark:hover:bg-[#242426] flex items-center justify-between gap-3 cursor-pointer transition-colors"
                  >
                    <div>
                      <span className="font-semibold text-xs text-[#0E1B2C] dark:text-[#F8FAFC]">
                        {item.genericName}
                      </span>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                        Brand: {item.brandName || item.name} ({item.strength})
                      </p>
                    </div>
                    <span className="text-[10px] font-medium text-[#64748B] dark:text-[#A1A1AA]">
                      {item.dosageForm}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => handleSearch(query, true)}
              className="w-full p-3 text-left bg-sky-50/70 dark:bg-sky-500/10 hover:bg-sky-50 dark:hover:bg-sky-500/20 transition-colors flex items-center justify-between gap-2 cursor-pointer font-semibold text-xs text-sky-700 dark:text-sky-300"
            >
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 shrink-0" />
                <span>Query Live US OpenFDA NDC Registry for &ldquo;{query}&rdquo;</span>
              </div>
              <ExternalLink className="w-3.5 h-3.5 opacity-70" />
            </button>
          </div>
        )}
      </div>

      {/* Category Pills & OpenFDA Live Results */}
      {searchSource === 'openfda' && openFdaResults.length > 0 ? (
        <div className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" />
            <span>OpenFDA NDC Registry Results ({openFdaResults.length} found)</span>
          </p>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {openFdaResults.map((med) => {
              const isSelected = selectedMed?.id === med.id || selectedMed?.name === med.name;
              return (
                <button
                  key={med.id || med.name}
                  type="button"
                  onClick={() => setSelectedMed(med)}
                  className={`px-3 py-2.5 rounded-2xl border text-left shrink-0 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#E6F7F5] dark:bg-[#0D9488]/20 border-[#0D9488] shadow-2xs'
                      : 'bg-[#F8FAFC] dark:bg-[#141414] border-slate-900/[0.07] dark:border-[#222224] hover:border-[#0D9488]/50'
                  }`}
                >
                  <p className="font-semibold text-xs text-[#0E1B2C] dark:text-[#F8FAFC]">
                    {med.name}
                  </p>
                  <p className="text-[11px] font-medium text-[#0D9488] dark:text-[#2DD4BF]">
                    {med.manufacturer?.substring(0, 24)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
            <span className="font-semibold text-[#64748B] dark:text-[#A1A1AA] shrink-0 text-[11px] uppercase tracking-[0.06em] mr-1">
              Class
            </span>
            {CATEGORY_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setActiveCategory(chip)}
                className={`shrink-0 px-3 py-1.5 rounded-full font-semibold text-xs transition-all cursor-pointer ${
                  activeCategory === chip
                    ? 'bg-[#0D9488] text-white shadow-xs'
                    : 'bg-[#F2F2F7] dark:bg-[#1A1A1C] hover:bg-[#E6F7F5] dark:hover:bg-[#0D9488]/20 text-[#0E1B2C] dark:text-[#F8FAFC]'
                }`}
              >
                {chip}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {filteredCategoryList.slice(0, 10).map((med) => {
              const isSelected = selectedMed?.name === med.name;
              return (
                <button
                  key={med.id || med.name}
                  type="button"
                  onClick={() => setSelectedMed(med)}
                  className={`px-3 py-2.5 rounded-2xl border text-left shrink-0 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#E6F7F5] dark:bg-[#0D9488]/20 border-[#0D9488] shadow-2xs'
                      : 'bg-[#F8FAFC] dark:bg-[#141414] border-slate-900/[0.07] dark:border-[#222224] hover:border-[#0D9488]/50'
                  }`}
                >
                  <p className="font-semibold text-xs text-[#0E1B2C] dark:text-[#F8FAFC]">
                    {med.name}
                  </p>
                  <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
                    {med.strength} • {med.dosageForm}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* CLINICAL MEDICINE INTELLIGENCE CARD RESULT */}
      {selectedMed && (
        <div className="rounded-2xl p-4 sm:p-5 bg-[#F8FAFC] dark:bg-[#141414] border border-slate-900/[0.08] dark:border-[#222224] space-y-4">
          {/* Top Title & Classification */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-900/[0.07] dark:border-[#222224]">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight">
                  {selectedMed.name}
                </h4>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF]">
                  {selectedMed.dosageForm || 'Oral Medication'}
                </span>
                {selectedMed.source === 'fda' && (
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 inline-flex items-center gap-1">
                    <Globe className="w-3 h-3" />
                    <span>OpenFDA NDC</span>
                  </span>
                )}
                {selectedMed.prescriptionRequired && (
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FEE2E2] dark:bg-[#EF4444]/20 text-[#B91C1C] dark:text-[#FCA5A5]">
                    Rx Required
                  </span>
                )}
              </div>
              {selectedMed.genericName && (
                <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1">
                  Generic Molecule:{' '}
                  <span className="text-[#0E1B2C] dark:text-[#F8FAFC] font-semibold">
                    {selectedMed.genericName}
                  </span>
                  {selectedMed.manufacturer && ` • Mfr: ${selectedMed.manufacturer}`}
                </p>
              )}
            </div>

            {/* Quick Action: Add to Family Member */}
            {onAddMedicineToMember && members.length > 0 && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto shrink-0">
                <select
                  value={selectedMemberId}
                  onChange={(e) => setSelectedMemberId(e.target.value)}
                  className="h-10 px-3 rounded-xl bg-white dark:bg-[#0D0D0D] border border-slate-900/[0.1] dark:border-[#2C2C2E] text-xs font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] w-full sm:w-auto min-w-0"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.relation})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    onAddMedicineToMember(selectedMed, selectedMemberId);
                    setAddedSuccess(true);
                    setTimeout(() => setAddedSuccess(false), 3000);
                  }}
                  className="h-10 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-xs active:scale-[0.98] transition-all cursor-pointer w-full sm:w-auto shrink-0"
                >
                  {addedSuccess ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Added!</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>Prescribe</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Active Salts & Composition Box */}
          {selectedMed.composition?.salts && selectedMed.composition.salts.length > 0 && (
            <div className="bg-white dark:bg-[#0D0D0D] p-3.5 rounded-2xl border border-slate-900/[0.07] dark:border-[#222224]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0D9488] dark:text-[#14B8A6] mb-2 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                <span>Active Salt Formulation & Composition</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {selectedMed.composition.salts.map((s, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-xl bg-[#F8FAFC] dark:bg-[#1A1A1C] border border-slate-900/[0.07] dark:border-[#2C2C2E] text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums"
                  >
                    <FlaskConical className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#14B8A6]" />
                    <span>{s.name}:</span>
                    <span className="text-[#FF6B2B]">{s.amount}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Conditions */}
          <div className="bg-white dark:bg-[#0D0D0D] p-3.5 rounded-2xl border border-slate-900/[0.07] dark:border-[#222224]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2 flex items-center gap-1.5">
              <Stethoscope className="w-4 h-4 text-[#0D9488] dark:text-[#14B8A6]" />
              <span>Primary Indications & Treated Conditions (उपयोग)</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {selectedMed.conditions.map((cond, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF]"
                >
                  <Check className="w-3 h-3" />
                  <span>{cond}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Primary Mechanism */}
          <div className="bg-white dark:bg-[#0D0D0D] p-3.5 rounded-2xl border border-slate-900/[0.07] dark:border-[#222224]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1.5 flex items-center gap-1.5">
              <Info className="w-4 h-4 text-[#0D9488] dark:text-[#14B8A6]" />
              <span>How It Works & Primary Action</span>
            </p>
            <p className="text-sm font-medium text-[#0E1B2C] dark:text-[#F8FAFC] leading-relaxed">
              {selectedMed.use}
            </p>
          </div>

          {/* Dosage & Usage Timing */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="bg-white dark:bg-[#0D0D0D] p-3.5 rounded-2xl border border-slate-900/[0.07] dark:border-[#222224] space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0D9488] dark:text-[#14B8A6] flex items-center gap-1.5">
                <Pill className="w-4 h-4" />
                <span>Standard Dosage Guidance (खुराक)</span>
              </p>
              <p className="text-sm font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]">
                {selectedMed.standardDosage}
              </p>
              <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
                Strength: {selectedMed.strength || 'Standard clinical dose'}
              </p>
            </div>

            <div className="bg-white dark:bg-[#0D0D0D] p-3.5 rounded-2xl border border-slate-900/[0.07] dark:border-[#222224] space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#FF6B2B] flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                <span>Usage & Timing (कब और कैसे लें)</span>
              </p>
              <p className="text-sm font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]">
                {selectedMed.usageTiming}
              </p>
              {selectedMed.storageConditions && (
                <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 shrink-0" />
                  <span>Storage: {selectedMed.storageConditions}</span>
                </p>
              )}
            </div>
          </div>

          {/* Safety Precautions & Warnings */}
          {selectedMed.precautions && selectedMed.precautions.length > 0 && (
            <div className="bg-[#FEE2E2]/60 dark:bg-[#EF4444]/10 p-3.5 rounded-2xl border border-[#EF4444]/25 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#B91C1C] dark:text-[#FCA5A5] flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" />
                <span>Important Precautions & Warnings (जरूरी सावधानियां)</span>
              </p>
              <ul className="space-y-1 text-xs font-medium text-[#7F1D1D] dark:text-[#FECACA]">
                {selectedMed.precautions.map((prec, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#EF4444] font-bold">•</span>
                    <span>{prec}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
