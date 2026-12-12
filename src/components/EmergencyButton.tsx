import { Check, ChevronRight, Edit3, Phone, PhoneCall, Plus, Save, Users, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import * as api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useBackDismiss } from '../utils/backNavigation';

interface EmergencyButtonProps {
  variant?: 'compact' | 'sidebar' | 'card';
  collapsed?: boolean;
}

export const EmergencyButton: React.FC<EmergencyButtonProps> = ({
  variant = 'compact',
  collapsed = false,
}) => {
  const { currentMember, members, family, refreshMembers } = useAuth();
  const { language } = usePreferences();
  const [showConfirm, setShowConfirm] = useState(false);
  useBackDismiss(showConfirm, () => setShowConfirm(false));
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [customName, setCustomName] = useState('');
  const [customPhone, setCustomPhone] = useState('');
  const [customRelation, setCustomRelation] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Clear any legacy dummy test numbers from previous storage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('meditree_active_emergency_contact');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (
          parsed?.phone === '+91 98765 43210' ||
          parsed?.phone === '+919876543210' ||
          parsed?.phone?.includes('98765 43210') ||
          parsed?.phone === '+91 98111 22334' ||
          parsed?.phone === '+91 98222 33445' ||
          parsed?.phone === '+91 98333 44556'
        ) {
          localStorage.removeItem('meditree_active_emergency_contact');
        }
      }
    } catch {}
  }, []);

  // 1. Locate the Family Manager member (by managerUid or fallback to m1/first member)
  const managerMember =
    members.find(
      (m) =>
        (family?.managerUid && (m.userUid === family.managerUid || m.userId === family.managerUid)) ||
        m.id === 'm1' ||
        m.relation.toLowerCase().includes('manager')
    ) || members[0];

  // 2. Build list of family members with their actual saved phone numbers (no dummy fixed numbers)
  const familyContacts = members.map((m) => {
    const isMgr = m.id === managerMember?.id;
    const realPhone = m.emergencyContact?.phone?.trim() || '';

    return {
      id: m.id,
      name: isMgr ? `${m.name} (Family Manager)` : m.name,
      phone: realPhone,
      relation: isMgr ? 'Family Manager' : m.relation || 'Family Member',
      isManager: isMgr,
    };
  });

  // 3. Active contact state (fetches from manager, or saved selection, or blank)
  const [contact, setContact] = useState<{
    id?: string;
    name: string;
    phone: string;
    relation: string;
  }>(() => {
    try {
      const saved = localStorage.getItem('meditree_active_emergency_contact');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.name && parsed?.phone && !parsed.phone.includes('98765 43210')) {
          return parsed;
        }
      }
    } catch {}

    if (managerMember) {
      return {
        id: managerMember.id,
        name: `${managerMember.name} (Family Manager)`,
        phone: managerMember.emergencyContact?.phone?.trim() || '',
        relation: 'Family Manager',
      };
    }

    return {
      name: 'Family Manager',
      phone: '',
      relation: 'Family Manager',
    };
  });

  // Keep contact in sync with latest manager / member data from backend & Settings modal
  useEffect(() => {
    const syncFromStorageOrMembers = () => {
      try {
        const saved = localStorage.getItem('meditree_active_emergency_contact');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.name && !parsed?.phone?.includes('98765 43210')) {
            const matched = members.find((m) => m.id === parsed.id);
            if (matched && matched.emergencyContact?.phone) {
              setContact({
                id: matched.id,
                name:
                  matched.emergencyContact.name ||
                  (matched.id === managerMember?.id
                    ? `${matched.name} (Family Manager)`
                    : matched.name),
                phone: matched.emergencyContact.phone.trim(),
                relation:
                  matched.emergencyContact.relation ||
                  (matched.id === managerMember?.id
                    ? 'Family Manager'
                    : matched.relation || 'Family Member'),
              });
              return;
            }
            setContact(parsed);
            return;
          }
        }
      } catch {}

      if (managerMember) {
        setContact({
          id: managerMember.id,
          name:
            managerMember.emergencyContact?.name ||
            `${managerMember.name} (Family Manager)`,
          phone: managerMember.emergencyContact?.phone?.trim() || '',
          relation: managerMember.emergencyContact?.relation || 'Family Manager',
        });
      }
    };

    syncFromStorageOrMembers();
    window.addEventListener('emergency-contact-updated', syncFromStorageOrMembers);
    return () => {
      window.removeEventListener('emergency-contact-updated', syncFromStorageOrMembers);
    };
  }, [managerMember, members]);

  useEffect(() => {
    setPhoneInput(contact.phone || '');
    if (!contact.phone) {
      setIsEditingPhone(true);
    } else {
      setIsEditingPhone(false);
    }
  }, [contact.id, showConfirm]);

  const handleSelectContact = (c: {
    id?: string;
    name: string;
    phone: string;
    relation: string;
  }) => {
    setContact(c);
    setPhoneInput(c.phone || '');
    if (!c.phone) {
      setIsEditingPhone(true);
    } else {
      setIsEditingPhone(false);
    }
    try {
      localStorage.setItem('meditree_active_emergency_contact', JSON.stringify(c));
    } catch (e) {
      console.error(e);
    }
  };

  const handleSavePhone = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanPhone = phoneInput.trim();
    const updated = {
      ...contact,
      phone: cleanPhone,
    };
    setContact(updated);
    setIsEditingPhone(false);

    try {
      localStorage.setItem('meditree_active_emergency_contact', JSON.stringify(updated));

      const targetMemberId = contact.id || managerMember?.id || currentMember?.id;
      if (targetMemberId) {
        await api.updateMember(targetMemberId, {
          emergencyContact: {
            name: contact.name,
            phone: cleanPhone,
            relation: contact.relation,
          },
        });
        await refreshMembers();
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err) {
      console.error('Failed to save emergency phone', err);
    }
  };

  const handleSaveCustomContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const newContact = {
      name: customName.trim(),
      phone: customPhone.trim(),
      relation: customRelation.trim() || (language === 'hi' ? 'कस्टम संपर्क' : 'Custom Contact'),
    };
    handleSelectContact(newContact);
    setShowCustomForm(false);
    if (newContact.phone) {
      try {
        localStorage.setItem('meditree_active_emergency_contact', JSON.stringify(newContact));
      } catch {}
    }
  };

  return (
    <>
      {variant === 'sidebar' ? (
        collapsed ? (
          <button
            type="button"
            onClick={() => setShowConfirm(true)}
            title={
              language === 'hi'
                ? `आपातकालीन SOS • ${contact.name.split(' (')[0]}`
                : `Emergency SOS • ${contact.name.split(' (')[0]}`
            }
            aria-label="Emergency SOS"
            className="w-11 h-11 mx-auto rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/60 border border-red-200/80 dark:border-red-900/60 text-red-600 dark:text-red-400 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
          >
            <PhoneCall className="w-[18px] h-[18px]" strokeWidth={2.1} />
          </button>
        ) : (
          <div className="w-full">
            <button
              type="button"
              onClick={() => setShowConfirm(true)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#FEE2E2] hover:bg-[#FECACA] dark:bg-red-500/15 dark:hover:bg-red-500/20 text-[#B91C1C] dark:text-red-300 border border-[#EF4444]/20 dark:border-red-500/30 flex items-center justify-center gap-2 text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer"
              aria-label="Call emergency contact"
            >
              <PhoneCall className="w-4 h-4 text-[#EF4444] shrink-0" strokeWidth={2} />
              <span className="whitespace-nowrap">
                {language === 'hi' ? 'आपातकालीन SOS' : 'Emergency SOS'}
              </span>
            </button>
            <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] text-center truncate mt-1.5 px-1">
              {contact.name.split(' (')[0]}
            </p>
          </div>
        )
      ) : variant === 'card' ? (
        <div className="w-full rounded-[20px] bg-red-50/90 dark:bg-red-950/35 border border-red-200/90 dark:border-red-500/30 p-3.5 flex items-center justify-between gap-3 shadow-2xs">
          <button
            type="button"
            onClick={() => setShowConfirm(true)}
            className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
            aria-label="Open Emergency SOS"
          >
            <div className="w-11 h-11 rounded-2xl bg-[#EF4444] text-white flex items-center justify-center shadow-sm shadow-red-500/25 shrink-0">
              <PhoneCall className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[#991B1B] dark:text-red-200 font-heading truncate">
                {language === 'hi'
                  ? `आपातकालीन SOS • ${contact.name.split(' (')[0]}`
                  : `Emergency SOS • Call ${contact.name.split(' (')[0]}`}
              </p>
              <p className="text-xs font-semibold text-[#B91C1C]/80 dark:text-red-300/80 tabular-nums truncate mt-0.5">
                {contact.phone
                  ? contact.phone
                  : language === 'hi'
                  ? 'आपातकालीन नंबर जोड़ने के लिए टैप करें'
                  : 'Tap to add emergency phone number'}
              </p>
            </div>
          </button>
          {contact.phone ? (
            <a
              href={`tel:${contact.phone.replace(/\s+/g, '')}`}
              className="px-3 py-2 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold shrink-0 active:scale-95 transition-transform"
              aria-label={`Call ${contact.name}`}
            >
              {language === 'hi' ? 'कॉल' : 'Call'}
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setShowConfirm(true)}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#B91C1C] dark:text-red-300 shrink-0 cursor-pointer"
              aria-label="Configure emergency contact"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowConfirm(true)}
          className="px-2.5 sm:px-3 py-1.5 rounded-full bg-[#EF4444] hover:bg-[#DC2626] text-white flex items-center gap-1.5 text-xs font-semibold transition-all active:scale-95 cursor-pointer shadow-xs shrink-0"
          aria-label="Call emergency contact"
        >
          <PhoneCall className="w-3.5 h-3.5" strokeWidth={2.2} />
          <span className="hidden sm:inline">{language === 'hi' ? 'आपातकालीन SOS' : 'SOS'}</span>
          <span className="sm:hidden">SOS</span>
        </button>
      )}

      {/* Emergency Dialing Sheet / Modal (Portaled to document.body to escape sticky backdrop-blur headers) */}
      {showConfirm &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={language === 'hi' ? 'आपातकालीन संपर्क' : 'Emergency Contact'}
            onClick={() => setShowConfirm(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="card-apple p-5 sm:p-6 bg-white dark:bg-[#0D0D0D] max-w-sm sm:max-w-md w-full text-center border border-[#EF4444]/25 dark:border-red-500/30 shadow-2xl relative max-h-[85dvh] overflow-y-auto overscroll-contain animate-in zoom-in-95 duration-150"
            >
            <button
              type="button"
              onClick={() => setShowConfirm(false)}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              aria-label="Close"
            >
              <X className="w-4.5 h-4.5" />
            </button>

            <div className="w-14 h-14 rounded-2xl bg-[#FEE2E2] dark:bg-red-500/15 text-[#EF4444] flex items-center justify-center mx-auto mb-3">
              <PhoneCall className="w-7 h-7" strokeWidth={2} />
            </div>

            <h3 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
              {language === 'hi' ? 'आपातकालीन संपर्क' : 'Emergency Contact'}
            </h3>

            <p className="text-sm text-[#64748B] dark:text-[#A1A1AA] mt-1">
              {language === 'hi' ? 'सीधे फोन मिलाने के लिए नीचे टैप करें:' : 'Tap below to dial immediate family help:'}
            </p>

            {/* Active Contact Card */}
            <div className="my-4 p-4 rounded-2xl bg-[#F2F2F7] dark:bg-[#141414] border border-slate-900/[0.06] dark:border-[#222224] text-left">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#A1A1AA]">
                  Primary Contact
                </p>
                <button
                  type="button"
                  onClick={() => setIsEditingPhone(!isEditingPhone)}
                  className="text-xs font-semibold text-[#0D9488] dark:text-[#14B8A6] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {isEditingPhone
                    ? language === 'hi' ? 'छुपाएं' : 'Hide'
                    : contact.phone
                    ? language === 'hi' ? 'नंबर बदलें' : 'Edit Number'
                    : language === 'hi' ? '+ नंबर दर्ज करें' : '+ Enter Number'}
                </button>
              </div>

              <p className="text-lg font-bold text-[#0E1B2C] dark:text-[#F8FAFC] mt-1">{contact.name}</p>

              <p className="text-base font-bold text-[#EF4444] tabular-nums mt-0.5">
                {contact.phone ? (
                  contact.phone
                ) : (
                  <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] italic">
                    {language === 'hi' ? '— खाली (SOS नंबर नीचे दर्ज करें) —' : '— Blank (Enter SOS number below) —'}
                  </span>
                )}
              </p>

              {isEditingPhone && (
                <form onSubmit={handleSavePhone} className="mt-3 pt-3 border-t border-slate-900/[0.07] dark:border-[#222224]">
                  <label className="block text-xs font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] mb-1.5">
                    {language === 'hi'
                      ? `${contact.name} का SOS फ़ोन नंबर दर्ज करें:`
                      : `Enter SOS phone number for ${contact.name}:`}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="tel"
                      placeholder={language === 'hi' ? 'उदा. +91 98765 00000' : 'e.g. +91 98765 00000'}
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#0D0D0D] border border-slate-900/10 dark:border-[#222224] text-xs tabular-nums font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] focus:outline-hidden focus:border-[#0D9488]"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-semibold shadow-xs cursor-pointer active:scale-95 flex items-center gap-1 shrink-0"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{language === 'hi' ? 'सेव' : 'Save'}</span>
                    </button>
                  </div>
                  {saveSuccess && (
                    <p className="text-xs text-[#047857] dark:text-emerald-400 font-semibold mt-1.5">
                      {language === 'hi' ? '✓ फ़ोन नंबर सफलतापूर्वक सेव हो गया' : '✓ SOS phone saved successfully'}
                    </p>
                  )}
                </form>
              )}
            </div>

            {/* Contact Switcher */}
            <div className="mb-4 text-left">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#A1A1AA] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#14B8A6]" />
                  {language === 'hi' ? 'सदस्य का SOS चुनें या नंबर दर्ज करें:' : 'Select Member or Enter SOS:'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowCustomForm(!showCustomForm)}
                  className="text-xs font-semibold text-[#0D9488] dark:text-[#14B8A6] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showCustomForm
                    ? language === 'hi' ? 'सूची देखें' : 'View List'
                    : language === 'hi' ? '+ अन्य नंबर' : '+ Other Number'}
                </button>
              </div>

              {showCustomForm ? (
                <form
                  onSubmit={handleSaveCustomContact}
                  className="p-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#141414] border border-slate-900/[0.06] dark:border-[#222224] space-y-2.5 mb-3"
                >
                  <p className="text-xs font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]">
                    {language === 'hi' ? 'कस्टम आपातकालीन नंबर जोड़ें:' : 'Enter Custom Emergency Number:'}
                  </p>
                  <input
                    type="text"
                    required
                    placeholder={language === 'hi' ? 'संपर्क का नाम (उदा. डॉ. वर्मा / एम्बुलेंस)' : 'Contact Name (e.g. Dr. Verma / Ambulance)'}
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0D0D0D] border border-slate-900/10 dark:border-[#222224] text-xs font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]"
                  />
                  <input
                    type="tel"
                    placeholder={language === 'hi' ? 'फोन नंबर (खाली छोड़ सकते हैं या दर्ज करें)' : 'Phone Number (Optional or enter)'}
                    value={customPhone}
                    onChange={(e) => setCustomPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0D0D0D] border border-slate-900/10 dark:border-[#222224] text-xs tabular-nums font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]"
                  />
                  <div className="flex gap-2 pt-1">
                    <button
                      type="submit"
                      className="flex-1 py-2 rounded-xl bg-[#EF4444] text-white text-xs font-semibold hover:bg-[#DC2626] active:scale-98 cursor-pointer"
                    >
                      {language === 'hi' ? 'यह नंबर सेट करें' : 'Set as Active Contact'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCustomForm(false)}
                      className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#1A1A1C] text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA] cursor-pointer"
                    >
                      {language === 'hi' ? 'रद्द करें' : 'Cancel'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {familyContacts.map((m) => {
                    const isSelected = contact.id === m.id || (contact.name.includes(m.name) && !contact.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectContact(m)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 active:scale-[0.98] ${
                          isSelected
                            ? 'bg-[#FEE2E2]/70 dark:bg-red-500/15 border-[#EF4444] dark:border-red-500/60'
                            : 'bg-white dark:bg-[#141414] border-slate-900/[0.08] dark:border-[#222224] hover:border-slate-900/20 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-[#0E1B2C] dark:text-[#F8FAFC] truncate">
                              {m.name}
                            </span>
                            {m.isManager && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#E6F7F5] dark:bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#14B8A6] font-semibold shrink-0">
                                Manager
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] tabular-nums font-medium text-[#64748B] dark:text-[#A1A1AA] mt-0.5 truncate">
                            {m.phone ? m.phone : (
                              <span className="italic text-[#B45309] dark:text-amber-400">
                                {language === 'hi' ? 'खाली (दर्ज करें)' : 'Blank (Enter SOS)'}
                              </span>
                            )}
                          </p>
                        </div>
                        {isSelected && (
                          <div className="w-5 h-5 rounded-full bg-[#EF4444] text-white flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3" strokeWidth={2.5} />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              {contact.phone ? (
                <a
                  href={`tel:${contact.phone.replace(/[\s()-]/g, '')}`}
                  className="w-full min-h-[52px] rounded-[14px] bg-[#EF4444] hover:bg-[#DC2626] text-white text-base font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all"
                >
                  <Phone className="w-5 h-5" />
                  <span>{language === 'hi' ? 'अभी कॉल करें' : 'Call Emergency Now'}</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsEditingPhone(true)}
                  className="w-full min-h-[52px] rounded-[14px] bg-[#FF6B2B] hover:bg-[#EA580C] text-white text-base font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Edit3 className="w-5 h-5" />
                  <span>{language === 'hi' ? 'कॉल के लिए SOS नंबर दर्ज करें' : 'Enter SOS Number to Call'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                className="w-full py-2 text-sm font-semibold text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white cursor-pointer"
              >
                {language === 'hi' ? 'बंद करें' : 'Dismiss'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
