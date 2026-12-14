import {
  Activity,
  ArrowDown,
  ArrowUp,
  Calendar,
  Clock,
  Edit2,
  Heart,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { StatusChip } from '../components/StatusCard';
import { TopHeader } from '../components/TopHeader';
import { TrendChart } from '../components/TrendChart';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import { Reading, ReadingType } from '../types';

export const History: React.FC = () => {
  const location = useLocation();
  const { user, isManager, members } = useAuth();
  const { language } = usePreferences();

  const queryParams = new URLSearchParams(location.search);
  const targetMemberParam = queryParams.get('memberId');
  const initialTab = (queryParams.get('tab') as ReadingType) || 'bp';

  const [selectedMemberId, setSelectedMemberId] = useState<string>(() => {
    if (!isManager && user?.memberId) return user.memberId;
    return targetMemberParam || user?.memberId || members[0]?.id || '';
  });

  useEffect(() => {
    if (!isManager && user?.memberId) {
      if (selectedMemberId !== user.memberId) setSelectedMemberId(user.memberId);
      return;
    }
    if (members.length > 0 && (!selectedMemberId || !members.some((m) => m.id === selectedMemberId))) {
      setSelectedMemberId(targetMemberParam || user?.memberId || members[0].id);
    }
  }, [isManager, user?.memberId, members, selectedMemberId, targetMemberParam]);

  const [activeTab, setActiveTab] = useState<ReadingType>(initialTab);
  const [activeRange, setActiveRange] = useState<7 | 30 | 90>(30);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [loading, setLoading] = useState(true);

  const [itemToDelete, setItemToDelete] = useState<Reading | null>(null);
  const [itemToEdit, setItemToEdit] = useState<Reading | null>(null);
  const [editSys, setEditSys] = useState('');
  const [editDia, setEditDia] = useState('');
  const [editSugar, setEditSugar] = useState('');
  const [editWeight, setEditWeight] = useState('');
  const [editNote, setEditNote] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const currentMember = members.find((m) => m.id === selectedMemberId);

  const fetchReadings = async () => {
    if (!selectedMemberId) {
      setReadings([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await api.getReadings({
        memberId: selectedMemberId,
        type: activeTab,
        days: activeRange,
      });
      setReadings(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReadings();
  }, [selectedMemberId, activeTab, activeRange]);

  useEffect(() => {
    const onReadingSaved = () => {
      fetchReadings();
    };
    window.addEventListener('pehle-reading-saved', onReadingSaved);
    return () => window.removeEventListener('pehle-reading-saved', onReadingSaved);
  }, [selectedMemberId, activeTab, activeRange]);

  const stats = React.useMemo(() => {
    if (readings.length === 0) return null;

    if (activeTab === 'bp') {
      const sysList = readings.map((r) => r.systolic || 0).filter((v) => v > 0);
      const diaList = readings.map((r) => r.diastolic || 0).filter((v) => v > 0);
      const avgSys = Math.round(sysList.reduce((a, b) => a + b, 0) / (sysList.length || 1));
      const avgDia = Math.round(diaList.reduce((a, b) => a + b, 0) / (diaList.length || 1));
      const maxSys = Math.max(...sysList);
      const minSys = Math.min(...sysList);

      return {
        avg: `${avgSys}/${avgDia}`,
        unit: 'mmHg',
        max: `${maxSys}`,
        min: `${minSys}`,
      };
    }

    if (activeTab === 'sugar') {
      const list = readings.map((r) => r.sugar || 0).filter((v) => v > 0);
      const avg = Math.round(list.reduce((a, b) => a + b, 0) / (list.length || 1));
      const max = Math.max(...list);
      const min = Math.min(...list);

      return {
        avg: `${avg}`,
        unit: 'mg/dL',
        max: `${max}`,
        min: `${min}`,
      };
    }

    if (activeTab === 'weight') {
      const list = readings.map((r) => r.weightKg || 0).filter((v) => v > 0);
      const avg = (list.reduce((a, b) => a + b, 0) / (list.length || 1)).toFixed(1);
      const max = Math.max(...list).toFixed(1);
      const min = Math.min(...list).toFixed(1);

      return {
        avg: `${avg}`,
        unit: 'kg',
        max: `${max}`,
        min: `${min}`,
      };
    }

    return null;
  }, [readings, activeTab]);

  const handleDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      await api.deleteReading(itemToDelete.id);
      setItemToDelete(null);
      await fetchReadings();
    } finally {
      setIsDeleting(false);
    }
  };

  const handleEditOpen = (r: Reading) => {
    setItemToEdit(r);
    setEditNote(r.note || '');
    if (r.type === 'bp') {
      setEditSys(r.systolic?.toString() || '');
      setEditDia(r.diastolic?.toString() || '');
    } else if (r.type === 'sugar') {
      setEditSugar(r.sugar?.toString() || '');
    } else if (r.type === 'weight') {
      setEditWeight(r.weightKg?.toString() || '');
    }
  };

  const handleEditSave = async () => {
    if (!itemToEdit) return;
    setIsUpdating(true);
    try {
      const updates: Partial<Reading> = {
        note: editNote.trim(),
      };
      if (itemToEdit.type === 'bp') {
        updates.systolic = parseInt(editSys, 10);
        updates.diastolic = parseInt(editDia, 10);
      } else if (itemToEdit.type === 'sugar') {
        updates.sugar = parseInt(editSugar, 10);
      } else if (itemToEdit.type === 'weight') {
        updates.weightKg = parseFloat(editWeight);
      }

      await api.updateReading(itemToEdit.id, updates);
      setItemToEdit(null);
      await fetchReadings();
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black pb-28 lg:pb-12 transition-colors">
      <TopHeader />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5 text-left">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
            {currentMember?.name} • Vitality Analytics
          </p>
          <h2 className="text-[28px] sm:text-[32px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight leading-tight mt-0.5">
            {language === 'hi' ? 'स्वास्थ्य रुझान व इतिहास' : 'Track Trends & History'}
          </h2>
        </div>

        {/* Member Selector (Manager only) */}
        {isManager && (
          <div className="card-apple p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2.5">
              Select Family Member
            </p>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMemberId(m.id)}
                  className={`px-3.5 py-2 rounded-full font-semibold text-xs shrink-0 transition-all cursor-pointer border ${
                    selectedMemberId === m.id
                      ? 'bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF] border-[#0D9488]'
                      : 'bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC] border-transparent hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {m.name} ({m.relation})
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Controls Row: Vital Category Tabs + Timeframe Segmented Control */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-white dark:bg-[#0D0D0D] rounded-2xl border border-slate-900/[0.07] dark:border-[#222224] shadow-2xs flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setActiveTab('bp')}
              className={`min-h-[44px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'bp'
                  ? 'bg-[#FF6B2B] text-white shadow-xs'
                  : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
              }`}
            >
              <Heart className="w-4 h-4" />
              <span>BP</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('sugar')}
              className={`min-h-[44px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'sugar'
                  ? 'bg-[#0D9488] text-white shadow-xs'
                  : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Sugar</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('weight')}
              className={`min-h-[44px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'weight'
                  ? 'bg-[#0E1B2C] dark:bg-[#F8FAFC] text-white dark:text-[#0E1B2C] shadow-xs'
                  : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
              }`}
            >
              <Scale className="w-4 h-4" />
              <span>Weight</span>
            </button>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#E5E5EA]/70 dark:bg-[#0D0D0D] border border-slate-900/[0.06] dark:border-[#222224] self-start sm:self-center">
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setActiveRange(d)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer tabular-nums ${
                  activeRange === d
                    ? 'bg-white dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-white shadow-xs'
                    : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                }`}
              >
                {d} Days
              </button>
            ))}
          </div>
        </div>

        {/* AVERAGE / HIGHEST / LOWEST STAT CARDS */}
        {stats && (
          <div className="grid grid-cols-3 gap-3">
            <div className="card-apple p-4">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
                Average
              </span>
              <p className="text-xl sm:text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tabular-nums mt-1 truncate">
                {stats.avg}
              </p>
              <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">{stats.unit}</span>
            </div>

            <div className="card-apple p-4">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#B45309] dark:text-[#FCD34D]">
                Highest
              </span>
              <p className="text-xl sm:text-2xl font-extrabold text-[#EF4444] dark:text-[#F87171] font-heading tabular-nums mt-1 flex items-center gap-1 truncate">
                <ArrowUp className="w-4 h-4 shrink-0" />
                <span className="truncate">{stats.max}</span>
              </p>
              <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">{stats.unit}</span>
            </div>

            <div className="card-apple p-4">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0D9488] dark:text-[#2DD4BF]">
                Lowest
              </span>
              <p className="text-xl sm:text-2xl font-extrabold text-[#047857] dark:text-[#34D399] font-heading tabular-nums mt-1 flex items-center gap-1 truncate">
                <ArrowDown className="w-4 h-4 shrink-0" />
                <span className="truncate">{stats.min}</span>
              </p>
              <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">{stats.unit}</span>
            </div>
          </div>
        )}

        {/* SMOOTH LINE CHART */}
        <TrendChart readings={readings} type={activeTab} days={activeRange} />

        {/* HISTORICAL LOG */}
        <div className="card-apple overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-900/[0.07] dark:border-[#222224] flex items-center justify-between">
            <h3 className="text-[17px] font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
              {language === 'hi' ? 'सभी दर्ज माप' : 'Historical Log'}
            </h3>
            <span className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
              {readings.length} records
            </span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm font-medium text-[#64748B] dark:text-[#A1A1AA]">
              Loading readings...
            </div>
          ) : readings.length === 0 ? (
            <div className="p-8 text-center text-sm font-medium text-[#64748B] dark:text-[#A1A1AA]">
              No measurements found in this {activeRange}-day range.
            </div>
          ) : (
            <div className="divide-y divide-slate-900/[0.07] dark:divide-[#222224]">
              {readings.map((r) => {
                const dateObj = new Date(r.takenAt);
                const dStr = `${dateObj.getDate()} ${dateObj.toLocaleString('en-US', {
                  month: 'short',
                })}`;
                const tStr = dateObj.toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={r.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFC] dark:hover:bg-[#1E1E20] transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{dStr}</span>
                        <span>•</span>
                        <Clock className="w-3.5 h-3.5" />
                        <span>{tStr}</span>
                      </div>

                      {r.type === 'bp' && (
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="text-xl sm:text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tabular-nums">
                            {r.systolic}/{r.diastolic}
                          </span>
                          <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">mmHg</span>
                          {r.pulse && (
                            <span className="text-xs font-semibold text-[#B45309] dark:text-[#FCD34D] bg-[#FEF3C7] dark:bg-[#F59E0B]/15 px-2 py-0.5 rounded-full tabular-nums">
                              {r.pulse} bpm
                            </span>
                          )}
                        </div>
                      )}

                      {r.type === 'sugar' && (
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="text-xl sm:text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tabular-nums">
                            {r.sugar}
                          </span>
                          <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">mg/dL</span>
                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF] capitalize">
                            {r.sugarContext}
                          </span>
                        </div>
                      )}

                      {r.type === 'weight' && (
                        <div className="flex items-baseline gap-2">
                          <span className="text-xl sm:text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tabular-nums">
                            {r.weightKg}
                          </span>
                          <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">kg</span>
                        </div>
                      )}

                      <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">
                        {r.statusText}
                      </p>

                      {r.note && r.note.trim() && (
                        <p className="inline-flex items-start gap-1.5 text-xs italic text-[#0F766E] dark:text-teal-300 bg-teal-50/75 dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-800/50 px-2.5 py-1 rounded-lg mt-1 max-w-full break-words">
                          <span aria-hidden="true" className="not-italic shrink-0">
                            💬
                          </span>
                          <span>&ldquo;{r.note.trim()}&rdquo;</span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                      <StatusChip status={r.status} />

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEditOpen(r)}
                          className="h-9 px-3 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] hover:bg-[#E6F7F5] dark:hover:bg-[#0D9488]/20 text-[#0E1B2C] dark:text-[#F8FAFC] text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setItemToDelete(r)}
                          className="h-9 px-3 rounded-xl bg-[#FEE2E2] dark:bg-[#EF4444]/15 hover:bg-[#FECACA] dark:hover:bg-[#EF4444]/25 text-[#B91C1C] dark:text-[#FCA5A5] text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* DELETE CONFIRMATION */}
        {itemToDelete && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
            <div className="card-apple p-6 max-w-sm w-full text-center shadow-2xl">
              <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] dark:bg-[#EF4444]/20 text-[#EF4444] flex items-center justify-center mx-auto mb-3">
                <Trash2 className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                Delete reading?
              </h4>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-1">
                This item will be removed permanently from your trend charts.
              </p>
              <div className="mt-5 space-y-2">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="w-full py-3 bg-[#EF4444] hover:bg-[#DC2626] text-white rounded-xl font-semibold text-sm cursor-pointer"
                >
                  {isDeleting ? 'Deleting...' : 'Yes, Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setItemToDelete(null)}
                  className="w-full py-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-xs font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* EDIT MODAL */}
        {itemToEdit && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
            <div className="card-apple p-6 max-w-sm w-full shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                  Edit Reading
                </h4>
                <button
                  type="button"
                  onClick={() => setItemToEdit(null)}
                  className="p-1.5 rounded-full text-[#64748B] hover:bg-[#F2F2F7] dark:hover:bg-[#242426] cursor-pointer"
                  aria-label="Close edit modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {itemToEdit.type === 'bp' && (
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1">
                      Upper
                    </label>
                    <input
                      type="number"
                      value={editSys}
                      onChange={(e) => setEditSys(e.target.value)}
                      className="w-full h-12 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] text-center font-bold text-xl tabular-nums focus:border-[#0D9488]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1">
                      Lower
                    </label>
                    <input
                      type="number"
                      value={editDia}
                      onChange={(e) => setEditDia(e.target.value)}
                      className="w-full h-12 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] text-center font-bold text-xl tabular-nums focus:border-[#0D9488]"
                    />
                  </div>
                </div>
              )}

              {itemToEdit.type === 'sugar' && (
                <div className="mb-4">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1">
                    Sugar (mg/dL)
                  </label>
                  <input
                    type="number"
                    value={editSugar}
                    onChange={(e) => setEditSugar(e.target.value)}
                    className="w-full h-12 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] text-center font-bold text-xl tabular-nums focus:border-[#0D9488]"
                  />
                </div>
              )}

              {itemToEdit.type === 'weight' && (
                <div className="mb-4">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={editWeight}
                    onChange={(e) => setEditWeight(e.target.value)}
                    className="w-full h-12 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] text-center font-bold text-xl tabular-nums focus:border-[#0D9488]"
                  />
                </div>
              )}

              <div className="mb-4">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1">
                  {language === 'hi' ? 'टिप्पणी / नोट (वैकल्पिक)' : 'Remarks / Note (Optional)'}
                </label>
                <textarea
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value.slice(0, 150))}
                  maxLength={150}
                  rows={2}
                  placeholder={
                    language === 'hi'
                      ? 'लक्षण या नोट जोड़ें...'
                      : 'Add remarks, symptoms, or notes...'
                  }
                  className="w-full text-sm rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] p-2.5 resize-none focus:border-[#0D9488] focus:outline-none"
                />
                <div className="flex justify-end text-[11px] text-[#94A3B8] dark:text-neutral-500 mt-1 tabular-nums">
                  ✎ {editNote.length} / 150
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleEditSave}
                  disabled={isUpdating}
                  className="w-full py-3 bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-xl font-semibold text-sm cursor-pointer shadow-xs"
                >
                  {isUpdating ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  onClick={() => setItemToEdit(null)}
                  className="w-full py-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-xs font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
