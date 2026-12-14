import {
  Calendar,
  Clock,
  FileText,
  LogOut,
  Phone,
  Pill,
  Plus,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AddMedicineModal } from '../components/AddMedicineModal';
import { ExportPrescriptionModal } from '../components/ExportPrescriptionModal';
import { MemberAvatar } from '../components/MemberAvatar';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { StatusChip } from '../components/StatusCard';
import { TopHeader } from '../components/TopHeader';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import * as api from '../services/apiClient';
import { Appointment, Medicine, Reading } from '../types';
import { bmiInfo } from '../utils/healthRules';

export const MemberProfile: React.FC = () => {
  const navigate = useNavigate();
  const { id: routeMemberId } = useParams<{ id?: string }>();
  const { user, members, logout, refreshMembers } = useAuth();
  const { textSize, setTextSize, language, setLanguage } = usePreferences();

  const member =
    (routeMemberId ? members.find((m) => m.id === routeMemberId) : null) ||
    members.find((m) => m.id === user?.memberId) ||
    members[0];
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [weightReadings, setWeightReadings] = useState<Reading[]>([]);
  const [showAddApp, setShowAddApp] = useState(false);
  const [showAddMedModal, setShowAddMedModal] = useState(false);
  const [showExportRxModal, setShowExportRxModal] = useState(false);
  const [docName, setDocName] = useState('');
  const [docSpec, setDocSpec] = useState('');
  const [docClinic, setDocClinic] = useState('');
  const [appDate, setAppDate] = useState('');
  const [appTime, setAppTime] = useState('');

  const [ecName, setEcName] = useState(member?.emergencyContact?.name || '');
  const [ecPhone, setEcPhone] = useState(member?.emergencyContact?.phone || '');
  const [ecSaved, setEcSaved] = useState(false);

  const loadMeds = () => {
    if (member) {
      api.getMedicines(member.id).then((list) => setMedicines(Array.isArray(list) ? list : [])).catch(() => {});
    }
  };

  useEffect(() => {
    if (!member) {
      setAppointments([]);
      setMedicines([]);
      setWeightReadings([]);
      setEcName('');
      setEcPhone('');
      return;
    }

    let cancelled = false;
    setAppointments([]);
    setMedicines([]);
    setWeightReadings([]);
    setEcName(member.emergencyContact?.name || '');
    setEcPhone(member.emergencyContact?.phone || '');

    api
      .getAppointments(member.id)
      .then((list) => {
        if (!cancelled) setAppointments(Array.isArray(list) ? list : []);
      })
      .catch(() => {});

    api
      .getMedicines(member.id)
      .then((list) => {
        if (!cancelled) setMedicines(Array.isArray(list) ? list : []);
      })
      .catch(() => {});

    api
      .getReadings({ memberId: member.id, type: 'weight' })
      .then((list) => {
        if (!cancelled) setWeightReadings(Array.isArray(list) ? list : []);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [member]);

  const latestWeight = weightReadings
    .filter((r) => r.type === 'weight' && typeof r.weightKg === 'number' && r.weightKg > 0)
    .sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime())[0];

  const hasValidHeight = typeof member?.heightCm === 'number' && member.heightCm > 0;
  const bmiData =
    latestWeight?.weightKg && hasValidHeight
      ? bmiInfo(latestWeight.weightKg, member!.heightCm!)
      : null;

  const formattedDob = member?.dob ? String(member.dob).slice(0, 10) : '';
  const profileSubtitleParts = [
    member?.relation || null,
    formattedDob ? `Born ${formattedDob}` : null,
    hasValidHeight ? `Height: ${member!.heightCm} cm` : null,
  ].filter(Boolean);

  const handleSaveContact = async () => {
    if (!member) return;
    await api.updateMember(member.id, {
      emergencyContact: {
        name: ecName.trim(),
        phone: ecPhone.trim(),
        relation: 'Primary Emergency Contact',
      },
    });
    await refreshMembers();
    setEcSaved(true);
    setTimeout(() => setEcSaved(false), 2000);
  };

  const handleAddAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!member || !docName.trim() || !appDate) return;
    await api.addAppointment({
      familyId: member.familyId || user?.familyId || '',
      memberId: member.id,
      doctorName: docName.trim(),
      specialty: docSpec.trim() || 'General Physician',
      clinic: docClinic.trim() || 'City Clinic',
      date: appDate,
      time: appTime || '10:00 AM',
    });
    setDocName('');
    setDocSpec('');
    setDocClinic('');
    setShowAddApp(false);
    const updated = await api.getAppointments(member.id);
    setAppointments(updated);
  };

  const handleDeleteApp = async (id: string) => {
    await api.deleteAppointment(id);
    const updated = await api.getAppointments(member.id);
    setAppointments(updated);
  };

  const handleLogout = () => {
    logout();
    navigate('/welcome', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black pb-28 lg:pb-12 transition-colors">
      <TopHeader />

      <main className="max-w-4xl lg:max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5 text-left">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
            {member?.name} • Personal Health Vault
          </p>
          <h2 className="text-[28px] sm:text-[32px] font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight leading-tight mt-0.5">
            {language === 'hi' ? 'मेरा खाता व सेटिंग्स' : 'My Profile & Settings'}
          </h2>
        </div>

        {/* 1. PROFILE CARD */}
        <div className="card-apple p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <MemberAvatar member={member} size="lg" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xl sm:text-2xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-tight">
                  {member?.name}
                </h3>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF]">
                  {member?.hasLogin ? 'Login Active' : 'No Phone'}
                </span>
              </div>
              {profileSubtitleParts.length > 0 && (
                <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] mt-0.5 tabular-nums">
                  {profileSubtitleParts.join(' • ')}
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#141414] border border-slate-900/[0.07] dark:border-[#222224] flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA]">
                Asian BMI Index
              </p>
              {bmiData ? (
                <p className="text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tabular-nums mt-0.5">
                  {bmiData.bmi}{' '}
                  <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">kg/m²</span>
                </p>
              ) : (
                <>
                  <p className="text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tabular-nums mt-0.5">
                    —
                  </p>
                  <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1">
                    {language === 'hi'
                      ? 'एशियन बीएमआई की गणना के लिए अपनी ऊंचाई जोड़ें और वजन रीडिंग दर्ज करें'
                      : 'Add your height and log a weight reading to calculate Asian BMI'}
                  </p>
                </>
              )}
            </div>
            {bmiData && <StatusChip status={bmiData.status} label={bmiData.statusWord} />}
          </div>

          <div className="mt-4 pt-3.5 border-t border-slate-900/[0.07] dark:border-[#222224]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2">
              Health Conditions
            </p>
            {member?.conditions && member.conditions.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {member.conditions.map((c) => (
                  <span
                    key={c}
                    className="px-3 py-1 rounded-full bg-[#FFF3ED] dark:bg-[#FF6B2B]/15 text-[#EA580C] dark:text-[#FB923C] text-xs font-semibold"
                  >
                    {c}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">
                {language === 'hi' ? 'कोई स्वास्थ्य स्थिति दर्ज नहीं है' : 'No conditions added yet'}
              </p>
            )}
          </div>
        </div>

        {/* 2. EMERGENCY CONTACT */}
        <div className="card-apple p-5 sm:p-6 border-[#EF4444]/25 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-[#EF4444]">
              <div className="w-9 h-9 rounded-xl bg-[#FEE2E2] dark:bg-[#EF4444]/20 flex items-center justify-center">
                <Phone className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold font-heading text-[#0E1B2C] dark:text-[#F8FAFC]">
                Emergency Contact
              </h3>
            </div>
            {ecSaved && (
              <span className="text-xs font-semibold text-[#047857] dark:text-[#6EE7B7] bg-[#DCFCE7] dark:bg-[#10B981]/20 px-2.5 py-1 rounded-full">
                Saved!
              </span>
            )}
          </div>

          <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
            This person is called when you or an elder taps the Emergency SOS button.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1">
                Name
              </label>
              <input
                type="text"
                value={ecName}
                onChange={(e) => setEcName(e.target.value)}
                placeholder="e.g. Son, Daughter, or Family Doctor"
                className="w-full h-11 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] dark:placeholder:text-[#52525B] px-3.5 text-sm font-medium focus:border-[#0D9488]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1">
                Phone
              </label>
              <input
                type="tel"
                value={ecPhone}
                onChange={(e) => setEcPhone(e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className="w-full h-11 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] dark:placeholder:text-[#52525B] px-3.5 text-sm font-mono tabular-nums focus:border-[#0D9488]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleSaveContact}
              className="h-10 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold cursor-pointer active:scale-[0.98] transition-all"
            >
              Save Contact
            </button>
            <a
              href={`tel:${ecPhone.replace(/\s+/g, '')}`}
              className="h-10 px-4 rounded-xl bg-[#FEE2E2] dark:bg-[#EF4444]/15 text-[#B91C1C] dark:text-[#FCA5A5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Test Dial</span>
            </a>
          </div>
        </div>

        {/* 2.5 MEDICINES & PRESCRIPTION CARD */}
        <div className="card-apple p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-900/[0.07] dark:border-[#222224]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center">
                <Pill className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                  {language === 'hi' ? 'दवाइयां व प्रिस्क्रिप्शन' : 'Medications & Prescriptions'}
                </h3>
                <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">
                  {medicines.length} {medicines.length === 1 ? 'medicine' : 'medicines'} prescribed for {member?.name}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShowAddMedModal(true)}
                className="h-9 px-3.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-semibold text-xs flex items-center gap-1.5 shadow-2xs active:scale-[0.98] transition-all cursor-pointer"
              >
                <Pill className="w-3.5 h-3.5" />
                <span>+ Add Medicine</span>
              </button>

              <button
                type="button"
                onClick={() => setShowExportRxModal(true)}
                className="h-9 px-3.5 rounded-xl bg-[#E6F7F5] hover:bg-[#D1F2EE] dark:bg-[#0D9488]/15 text-[#0D9488] dark:text-[#2DD4BF] font-semibold text-xs flex items-center gap-1.5 active:scale-[0.98] transition-all cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Export Prescription (Rx)</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-900/[0.06] dark:divide-[#222224]">
            {medicines.length === 0 ? (
              <div className="text-center py-6 border border-dashed border-slate-900/[0.1] dark:border-[#2C2C2E] rounded-2xl">
                <Pill className="w-7 h-7 text-[#94A3B8] mx-auto mb-1.5" />
                <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">
                  {language === 'hi' ? 'अभी तक कोई दवाई नहीं जोड़ी गई है' : 'No medicines added yet'}
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddMedModal(true)}
                  className="mt-2 text-xs font-semibold text-[#0D9488] dark:text-[#14B8A6] hover:underline cursor-pointer"
                >
                  + Add Medicine
                </button>
              </div>
            ) : (
              medicines.map((med) => (
                <div
                  key={med.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold text-[#0E1B2C] dark:text-[#F8FAFC]">{med.name}</h4>
                      <span className="text-xs font-semibold text-[#FF6B2B]">({med.dose})</span>
                      {med.condition && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#64748B] dark:text-[#A1A1AA]">
                          {med.condition}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1 flex items-center gap-1.5 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#14B8A6]" />
                      <span>
                        {med.times.join(', ')} • {med.instructions || 'With water'}
                      </span>
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 3. DOCTOR APPOINTMENTS LIST */}
        <div className="card-apple p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#E6F7F5] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center">
                <Calendar className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                Doctor Appointments
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowAddApp(true)}
              className="h-9 px-3 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] hover:bg-[#E6F7F5] dark:hover:bg-[#0D9488]/20 text-[#0E1B2C] dark:text-[#F8FAFC] text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {appointments.length === 0 ? (
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] py-2">No upcoming visits scheduled.</p>
            ) : (
              appointments.map((app) => (
                <div
                  key={app.id}
                  className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#141414] border border-slate-900/[0.07] dark:border-[#222224] flex items-start justify-between gap-2"
                >
                  <div>
                    <h4 className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">{app.doctorName}</h4>
                    <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
                      {app.specialty} • {app.clinic}
                    </p>
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1 flex items-center gap-1.5 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#14B8A6]" />
                      <span>
                        {app.date} at {app.time}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteApp(app.id)}
                    className="p-1.5 text-[#EF4444] hover:bg-[#FEE2E2] dark:hover:bg-[#EF4444]/15 rounded-lg cursor-pointer"
                    aria-label="Delete appointment"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Add Appointment Modal */}
        {showAddApp && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
            <div className="card-apple p-6 max-w-sm w-full shadow-2xl">
              <h4 className="text-xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading mb-4">
                Add Appointment
              </h4>
              <form onSubmit={handleAddAppointment} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Doctor Name (e.g. Dr. Verma)"
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-3.5 text-sm font-medium focus:border-[#0D9488]"
                />
                <input
                  type="text"
                  placeholder="Specialty (Cardiologist, Physician)"
                  value={docSpec}
                  onChange={(e) => setDocSpec(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-3.5 text-sm font-medium focus:border-[#0D9488]"
                />
                <input
                  type="text"
                  placeholder="Hospital / Clinic"
                  value={docClinic}
                  onChange={(e) => setDocClinic(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-3.5 text-sm font-medium focus:border-[#0D9488]"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="date"
                    required
                    value={appDate}
                    onChange={(e) => setAppDate(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-2.5 text-xs font-medium focus:border-[#0D9488]"
                  />
                  <input
                    type="time"
                    value={appTime}
                    onChange={(e) => setAppTime(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-900/[0.12] dark:border-[#2C2C2E] bg-[#F8FAFC] dark:bg-[#141414] text-[#0E1B2C] dark:text-[#F8FAFC] px-2.5 text-xs font-medium focus:border-[#0D9488]"
                  />
                </div>
                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-xl font-semibold text-sm cursor-pointer shadow-xs"
                  >
                    Save Visit
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddApp(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-xs font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 4. PREFERENCES (Text Size & Language) */}
        <div className="card-apple p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
            Display & Language
          </h3>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2">
              Elder Text Size
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#F2F2F7] dark:bg-[#141414]">
              {(['A', 'A+', 'A++'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setTextSize(sz)}
                  className={`py-2.5 rounded-xl font-heading font-bold text-center transition-all cursor-pointer ${
                    textSize === sz
                      ? 'bg-[#0D9488] text-white shadow-xs'
                      : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2">
              App Language
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F2F2F7] dark:bg-[#141414]">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`py-2.5 rounded-xl font-semibold text-xs transition-all cursor-pointer ${
                  language === 'en'
                    ? 'bg-[#0D9488] text-white shadow-xs'
                    : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`py-2.5 rounded-xl font-semibold text-xs transition-all cursor-pointer ${
                  language === 'hi'
                    ? 'bg-[#0D9488] text-white shadow-xs'
                    : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                }`}
              >
                हिंदी (Hindi)
              </button>
            </div>
          </div>
        </div>

        {/* 5. PWA INSTALL */}
        <div className="card-apple p-5 sm:p-6">
          <h4 className="text-base font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading mb-1">
            Install on Android / iPhone
          </h4>
          <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mb-3">
            Add pehleCURE icon to your home screen for rapid 1-tap elder access.
          </p>
          <PWAInstallButton />
        </div>

        {/* 6. LOG OUT */}
        <div className="pt-1">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[52px] rounded-2xl bg-[#FEE2E2] hover:bg-[#FECACA] dark:bg-[#EF4444]/15 dark:hover:bg-[#EF4444]/25 text-[#B91C1C] dark:text-[#FCA5A5] font-heading font-bold text-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>Log out of pehleCURE</span>
          </button>
        </div>

        <p className="text-center text-xs text-[#94A3B8] italic pt-1">
          For tracking only. Not medical advice.
        </p>
      </main>

      <AddMedicineModal
        isOpen={showAddMedModal}
        initialMemberId={member?.id}
        onClose={() => setShowAddMedModal(false)}
        onSuccess={loadMeds}
      />

      <ExportPrescriptionModal
        isOpen={showExportRxModal}
        memberId={member?.id}
        onClose={() => setShowExportRxModal(false)}
        onOpenAddMedicine={() => {
          setShowExportRxModal(false);
          setShowAddMedModal(true);
        }}
      />
    </div>
  );
};
