import {
  AlertTriangle,
  Check,
  ChevronRight,
  Copy,
  FileText,
  GitFork,
  List,
  Lock,
  Pill,
  Plus,
  RefreshCw,
  Share2,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AddMedicineModal } from '../components/AddMedicineModal';
import { ExportPrescriptionModal } from '../components/ExportPrescriptionModal';
import {
  computeOverviewStatusCloud,
  FamilyTreeCanvas,
  STATUS_CLOUD_STYLES,
} from '../components/FamilyTreeCanvas';
import { MemberAvatar } from '../components/MemberAvatar';
import {
  formatRelativeCheckIn,
  MemberOverviewDrawer,
} from '../components/MemberOverviewDrawer';
import { MemberRegisterDrawer } from '../components/MemberRegisterDrawer';
import { TopHeader } from '../components/TopHeader';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import {
  FamilyAlert,
  Medicine,
  Member,
  Reading,
  TreeOverviewMember,
} from '../types';

export const ManageFamily: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, family, members, currentMember, isManager, refreshMembers, refreshFamily } = useAuth();
  const { language } = usePreferences();

  const queryParams = new URLSearchParams(location.search);
  const openAddFormInitially = queryParams.get('action') === 'add';

  const [copied, setCopied] = useState(false);
  const [showAddModal, setShowAddModal] = useState(openAddFormInitially);
  const [alerts, setAlerts] = useState<FamilyAlert[]>([]);

  const [newName, setNewName] = useState('');
  const [newRelation, setNewRelation] = useState('');
  const [newGender, setNewGender] = useState<'male' | 'female' | 'other' | ''>('');
  const [newDob, setNewDob] = useState('');
  const [newHeight, setNewHeight] = useState('');
  const [newConditions, setNewConditions] = useState<string[]>([]);
  const [addingMember, setAddingMember] = useState(false);
  const [formError, setFormError] = useState('');

  const [memberToDelete, setMemberToDelete] = useState<Member | null>(null);
  const [memberToCreateLogin, setMemberToCreateLogin] = useState<Member | null>(null);
  const [memberToResetPass, setMemberToResetPass] = useState<Member | null>(null);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('password123');
  const [newPassword, setNewPassword] = useState('newpassword123');
  const [actionSuccessMsg, setActionSuccessMsg] = useState('');
  const [medModalMemberId, setMedModalMemberId] = useState<string | null>(null);
  const [rxModalMemberId, setRxModalMemberId] = useState<string | null>(null);

  // Tree View | List View + Member Health Register Drawer state
  const [viewMode, setViewMode] = useState<'tree' | 'list'>('tree');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [familyReadings, setFamilyReadings] = useState<Reading[]>([]);
  const [familyMedicines, setFamilyMedicines] = useState<Medicine[]>([]);
  const [drawerRefreshSignal, setDrawerRefreshSignal] = useState(0);

  // Privacy-safe non-manager overview state
  const [overviewFamilyName, setOverviewFamilyName] = useState<string>('');
  const [overviewMembers, setOverviewMembers] = useState<TreeOverviewMember[]>([]);
  const [overviewLoading, setOverviewLoading] = useState<boolean>(false);
  const [selectedOverviewMember, setSelectedOverviewMember] = useState<TreeOverviewMember | null>(null);

  const loadFamilyHealthSnapshot = useCallback(async () => {
    try {
      if (isManager) {
        const [allReadings, allMedicines] = await Promise.all([
          api.getReadings(),
          api.getMedicines(),
        ]);
        setFamilyReadings(allReadings || []);
        setFamilyMedicines(allMedicines || []);
      } else {
        setOverviewLoading(true);
        const selfId = user?.memberId;
        const [overview, selfReadings, selfMedicines] = await Promise.all([
          api.getFamilyTreeOverview(),
          selfId ? api.getReadings({ memberId: selfId }).catch(() => []) : Promise.resolve([]),
          selfId ? api.getMedicines(selfId).catch(() => []) : Promise.resolve([]),
        ]);
        setOverviewFamilyName(overview?.familyName || family?.name || 'My Family');
        setOverviewMembers(overview?.members || []);
        setFamilyReadings(selfReadings || []);
        setFamilyMedicines(selfMedicines || []);
        setOverviewLoading(false);
      }
    } catch (e) {
      console.warn('Could not load family health snapshot:', e);
      setOverviewLoading(false);
    }
  }, [isManager, user?.memberId, family?.name]);

  useEffect(() => {
    if (isManager) {
      api.getAlerts().then(setAlerts).catch(() => {});
    } else {
      setAlerts([]);
    }
    loadFamilyHealthSnapshot();
  }, [isManager, loadFamilyHealthSnapshot]);

  const selectedMember = useMemo(() => {
    if (!selectedMemberId) return null;
    if (isManager) {
      return members.find((m) => m.id === selectedMemberId) || null;
    }
    if (user?.memberId && selectedMemberId === user.memberId) {
      if (currentMember && currentMember.id === user.memberId) {
        return currentMember;
      }
      const selfOverview = overviewMembers.find((m) => m.isSelf);
      if (selfOverview) {
        return {
          id: selfOverview.id,
          familyId: user.familyId,
          name: selfOverview.name,
          relation: selfOverview.relation,
          gender: selfOverview.gender,
          conditions: [],
          hasLogin: true,
        } as Member;
      }
    }
    return null;
  }, [selectedMemberId, isManager, members, user, currentMember, overviewMembers]);

  const handleSelectOverviewNode = useCallback((node: TreeOverviewMember) => {
    if (node.isSelf) {
      setSelectedOverviewMember(null);
      setSelectedMemberId(node.id);
    } else {
      setSelectedMemberId(null);
      setSelectedOverviewMember(node);
    }
  }, []);

  const handleCopyCode = () => {
    if (family?.inviteCode) {
      navigator.clipboard.writeText(family.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleShareWhatsApp = () => {
    if (!family?.inviteCode) return;
    const text =
      language === 'hi'
        ? `हमारे परिवार के pehleCURE से जुड़ें! इनवाइट कोड है: ${family.inviteCode}`
        : `Join our family on pehleCURE! Use family invite code: ${family.inviteCode}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleRegenerateCode = async () => {
    await api.regenerateInviteCode();
    await refreshFamily();
  };

  const handleAddMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setFormError(language === 'hi' ? 'कृपया नाम दर्ज करें' : 'Please enter member name');
      return;
    }

    setAddingMember(true);
    setFormError('');
    try {
      const parsedHeight = newHeight.trim() ? parseInt(newHeight.trim(), 10) : NaN;
      await api.addMember({
        name: newName.trim(),
        relation: newRelation.trim() || 'Family Member',
        gender: newGender || undefined,
        dob: newDob.trim() || undefined,
        heightCm: Number.isFinite(parsedHeight) && parsedHeight > 0 ? parsedHeight : undefined,
        conditions: newConditions,
        notes: '',
      });
      await refreshMembers();
      setShowAddModal(false);
      setNewName('');
      setNewRelation('');
      setNewGender('');
      setNewDob('');
      setNewHeight('');
      setNewConditions([]);
    } catch (err: any) {
      setFormError(err.message || 'Failed to add member');
    } finally {
      setAddingMember(false);
    }
  };

  const handleDeleteMember = async () => {
    if (!memberToDelete) return;
    const deletedId = memberToDelete.id;
    try {
      await api.deleteMember(deletedId);
      await refreshMembers();
      await loadFamilyHealthSnapshot();
      if (selectedMemberId === deletedId) {
        setSelectedMemberId(null);
      }
      setMemberToDelete(null);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateLogin = async () => {
    if (!memberToCreateLogin || !loginEmail.trim()) return;
    try {
      await api.createMemberLogin(memberToCreateLogin.id, loginEmail.trim(), loginPassword);
      await refreshMembers();
      setActionSuccessMsg(`Login created for ${memberToCreateLogin.name}`);
      setMemberToCreateLogin(null);
      setTimeout(() => setActionSuccessMsg(''), 3000);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleResetPassword = async () => {
    if (!memberToResetPass) return;
    try {
      await api.resetPassword(memberToResetPass.id, newPassword);
      setActionSuccessMsg(`Password reset successfully for ${memberToResetPass.name}`);
      setMemberToResetPass(null);
      setTimeout(() => setActionSuccessMsg(''), 3000);
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black pb-28 lg:pb-12 transition-colors">
      <TopHeader />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 text-left">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
              {isManager
                ? `${family?.name || 'Sharma Family'} • Manager Control Hub`
                : `${overviewFamilyName || family?.name || 'Sharma Family'} • ${
                    language === 'hi' ? 'पारिवारिक अवलोकन' : 'Family Overview'
                  }`}
            </p>
            <h2 className="text-[28px] sm:text-[32px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight leading-tight mt-0.5">
              {isManager
                ? language === 'hi'
                  ? 'परिवार प्रबंधन'
                  : 'Manage Family'
                : language === 'hi'
                  ? 'फैमिली ट्री'
                  : 'Family Tree'}
            </h2>
          </div>

          {isManager ? (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="h-11 px-4 rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-[0.98] transition-all self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add Member</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-white dark:bg-[#0F0F0F] border border-slate-900/[0.08] dark:border-[#1F1F1F] text-xs font-semibold text-[#475569] dark:text-[#A1A1AA] shadow-2xs self-start sm:self-auto">
              <Lock className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#14B8A6]" aria-hidden="true" />
              <span>{language === 'hi' ? 'अवलोकन मोड' : 'Overview Mode'}</span>
            </div>
          )}
        </div>

        {actionSuccessMsg && (
          <div className="p-3.5 rounded-2xl bg-[#DCFCE7] dark:bg-[#10B981]/20 border border-[#10B981]/30 text-[#047857] dark:text-[#6EE7B7] font-semibold text-sm text-center">
            {actionSuccessMsg}
          </div>
        )}

        {/* ALERTS FEED (Manager only) */}
        {isManager && alerts.length > 0 && (
          <div className="card-apple p-5 bg-[#FEF2F2] dark:bg-[#1F1215] border-[#EF4444]/25 space-y-3">
            <div className="flex items-center gap-2 text-[#B91C1C] dark:text-[#FCA5A5]">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-base font-bold font-heading">Family Health Alerts Feed</h3>
            </div>
            <div className="space-y-2">
              {alerts.map((al) => (
                <div
                  key={al.id}
                  className="p-3.5 rounded-2xl bg-white dark:bg-[#0D0D0D] border border-[#EF4444]/15 dark:border-[#222224] text-xs flex items-start justify-between gap-3"
                >
                  <div>
                    <span className="font-bold text-[#B91C1C] dark:text-[#FCA5A5]">{al.memberName}:</span>{' '}
                    <span className="font-medium text-[#0E1B2C] dark:text-[#F8FAFC]">{al.message}</span>
                    <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA] mt-0.5 tabular-nums">
                      {new Date(al.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      api.dismissAlert(al.id);
                      setAlerts(alerts.filter((a) => a.id !== al.id));
                    }}
                    className="p-1.5 rounded-lg text-[#64748B] hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 dark:hover:bg-[#EF4444]/15 cursor-pointer"
                    aria-label="Dismiss alert"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* FAMILY INVITE CODE CARD (Manager only) */}
        {isManager && (
          <div className="card-apple p-6 text-center relative overflow-hidden">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.06em] bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF]">
              Family Invite Code
            </span>

            <div className="my-4 py-3.5 px-8 rounded-2xl bg-[#F2F2F7] dark:bg-[#141414] border border-dashed border-[#0D9488]/40 inline-block">
              <span className="text-3xl sm:text-4xl font-extrabold tracking-[0.18em] text-[#0E1B2C] dark:text-[#F8FAFC] font-mono tabular-nums">
                {family?.inviteCode || 'K7P3QX'}
              </span>
            </div>

            <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] max-w-sm mx-auto">
              Members can join your family account using this code on signup.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-5 max-w-md mx-auto">
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[48px] rounded-xl bg-[#0E1B2C] hover:bg-[#1E293B] dark:bg-[#F8FAFC] dark:hover:bg-slate-200 text-white dark:text-[#0E1B2C] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-[0.98] transition-all"
              >
                {copied ? <Check className="w-4 h-4 text-[#10B981]" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied!' : 'Copy Code'}</span>
              </button>

              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="min-h-[48px] rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-[0.98] transition-all"
              >
                <Share2 className="w-4 h-4" />
                <span>Share WhatsApp</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleRegenerateCode}
              className="mt-3.5 text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0D9488] dark:hover:text-[#14B8A6] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Regenerate code</span>
            </button>
          </div>
        )}

        {/* MEMBERS & DEPENDENTS — LIVING FAMILY TREE & LIST */}
        <div className="card-apple p-5 sm:p-6 space-y-5">
          {/* Section Header: Title left, Segmented Toggle + Optional Manager Add Relative right */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 pb-4 border-b border-slate-900/[0.07] dark:border-[#1F1F1F]">
            <div className="min-w-0">
              <h3 className="text-lg sm:text-xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight">
                {isManager
                  ? viewMode === 'tree'
                    ? language === 'hi'
                      ? 'सदस्य व परिजन — फैमिली ट्री'
                      : 'Members & Dependents — Living Family Tree'
                    : language === 'hi'
                      ? 'सदस्य व परिजन'
                      : 'Members & Dependents'
                  : viewMode === 'tree'
                    ? language === 'hi'
                      ? 'परिवार के सदस्य — फैमिली ट्री'
                      : 'Family Members — Living Family Tree'
                    : language === 'hi'
                      ? 'परिवार के सदस्य'
                      : 'Family Members'}
              </h3>
              <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] mt-0.5 tabular-nums">
                {isManager
                  ? `${members.length} connected ${members.length === 1 ? 'member' : 'members'} · Tap any member to open their Health Register`
                  : `${overviewMembers.length} connected ${overviewMembers.length === 1 ? 'member' : 'members'} · Tap your card for full health logs, or tap a relative for status overview`}
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              {/* Apple Segmented Toggle: Tree View | List View */}
              <div
                role="tablist"
                aria-label="Members display mode"
                className="inline-flex items-center p-1 rounded-xl bg-[#F2F2F7] dark:bg-[#171719] border border-slate-900/[0.06] dark:border-[#1F1F1F]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'tree'}
                  onClick={() => setViewMode('tree')}
                  className={`h-9 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                    viewMode === 'tree'
                      ? 'bg-white dark:bg-[#0F0F0F] text-[#0D9488] dark:text-[#14B8A6] shadow-2xs'
                      : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                  }`}
                >
                  <GitFork className="w-3.5 h-3.5" />
                  <span>Tree View</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'list'}
                  onClick={() => setViewMode('list')}
                  className={`h-9 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                    viewMode === 'list'
                      ? 'bg-white dark:bg-[#0F0F0F] text-[#0D9488] dark:text-[#14B8A6] shadow-2xs'
                      : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>List View</span>
                </button>
              </div>

              {/* Dedicated Top-Right Add Relative Button (Manager only) */}
              {isManager && (
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="h-10 px-3.5 rounded-xl bg-[#E6F7F5] hover:bg-[#CCFBF1] dark:bg-[#0D9488]/20 dark:hover:bg-[#0D9488]/30 text-[#0D9488] dark:text-[#2DD4BF] border border-[#0D9488]/25 dark:border-[#14B8A6]/30 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>+ Add Relative</span>
                </button>
              )}
            </div>
          </div>

          {!isManager ? (
            overviewLoading && overviewMembers.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3">
                <div className="w-9 h-9 border-3 border-[#14B8A6] border-t-transparent rounded-full animate-spin" />
                <p className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                  Loading family tree overview...
                </p>
              </div>
            ) : viewMode === 'tree' ? (
              <FamilyTreeCanvas
                members={overviewMembers}
                readings={familyReadings}
                medicines={familyMedicines}
                selectedMemberId={selectedOverviewMember?.id || selectedMemberId}
                onSelectMember={handleSelectOverviewNode}
                privacyMode={true}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {overviewMembers.map((m) => {
                  const isSelected =
                    selectedOverviewMember?.id === m.id || selectedMemberId === m.id;
                  const cloud = computeOverviewStatusCloud(m.overviewStatus);

                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleSelectOverviewNode(m)}
                      className={`group w-full p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#0F0F0F] border text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                        isSelected
                          ? 'border-[#14B8A6] ring-2 ring-[#14B8A6]/20'
                          : 'border-slate-900/[0.08] dark:border-[#1F1F1F] hover:border-[#14B8A6]/60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <MemberAvatar member={m} size="md" isSelected={isSelected} animated />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] group-hover:text-[#0D9488] dark:group-hover:text-[#14B8A6] transition-colors truncate">
                              {m.name}
                            </h4>
                            {m.isSelf && (
                              <span className="px-2 py-0.5 rounded-full bg-[#0D9488] text-white text-[10px] font-bold">
                                You
                              </span>
                            )}
                            {m.isManager && (
                              <span className="px-2 py-0.5 rounded-full bg-[#FF6B2B] text-white text-[10px] font-bold">
                                Manager
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] truncate mt-0.5">
                            {m.relation} ·{' '}
                            <span className="tabular-nums">
                              {formatRelativeCheckIn(m.lastActiveAt, language)}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold whitespace-nowrap flex items-center gap-1 ${STATUS_CLOUD_STYLES[cloud.tone]}`}
                        >
                          <span aria-hidden="true">{cloud.emoji}</span>
                          <span>{cloud.label}</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#0D9488] dark:group-hover:text-[#14B8A6] group-hover:translate-x-0.5 transition-all" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : viewMode === 'tree' ? (
            <FamilyTreeCanvas
              members={members}
              readings={familyReadings}
              medicines={familyMedicines}
              managerMemberId={user?.memberId}
              selectedMemberId={selectedMemberId}
              onSelectMember={(member) => setSelectedMemberId(member.id)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {members.map((m) => {
                const isSelected = selectedMemberId === m.id;
                return (
                  <div
                    key={m.id}
                    className={`p-5 rounded-2xl bg-[#F8FAFC] dark:bg-[#0F0F0F] border transition-all flex flex-col gap-3.5 ${
                      isSelected
                        ? 'border-[#14B8A6] ring-2 ring-[#14B8A6]/20'
                        : 'border-slate-900/[0.08] dark:border-[#1F1F1F]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedMemberId(m.id)}
                      className="group w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <MemberAvatar member={m} size="md" isSelected={isSelected} animated />
                        <div className="min-w-0">
                          <h4 className="text-base font-bold text-[#0E1B2C] dark:text-[#F8FAFC] group-hover:text-[#0D9488] dark:group-hover:text-[#14B8A6] transition-colors truncate">
                            {m.name}
                          </h4>
                          <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] truncate">
                            {m.relation} · {m.hasLogin ? 'Has Login' : 'No Phone'}
                          </p>
                        </div>
                      </div>

                      <ChevronRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#0D9488] dark:group-hover:text-[#14B8A6] group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>

                    {/* Medicine & Prescription Actions */}
                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-900/[0.07] dark:border-[#1F1F1F]">
                      <button
                        type="button"
                        onClick={() => setMedModalMemberId(m.id)}
                        className="py-2 px-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-semibold text-xs flex items-center gap-1.5 shadow-2xs active:scale-[0.98] transition-all cursor-pointer"
                        title={`Add medicine prescription for ${m.name}`}
                      >
                        <Pill className="w-3.5 h-3.5" />
                        <span>+ Add Medicine</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRxModalMemberId(m.id)}
                        className="py-2 px-3 rounded-xl bg-[#E6F7F5] hover:bg-[#D1F2EE] dark:bg-[#0D9488]/15 dark:hover:bg-[#0D9488]/25 text-[#0D9488] dark:text-[#2DD4BF] font-semibold text-xs flex items-center gap-1.5 active:scale-[0.98] transition-all cursor-pointer"
                        title={`Export prescription for ${m.name}`}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Export Rx</span>
                      </button>
                    </div>

                    {/* Per-member secondary actions */}
                    <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => navigate(`/add-reading?memberId=${m.id}`)}
                        className="py-2.5 px-2.5 rounded-xl bg-[#FFF3ED] dark:bg-[#FF6B2B]/15 text-[#EA580C] dark:text-[#FB923C] hover:bg-[#FFE6D8] dark:hover:bg-[#FF6B2B]/25 text-center cursor-pointer transition-colors"
                      >
                        + Add Reading
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate(`/track?memberId=${m.id}`)}
                        className="py-2.5 px-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC] hover:bg-slate-200/80 dark:hover:bg-[#262629] text-center cursor-pointer transition-colors"
                      >
                        View History
                      </button>

                      {!m.hasLogin ? (
                        <button
                          type="button"
                          onClick={() => {
                            setMemberToCreateLogin(m);
                            setLoginEmail(`${m.name.toLowerCase().replace(/\s+/g, '')}@family.com`);
                          }}
                          className="py-2.5 px-2.5 rounded-xl bg-[#E6F7F5] dark:bg-[#0D9488]/15 text-[#0D9488] dark:text-[#2DD4BF] hover:bg-[#D1F2EE] text-center cursor-pointer transition-colors"
                        >
                          Create Login
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setMemberToResetPass(m)}
                          className="py-2.5 px-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC] hover:bg-slate-200/80 dark:hover:bg-[#262629] text-center cursor-pointer transition-colors"
                        >
                          Reset Password
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setMemberToDelete(m)}
                        className="py-2.5 px-2.5 rounded-xl bg-[#FEE2E2] dark:bg-[#EF4444]/15 text-[#B91C1C] dark:text-[#FCA5A5] hover:bg-[#FECACA] dark:hover:bg-[#EF4444]/25 text-center cursor-pointer transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ADD MEMBER MODAL (Manager only) */}
        {isManager && showAddModal && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
            <div className="card-apple p-6 max-w-sm w-full relative shadow-2xl">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="absolute top-4 right-4 p-1.5 rounded-full text-[#64748B] hover:bg-[#F2F2F7] dark:hover:bg-[#242426] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>

              <h4 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading mb-1">
                Add Family Member
              </h4>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mb-4">
                Add elders or kids even if they don&apos;t have a phone.
              </p>

              {formError && (
                <div className="p-2.5 mb-3 bg-[#FEE2E2] dark:bg-[#EF4444]/20 text-[#B91C1C] dark:text-[#FCA5A5] text-xs font-semibold rounded-xl">
                  {formError}
                </div>
              )}

              <form onSubmit={handleAddMemberSubmit} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Full Name (e.g. Papa / Devender)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-3.5 text-sm font-medium focus:border-[#0D9488] focus:bg-white dark:focus:bg-[#141414]"
                />
                <input
                  type="text"
                  placeholder="Relation (Father, Mother, Grandmother)"
                  value={newRelation}
                  onChange={(e) => setNewRelation(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-3.5 text-sm font-medium focus:border-[#0D9488] focus:bg-white dark:focus:bg-[#141414]"
                />
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { value: 'male', label: language === 'hi' ? 'पुरुष' : 'Male' },
                      { value: 'female', label: language === 'hi' ? 'महिला' : 'Female' },
                      { value: 'other', label: language === 'hi' ? 'अन्य' : 'Other' },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.value}
                      type="button"
                      onClick={() => setNewGender((prev) => (prev === g.value ? '' : g.value))}
                      className={`h-10 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        newGender === g.value
                          ? 'bg-[#0D9488] text-white border-[#0D9488]'
                          : 'bg-[#F8FAFC] dark:bg-[#141414] text-[#64748B] dark:text-[#A1A1AA] border-slate-900/[0.12] dark:border-[#2C2C2E]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="date"
                    value={newDob}
                    onChange={(e) => setNewDob(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-2.5 text-xs font-medium focus:border-[#0D9488]"
                  />
                  <input
                    type="number"
                    placeholder="Height (cm)"
                    value={newHeight}
                    onChange={(e) => setNewHeight(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-3 text-xs font-medium tabular-nums focus:border-[#0D9488]"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={addingMember}
                    className="w-full h-12 rounded-xl bg-[#FF6B2B] hover:bg-[#EA580C] text-white font-semibold text-sm cursor-pointer active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    {addingMember ? 'Saving...' : 'Save Member'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DELETE MODAL */}
        {memberToDelete && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
            <div className="card-apple p-6 max-w-sm w-full text-center shadow-2xl">
              <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] dark:bg-[#EF4444]/20 text-[#EF4444] flex items-center justify-center mx-auto mb-3">
                <Trash2 className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                Remove {memberToDelete.name}?
              </h4>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-1">
                All measurements recorded for this member will also be deleted.
              </p>
              <div className="mt-5 space-y-2">
                <button
                  type="button"
                  onClick={handleDeleteMember}
                  className="w-full py-3 bg-[#EF4444] hover:bg-[#DC2626] text-white rounded-xl font-semibold text-sm cursor-pointer"
                >
                  Yes, Remove
                </button>
                <button
                  type="button"
                  onClick={() => setMemberToDelete(null)}
                  className="w-full py-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CREATE LOGIN MODAL */}
        {memberToCreateLogin && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
            <div className="card-apple p-6 max-w-sm w-full shadow-2xl">
              <h4 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading mb-1">
                Create Login for {memberToCreateLogin.name}
              </h4>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mb-4">
                They can log in with this email and password.
              </p>
              <div className="space-y-3">
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-3.5 text-sm font-medium focus:border-[#0D9488]"
                />
                <input
                  type="text"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-3.5 text-sm font-medium focus:border-[#0D9488]"
                />
                <div className="pt-2 space-y-2">
                  <button
                    type="button"
                    onClick={handleCreateLogin}
                    className="w-full py-3 bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-xl font-semibold text-sm cursor-pointer"
                  >
                    Confirm & Create Login
                  </button>
                  <button
                    type="button"
                    onClick={() => setMemberToCreateLogin(null)}
                    className="w-full py-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC] text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* RESET PASSWORD MODAL */}
        {memberToResetPass && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
            <div className="card-apple p-6 max-w-sm w-full shadow-2xl">
              <h4 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading mb-3">
                Reset Password
              </h4>
              <input
                type="text"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-11 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-3.5 text-sm font-medium mb-4 focus:border-[#0D9488]"
              />
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleResetPassword}
                  className="w-full py-3 bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-xl font-semibold text-sm cursor-pointer"
                >
                  Save New Password
                </button>
                <button
                  type="button"
                  onClick={() => setMemberToResetPass(null)}
                  className="w-full py-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MEMBER HEALTH REGISTER SLIDE-OVER DRAWER (Manager for any member, or Normal Member for self only) */}
        <MemberRegisterDrawer
          member={selectedMember}
          onClose={() => setSelectedMemberId(null)}
          onOpenAddMedicine={(id) => setMedModalMemberId(id)}
          onOpenExportRx={(id) => setRxModalMemberId(id)}
          onOpenCreateLogin={(m) => {
            setMemberToCreateLogin(m);
            setLoginEmail(`${m.name.toLowerCase().replace(/\s+/g, '')}@family.com`);
          }}
          onOpenResetPassword={(m) => setMemberToResetPass(m)}
          onOpenDeleteMember={(m) => setMemberToDelete(m)}
          onDataChanged={() => {
            loadFamilyHealthSnapshot();
          }}
          refreshSignal={drawerRefreshSignal}
          hideManagerControls={!isManager}
        />

        {/* PRIVACY-SAFE MEMBER OVERVIEW SLIDE-OVER DRAWER (Normal member clicking another relative) */}
        {!isManager && (
          <MemberOverviewDrawer
            member={selectedOverviewMember}
            onClose={() => setSelectedOverviewMember(null)}
          />
        )}

        {medModalMemberId && (
          <AddMedicineModal
            isOpen={true}
            initialMemberId={medModalMemberId}
            onClose={() => setMedModalMemberId(null)}
            onSuccess={() => {
              setActionSuccessMsg('Medicine prescribed and recorded successfully!');
              setTimeout(() => setActionSuccessMsg(''), 4000);
              loadFamilyHealthSnapshot();
              setDrawerRefreshSignal((s) => s + 1);
            }}
          />
        )}

        {rxModalMemberId && (
          <ExportPrescriptionModal
            isOpen={true}
            memberId={rxModalMemberId}
            onClose={() => setRxModalMemberId(null)}
            onOpenAddMedicine={(id) => {
              setRxModalMemberId(null);
              setMedModalMemberId(id);
            }}
          />
        )}
      </main>
    </div>
  );
};
