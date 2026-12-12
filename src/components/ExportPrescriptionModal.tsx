import {
  Check,
  Clipboard,
  Clock,
  MessageCircle,
  Pill,
  Plus,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import { Member, Medicine } from '../types';

interface ExportPrescriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  memberId?: string;
  onOpenAddMedicine?: (memberId: string) => void;
}

export const ExportPrescriptionModal: React.FC<ExportPrescriptionModalProps> = ({
  isOpen,
  onClose,
  memberId,
  onOpenAddMedicine,
}) => {
  const { members, family } = useAuth();
  const { language } = usePreferences();

  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    memberId || members[0]?.id || ''
  );
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (memberId) {
      setSelectedMemberId(memberId);
    } else if (members.length > 0 && !selectedMemberId) {
      setSelectedMemberId(members[0].id);
    }
  }, [memberId, members]);

  useEffect(() => {
    if (selectedMemberId) {
      setLoading(true);
      api
        .getMedicines(selectedMemberId)
        .then(setMedicines)
        .finally(() => setLoading(false));
    }
  }, [selectedMemberId]);

  if (!isOpen) return null;

  const currentMember: Member | undefined = members.find((m) => m.id === selectedMemberId) || members[0];
  const currentDate = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const rxId = `RX-${selectedMemberId?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(-4) || '9921'}-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`;

  const generatePrescriptionText = () => {
    if (!currentMember) return '';
    let text = `========================================\n`;
    text += `pehleCURE MEDICAL PRESCRIPTION RECORD\n`;
    text += `Family Vault: ${family?.name || 'Family Vault'}\n`;
    text += `Prescription ID: ${rxId}\n`;
    text += `Date: ${currentDate}\n`;
    text += `========================================\n\n`;
    text += `PATIENT DETAILS:\n`;
    text += `Name: ${currentMember.name}\n`;
    text += `Relation: ${currentMember.relation}\n`;
    text += `Conditions: ${currentMember.conditions.join(', ') || 'Hypertension, Preventive Care'}\n\n`;
    text += `CURRENT ACTIVE MEDICATIONS (${medicines.length}):\n`;
    text += `----------------------------------------\n`;

    medicines.forEach((med, idx) => {
      text += `${idx + 1}. ${med.name} (${med.dose})\n`;
      text += `   Timing: ${med.times.join(', ')} • ${med.instructions || 'With water'}\n`;
      if (med.condition) text += `   For Condition: ${med.condition}\n`;
      if (med.prescribedBy) text += `   Doctor: ${med.prescribedBy}\n`;
      text += `\n`;
    });

    text += `----------------------------------------\n`;
    text += `Special Instructions: Take all medications at consistent times. Review with physician every 3-6 months.\n`;
    text += `Generated digitally via pehleCURE Family Health Vault\n`;
    return text;
  };

  const handleCopy = () => {
    const text = generatePrescriptionText();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(generatePrescriptionText());
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="card-apple p-4 sm:p-6 max-w-2xl w-full max-h-[94vh] overflow-y-auto relative shadow-2xl flex flex-col justify-between">
        <button
          type="button"
          onClick={onClose}
          className="print:hidden absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#64748B] hover:text-[#0E1B2C] dark:hover:text-white flex items-center justify-center cursor-pointer"
          aria-label="Close prescription modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Member Selector Strip */}
        <div className="print:hidden mb-4 pr-10">
          <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2">
            {language === 'hi' ? 'सदस्य चुनें' : 'Select Family Member Prescription'}
          </label>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMemberId(m.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-all cursor-pointer border ${
                  selectedMemberId === m.id
                    ? 'bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF] border-[#0D9488]'
                    : 'bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC] border-transparent'
                }`}
              >
                {m.name} ({m.relation})
              </button>
            ))}
          </div>
        </div>

        {/* PRINTABLE PRESCRIPTION CANVAS */}
        <div
          id="prescription-printable-area"
          className="bg-[#F8FAFC] dark:bg-[#141414] p-5 sm:p-6 rounded-2xl border border-slate-900/[0.08] dark:border-[#222224] text-left print:bg-white print:text-black print:border-none print:p-0"
        >
          <div className="flex items-start justify-between border-b border-slate-900/[0.1] dark:border-[#222224] pb-4 mb-4 gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#0D9488] text-white flex items-center justify-center font-heading font-extrabold text-lg shrink-0">
                Rx
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight">
                  pehle<span className="text-[#0D9488] dark:text-[#14B8A6]">CURE</span> Family Care
                </h2>
                <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
                  Digital Health Vault • Verified Medication Record
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA]">
                  Family Group:{' '}
                  <span className="font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]">
                    {family?.name || 'Family Vault'}
                  </span>
                </p>
              </div>
            </div>

            <div className="text-right">
              <span className="inline-block px-2.5 py-1 rounded-lg bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF] text-xs font-bold font-mono">
                {rxId}
              </span>
              <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1">
                Issued: {currentDate}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 rounded-2xl bg-white dark:bg-[#0D0D0D] border border-slate-900/[0.07] dark:border-[#222224] mb-4 text-xs">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
                Patient Name
              </p>
              <p className="font-bold text-[#0E1B2C] dark:text-[#F8FAFC] truncate">{currentMember?.name}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
                Relation / Role
              </p>
              <p className="font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]">{currentMember?.relation}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
                Known Conditions
              </p>
              <p className="font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] truncate">
                {currentMember?.conditions.length ? currentMember.conditions.join(', ') : 'Routine Wellness'}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
                Emergency Contact
              </p>
              <p className="font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] tabular-nums">
                {currentMember?.emergencyContact?.phone || 'Family Physician'}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC] uppercase tracking-[0.06em] flex items-center gap-1.5">
                <Pill className="w-4 h-4 text-[#0D9488]" />
                <span>Prescribed Medications ({medicines.length})</span>
              </h4>
              {onOpenAddMedicine && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAddMedicine(selectedMemberId);
                  }}
                  className="print:hidden text-xs font-semibold text-[#FF6B2B] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add another medicine</span>
                </button>
              )}
            </div>

            {loading ? (
              <p className="text-center text-xs font-medium text-[#64748B] py-6">
                Loading prescription...
              </p>
            ) : medicines.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-white dark:bg-[#0D0D0D] border border-dashed border-slate-900/[0.12] dark:border-[#2C2C2E] text-xs text-[#64748B] dark:text-[#A1A1AA]">
                <p className="font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] mb-1">
                  No active medicines recorded for {currentMember?.name}.
                </p>
                <p>Tap below to add their daily medications.</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-900/[0.08] dark:border-[#222224] bg-white dark:bg-[#0D0D0D]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F2F2F7] dark:bg-[#141414] text-[#64748B] dark:text-[#A1A1AA] font-semibold text-[10px] uppercase tracking-[0.05em] border-b border-slate-900/[0.07] dark:border-[#222224]">
                    <tr>
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Medicine & Strength</th>
                      <th className="py-2.5 px-3">Daily Timing</th>
                      <th className="py-2.5 px-3">For Condition</th>
                      <th className="py-2.5 px-3">Instructions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/[0.06] dark:divide-[#222224] font-medium">
                    {medicines.map((med, idx) => (
                      <tr key={med.id}>
                        <td className="py-3 px-3 font-mono text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-bold text-[#0E1B2C] dark:text-[#F8FAFC] text-xs">{med.name}</p>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11px] text-[#0D9488] dark:text-[#2DD4BF] font-semibold">
                              {med.dose}
                            </span>
                            {med.genericName && (
                              <span className="text-[10px] text-[#64748B] dark:text-[#A1A1AA]">
                                • {med.genericName}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 tabular-nums">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]">
                            <Clock className="w-3 h-3 text-[#FF6B2B]" />
                            <span>{med.times.join(', ')}</span>
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-block px-2 py-0.5 rounded-full bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF] font-semibold text-[10px]">
                            {med.condition || 'General Care'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-[#64748B] dark:text-[#A1A1AA] text-[11px]">
                          {med.instructions || 'Take with water'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-dashed border-slate-900/[0.12] dark:border-[#2C2C2E] flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#A1A1AA]">
            <div className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="w-4 h-4 text-[#10B981]" />
              <span>Certified Family Health Log • Accurate as of {currentDate}</span>
            </div>
            <div className="text-right">
              <p className="font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">Authorized Caregiver / Doctor</p>
              <div className="w-28 h-5 border-b border-slate-400 dark:border-[#3A3A3C] ml-auto mt-1" />
            </div>
          </div>
        </div>

        {/* Action Buttons Toolbar */}
        <div className="print:hidden mt-4 pt-3 border-t border-slate-900/[0.07] dark:border-[#222224] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handlePrint}
              className="py-2.5 px-4 rounded-xl bg-[#0E1B2C] dark:bg-[#F8FAFC] text-white dark:text-[#0E1B2C] font-semibold text-xs flex items-center gap-2 shadow-2xs active:scale-[0.98] transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Prescription</span>
            </button>

            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="py-2.5 px-4 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white font-semibold text-xs flex items-center gap-1.5 shadow-2xs active:scale-[0.98] transition-all cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp to Pharmacy</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="py-2.5 px-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC] font-semibold text-xs flex items-center gap-1.5 hover:bg-slate-200 dark:hover:bg-[#262629] cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-[#10B981]" />
                  <span className="text-[#047857] dark:text-[#6EE7B7]">Copied!</span>
                </>
              ) : (
                <>
                  <Clipboard className="w-4 h-4" />
                  <span>Copy Text</span>
                </>
              )}
            </button>

            {onOpenAddMedicine && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAddMedicine(selectedMemberId);
                }}
                className="py-2.5 px-3.5 rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white font-semibold text-xs flex items-center gap-1 shadow-2xs active:scale-[0.98] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Med</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
