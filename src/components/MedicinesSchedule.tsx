import {
  Clock,
  FileText,
  Pill,
  Plus,
  Trash2,
} from 'lucide-react';
import React, { useState } from 'react';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import { Medicine } from '../types';

interface MedicinesScheduleProps {
  medicines: Medicine[];
  onRefresh: () => void;
  memberId?: string;
  onOpenAddMedicine?: (memberId?: string) => void;
  onExportPrescription?: (memberId?: string) => void;
}

export const MedicinesSchedule: React.FC<MedicinesScheduleProps> = ({
  medicines,
  onRefresh,
  memberId,
  onOpenAddMedicine,
  onExportPrescription,
}) => {
  const { language } = usePreferences();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    try {
      await api.deleteMedicine(id);
      onRefresh();
    } catch (e) {
      console.error('Failed to delete medicine:', e);
    } finally {
      setDeletingId(null);
    }
  };

  const handleAddClick = () => {
    if (onOpenAddMedicine) {
      onOpenAddMedicine(memberId);
    }
  };

  return (
    <div className="card-apple p-5 space-y-4 transition-colors">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-900/[0.07] dark:border-[#222224]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#E6F7F5] dark:bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
            <Pill className="w-4.5 h-4.5" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                {language === 'hi' ? 'सक्रिय दवाइयाँ' : 'Active Medications'}
              </h3>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#E6F7F5] dark:bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#14B8A6] tabular-nums shrink-0">
                {medicines.length} {medicines.length === 1 ? 'prescription' : 'prescriptions'}
              </span>
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] truncate">
              {language === 'hi'
                ? 'निर्धारित दवाइयां, खुराक और समय'
                : 'Prescribed dosages, schedules & timing'}
            </p>
          </div>
        </div>

        {/* Existing Actions Toolbar */}
        <div className="flex items-center gap-2 shrink-0 ml-auto sm:ml-0">
          {onExportPrescription && (
            <button
              type="button"
              onClick={() => onExportPrescription(memberId)}
              className="px-3 py-2 rounded-xl bg-[#F2F2F7] hover:bg-[#E5E5EA] dark:bg-[#141414] dark:hover:bg-[#242426] text-[#0E1B2C] dark:text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 active:scale-[0.98] transition-all cursor-pointer shrink-0"
              title="Export official doctor prescription"
            >
              <FileText className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#14B8A6]" />
              <span>Export Rx</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleAddClick}
            className="px-3.5 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold flex items-center gap-1.5 active:scale-[0.98] transition-all cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
            <span>{language === 'hi' ? '+ नई दवाई' : 'Add Medicine'}</span>
          </button>
        </div>
      </div>

      {/* Grouped Hairline-Divided Medications List */}
      <div>
        {medicines.length === 0 ? (
          <div className="text-center p-6 rounded-2xl border border-dashed border-slate-300 dark:border-[#2C2C2E] text-xs text-[#64748B] dark:text-[#A1A1AA]">
            <Pill className="w-7 h-7 text-[#0D9488] dark:text-[#14B8A6] mx-auto mb-2 opacity-80" />
            <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] mb-1">
              No medications added yet
            </p>
            <p className="max-w-xs mx-auto mb-3.5">
              Add your daily prescriptions to track dosage, timing, and export doctor records.
            </p>
            <button
              type="button"
              onClick={handleAddClick}
              className="px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-semibold text-xs inline-flex items-center gap-1.5 active:scale-95 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add First Medicine</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-900/[0.07] dark:divide-[#222224]">
            {medicines.map((med) => (
              <div
                key={med.id}
                className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-left"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm sm:text-base font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
                      {med.name}
                    </h4>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#F2F2F7] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums">
                      {med.dose}
                    </span>
                    {med.condition && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#E6F7F5] dark:bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#14B8A6]">
                        {med.condition}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#A1A1AA] mt-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1 text-[#0E1B2C] dark:text-[#F8FAFC] font-semibold tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#14B8A6]" />
                      <span>{med.times.join(', ')}</span>
                    </span>
                    <span>•</span>
                    <span>{med.instructions || 'Take with water'}</span>
                  </div>
                </div>

                {/* Remove Action */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {deletingId === med.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDelete(med.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#EF4444] text-white text-xs font-semibold cursor-pointer hover:bg-[#DC2626]"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingId(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#F2F2F7] dark:bg-[#1A1A1C] text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDeletingId(med.id)}
                      className="p-2 rounded-xl text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#FEE2E2] dark:hover:bg-red-500/15 transition-colors cursor-pointer"
                      title="Remove from current medicines"
                      aria-label={`Remove ${med.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
