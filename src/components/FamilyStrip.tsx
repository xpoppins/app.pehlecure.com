import { ArrowRight, Plus } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import { HealthStatus, Member, Medicine } from '../types';
import { MemberAvatar } from './MemberAvatar';

interface FamilyStripProps {
  members: Member[];
  memberStatuses: Record<string, HealthStatus>;
  selectedMemberId?: string;
  onSelectMember: (id: string) => void;
  onAddMember?: () => void;
  refreshKey?: number;
}

export const FamilyStrip: React.FC<FamilyStripProps> = ({
  members,
  memberStatuses,
  selectedMemberId,
  onSelectMember,
  onAddMember,
  refreshKey = 0,
}) => {
  const navigate = useNavigate();
  const { language } = usePreferences();
  const [allMedicines, setAllMedicines] = useState<Medicine[]>([]);

  useEffect(() => {
    api.getMedicines()
      .then((meds) => setAllMedicines(Array.isArray(meds) ? meds : []))
      .catch(() => {});
  }, [refreshKey]);

  const getStatusMeta = (st?: HealthStatus) => {
    switch (st) {
      case 'red':
        return {
          dot: 'bg-[#EF4444]',
          label: language === 'hi' ? 'ध्यान दें' : 'Attention',
        };
      case 'amber':
      case 'yellow':
        return {
          dot: 'bg-[#F59E0B]',
          label: language === 'hi' ? 'निगरानी' : 'Watch',
        };
      case 'green':
      default:
        return {
          dot: 'bg-[#10B981]',
          label: language === 'hi' ? 'सामान्य' : 'Optimal',
        };
    }
  };

  const getMemberMedCount = (memberId: string) => {
    return allMedicines.filter((m) => m.memberId === memberId).length;
  };

  const formatMemberLabel = (member: Member) => {
    const cleanName = (member.name || '').trim();
    const rel = (member.relation || '').trim();
    if (!rel) return cleanName;
    const lowerName = cleanName.toLowerCase();
    const lowerRel = rel.toLowerCase();
    if (lowerName.includes(lowerRel)) return cleanName;
    if (lowerRel.includes('self') || lowerRel.includes('manager')) {
      return `${cleanName.split(' ')[0]} (Self)`;
    }
    return cleanName;
  };

  return (
    <section className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] shadow-[0_2px_12px_rgba(15,23,42,0.04)] py-3.5 px-4 sm:px-5 transition-colors">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-sm sm:text-[15px] font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
          {language === 'hi' ? 'परिवार के सदस्य' : 'Family Members'}
        </h2>

        <button
          type="button"
          onClick={() => navigate('/family')}
          className="inline-flex items-center gap-1 text-xs sm:text-[13px] font-semibold text-[#0D9488] dark:text-[#14B8A6] hover:text-[#0F766E] dark:hover:text-teal-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{language === 'hi' ? 'फ़ैमिली ट्री प्रबंधित करें' : 'Manage Family Tree'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Single-Row Scrollable Family Pill Strip */}
      <div
        role="tablist"
        aria-label={language === 'hi' ? 'परिवार के सदस्य चुनें' : 'Select family member'}
        className="flex items-center gap-3 overflow-x-auto scrollbar-none py-0.5 -mx-0.5 px-0.5"
      >
        {members.map((member) => {
          const st = memberStatuses[member.id] || 'green';
          const isSelected = selectedMemberId === member.id;
          const statusMeta = getStatusMeta(st);
          const medCount = getMemberMedCount(member.id);
          const medText =
            language === 'hi'
              ? `${medCount} दवा`
              : `${medCount} ${medCount === 1 ? 'med' : 'meds'}`;

          return (
            <button
              key={member.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelectMember(member.id)}
              title={`Switch to ${member.name}`}
              className={`group shrink-0 inline-flex items-center gap-2.5 pl-2 pr-4 py-1.5 rounded-full border transition-all duration-150 cursor-pointer text-left min-h-[54px] active:scale-[0.985] ${
                isSelected
                  ? 'bg-[#E6F7F5]/75 dark:bg-[#14B8A6]/15 border-[#0D9488] dark:border-[#14B8A6] shadow-[0_1px_4px_rgba(13,148,136,0.14)]'
                  : 'bg-white dark:bg-[#121214] border-slate-900/[0.09] dark:border-[#242428] hover:border-[#0D9488]/50 dark:hover:border-[#14B8A6]/50 hover:bg-[#F8FAFC] dark:hover:bg-[#18181B]'
              }`}
            >
              {/* Animated Illustrated Avatar with blinking eyes & subtle micro-gestures */}
              <div className="relative shrink-0">
                <MemberAvatar
                  member={member}
                  size="sm"
                  isSelected={false}
                  animated
                  className="group-hover:scale-105 transition-transform duration-150"
                />
                <span
                  aria-hidden="true"
                  className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-[#0A0A0A] ${statusMeta.dot}`}
                />
              </div>

              <div className="min-w-0">
                <span className="block text-[13px] font-bold text-[#0E1B2C] dark:text-[#F8FAFC] leading-tight whitespace-nowrap max-w-[155px] truncate">
                  {formatMemberLabel(member)}
                </span>
                <span className="block text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] leading-tight mt-0.5 whitespace-nowrap tabular-nums">
                  {statusMeta.label} • {medText}
                </span>
              </div>
            </button>
          );
        })}

        {/* Matching Inline Dashed + Add Pill */}
        {onAddMember && (
          <button
            type="button"
            onClick={onAddMember}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-1.5 min-h-[54px] rounded-full border border-dashed border-slate-300 dark:border-[#2E2E32] hover:border-[#0D9488] dark:hover:border-[#14B8A6] hover:bg-[#E6F7F5]/45 dark:hover:bg-[#14B8A6]/10 text-[#0E1B2C] dark:text-[#F8FAFC] text-[13px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap active:scale-[0.985]"
            title={language === 'hi' ? 'नया सदस्य जोड़ें' : 'Add family member'}
          >
            <Plus className="w-4 h-4 text-[#0D9488] dark:text-[#14B8A6]" strokeWidth={2.4} />
            <span>{language === 'hi' ? 'जोड़ें' : 'Add'}</span>
          </button>
        )}
      </div>
    </section>
  );
};
