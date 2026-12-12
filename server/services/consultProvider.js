const crypto = require('crypto');
const mongoose = require('mongoose');
const Doctor = require('../models/Doctor');

const TEST_CONSULT_EMAIL = 'rakesh@sharma.in';

const SAMPLE_TEST_DOCTORS = [
  {
    id: 'doc_anjali_mehta',
    externalDoctorId: 'ext_doc_anjali_mehta',
    sourceSystem: 'test_sandbox',
    name: 'Dr. Anjali Mehta',
    specialty: 'General Physician',
    qualification: 'MD, Internal Medicine',
    nmcRegistrationNo: 'NMC-UP-48219',
    hospitalAffiliation: 'Medanta Family Care Clinic, Lucknow',
    bio: 'Specializes in preventive chronic care, hypertension titration, senior wellness reviews, and safe Jan Aushadhi generic substitutions.',
    experienceYears: 14,
    languages: ['English', 'Hindi'],
    rating: 4.9,
    consultCount: 1420,
    feeInr: 299,
    isOnlineNow: true,
    nextSlotLabel: 'Today, 5:15 PM (In 20 mins)',
    availableSlots: [
      { slotId: 'anjali_1', label: 'Today, 5:15 PM (In 20 mins)', isAvailable: true },
      { slotId: 'anjali_2', label: 'Today, 6:00 PM', isAvailable: true },
      { slotId: 'anjali_3', label: 'Today, 7:15 PM', isAvailable: true },
      { slotId: 'anjali_4', label: 'Tomorrow, 10:00 AM', isAvailable: true },
    ],
    avatarUrl: '',
    isVerified: true,
    active: true,
    gender: 'female',
  },
  {
    id: 'doc_rajesh_nair',
    externalDoctorId: 'ext_doc_rajesh_nair',
    sourceSystem: 'test_sandbox',
    name: 'Dr. Rajesh Nair',
    specialty: 'Diabetologist',
    qualification: 'MD, Endocrinology & Diabetes',
    nmcRegistrationNo: 'NMC-KL-31904',
    hospitalAffiliation: 'Apollo Sugar & Metabolic Centre',
    bio: 'Focuses on Type-2 diabetes reversal plans, fasting & post-meal glucose stabilization, Indian meal adjustments, and insulin/oral dosage optimization.',
    experienceYears: 16,
    languages: ['English', 'Hindi', 'Malayalam'],
    rating: 4.8,
    consultCount: 980,
    feeInr: 349,
    isOnlineNow: true,
    nextSlotLabel: 'Online Now • Instant Queue',
    availableSlots: [
      { slotId: 'rajesh_1', label: 'Online Now • Instant Queue', isAvailable: true },
      { slotId: 'rajesh_2', label: 'Today, 5:45 PM', isAvailable: true },
      { slotId: 'rajesh_3', label: 'Today, 6:30 PM', isAvailable: true },
      { slotId: 'rajesh_4', label: 'Tomorrow, 9:30 AM', isAvailable: true },
    ],
    avatarUrl: '',
    isVerified: true,
    active: true,
    gender: 'male',
  },
  {
    id: 'doc_priya_sharma',
    externalDoctorId: 'ext_doc_priya_sharma',
    sourceSystem: 'test_sandbox',
    name: 'Dr. Priya Sharma',
    specialty: 'Cardiologist',
    qualification: 'DM, Cardiology (AIIMS)',
    nmcRegistrationNo: 'NMC-DL-55102',
    hospitalAffiliation: 'Max Heart & Vascular Institute',
    bio: 'Senior preventive cardiologist managing stubborn blood pressure trends, lipid control, pulse irregularities, and long-term elder heart protection.',
    experienceYears: 12,
    languages: ['English', 'Hindi'],
    rating: 4.9,
    consultCount: 1180,
    feeInr: 499,
    isOnlineNow: false,
    nextSlotLabel: 'Tomorrow, 10:30 AM',
    availableSlots: [
      { slotId: 'priya_1', label: 'Tomorrow, 10:30 AM', isAvailable: true },
      { slotId: 'priya_2', label: 'Tomorrow, 12:00 PM', isAvailable: true },
      { slotId: 'priya_3', label: 'Tomorrow, 4:30 PM', isAvailable: true },
      { slotId: 'priya_4', label: 'Day After, 11:00 AM', isAvailable: true },
    ],
    avatarUrl: '',
    isVerified: true,
    active: true,
    gender: 'female',
  },
];

let secondaryDoctorConn = null;
let SecondaryDoctorModel = null;

function getSecondaryDoctorModel() {
  const uri = (process.env.DOCTOR_DB_URI || '').trim();
  if (!uri) return null;
  if (!SecondaryDoctorModel) {
    secondaryDoctorConn = mongoose.createConnection(uri);
    SecondaryDoctorModel = secondaryDoctorConn.model('Doctor', Doctor.doctorSchema);
  }
  return SecondaryDoctorModel;
}

function isSafeExternalApiUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function normalizeDoctorDoc(doc) {
  return {
    id: String(doc.id || doc._id),
    externalDoctorId: doc.externalDoctorId || String(doc.id || doc._id),
    sourceSystem: doc.sourceSystem || 'local',
    name: doc.name,
    specialty: doc.specialty,
    qualification: doc.qualification,
    nmcRegistrationNo: doc.nmcRegistrationNo || '',
    hospitalAffiliation: doc.hospitalAffiliation || '',
    bio: doc.bio || '',
    gender: doc.gender || 'female',
    experienceYears: doc.experienceYears || 0,
    languages: Array.isArray(doc.languages) ? doc.languages : ['English', 'Hindi'],
    rating: typeof doc.rating === 'number' ? doc.rating : 4.8,
    consultCount: typeof doc.consultCount === 'number' ? doc.consultCount : 0,
    feeInr: typeof doc.feeInr === 'number' ? doc.feeInr : 299,
    isOnlineNow: Boolean(doc.isOnlineNow),
    nextSlotLabel: doc.nextSlotLabel || 'Next available slot',
    availableSlots:
      Array.isArray(doc.availableSlots) && doc.availableSlots.length > 0
        ? doc.availableSlots
        : [{ slotId: 'default_1', label: doc.nextSlotLabel || 'Today, Next Slot', isAvailable: true }],
    avatarUrl: doc.avatarUrl || '',
    isVerified: doc.isVerified !== false,
    active: doc.active !== false,
  };
}

/**
 * Federated Doctor Directory Resolver
 * Priority order:
 * 1. Separate Doctor App HTTP API (`DOCTOR_APP_API_URL` + `DOCTOR_APP_SERVICE_KEY`)
 * 2. Separate Doctor MongoDB database (`DOCTOR_DB_URI`)
 * 3. Local pehleCURE MongoDB `Doctor` collection
 * 4. Strict sandbox fallback ONLY for `rakesh@sharma.in` when 0 real doctors exist
 */
async function listDoctorsForUser(userEmail) {
  const cleanEmail = String(userEmail || '').toLowerCase().trim();

  // Mode 1: External Doctor App Microservice
  const externalApi = (process.env.DOCTOR_APP_API_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.DOCTOR_APP_SERVICE_KEY || '').trim();
  if (externalApi && serviceKey && isSafeExternalApiUrl(externalApi)) {
    try {
      const response = await fetch(`${externalApi}/v1/doctors?active=true&verified=true`, {
        headers: {
          'X-Service-Key': serviceKey,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(5000),
      });
      if (response.ok) {
        const data = await response.json();
        const remoteList = Array.isArray(data?.doctors) ? data.doctors : Array.isArray(data) ? data : [];
        if (remoteList.length > 0) {
          return {
            provider: 'doctor_service_api',
            doctors: remoteList.map((d) => normalizeDoctorDoc({ ...d, sourceSystem: 'doctor_app' })),
            comingSoon: false,
          };
        }
      }
    } catch (err) {
      console.warn('[ConsultProvider] External Doctor App API unavailable, falling back to DB:', err.message);
    }
  }

  // Mode 2: Dedicated Doctor Database (`DOCTOR_DB_URI`)
  const SecondaryDoctor = getSecondaryDoctorModel();
  if (SecondaryDoctor) {
    try {
      const secondaryDocs = await SecondaryDoctor.find({ active: true, isVerified: true })
        .sort({ isOnlineNow: -1, rating: -1 })
        .lean();
      if (secondaryDocs.length > 0) {
        return {
          provider: 'secondary_doctor_db',
          doctors: secondaryDocs.map((d) => normalizeDoctorDoc({ ...d, sourceSystem: 'doctor_app' })),
          comingSoon: false,
        };
      }
    } catch (err) {
      console.warn('[ConsultProvider] Secondary Doctor DB lookup failed:', err.message);
    }
  }

  // Mode 3: Local pehleCURE MongoDB `Doctor` collection
  const localDoctors = await Doctor.find({ active: true, isVerified: true })
    .sort({ isOnlineNow: -1, rating: -1 })
    .lean();

  if (localDoctors.length > 0) {
    return {
      provider: 'local_db',
      doctors: localDoctors.map(normalizeDoctorDoc),
      comingSoon: false,
    };
  }

  // Mode 4: Strict isolated test fixture ONLY for rakesh@sharma.in
  if (cleanEmail === TEST_CONSULT_EMAIL) {
    return {
      provider: 'test_sandbox',
      doctors: SAMPLE_TEST_DOCTORS.map(normalizeDoctorDoc),
      comingSoon: false,
    };
  }

  return {
    provider: 'local_db',
    doctors: [],
    comingSoon: true,
  };
}

async function getDoctorByIdForUser(doctorId, userEmail) {
  const { doctors } = await listDoctorsForUser(userEmail);
  return doctors.find(
    (d) => d.id === doctorId || d.externalDoctorId === doctorId
  ) || null;
}

/**
 * Push a newly created consultation booking to the external Doctor App if configured.
 * Non-blocking and HMAC-signed so the Doctor App can verify authenticity.
 */
async function notifyDoctorAppBooking(consultationDoc) {
  const externalApi = (process.env.DOCTOR_APP_API_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.DOCTOR_APP_SERVICE_KEY || '').trim();
  const webhookSecret = (process.env.DOCTOR_WEBHOOK_SECRET || '').trim();

  if (!externalApi || !serviceKey || !isSafeExternalApiUrl(externalApi)) {
    return { dispatched: false, reason: 'local_mode' };
  }

  const bodyStr = JSON.stringify({
    event: 'consultation.booked',
    consultationCode: consultationDoc.consultationCode,
    externalDoctorId: consultationDoc.externalDoctorId || consultationDoc.doctorId,
    slotId: consultationDoc.slotId,
    slotLabel: consultationDoc.slotLabel,
    meetingRoomCode: consultationDoc.meetingRoomCode,
    autoShareSummary: consultationDoc.autoShareSummary,
    askGenericSwitch: consultationDoc.askGenericSwitch,
    clinicalSnapshot: consultationDoc.autoShareSummary ? consultationDoc.clinicalSnapshot : null,
    notes: consultationDoc.notes,
  });

  const headers = {
    'Content-Type': 'application/json',
    'X-Service-Key': serviceKey,
  };
  if (webhookSecret) {
    headers['X-PehleCure-Signature'] = crypto
      .createHmac('sha256', webhookSecret)
      .update(bodyStr)
      .digest('hex');
  }

  try {
    const res = await fetch(`${externalApi}/v1/consultations/inbound`, {
      method: 'POST',
      headers,
      body: bodyStr,
      signal: AbortSignal.timeout(5000),
    });
    return { dispatched: res.ok, status: res.status };
  } catch (err) {
    console.warn('[ConsultProvider] Could not dispatch booking to Doctor App:', err.message);
    return { dispatched: false, error: err.message };
  }
}

function verifyDoctorWebhookSignature(rawPayload, signatureHeader) {
  const secret = (process.env.DOCTOR_WEBHOOK_SECRET || '').trim();
  if (!secret || typeof signatureHeader !== 'string' || !signatureHeader.trim()) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawPayload)
    .digest('hex');
  const provided = signatureHeader.trim().replace(/^sha256=/i, '');
  if (expected.length !== provided.length) return false;
  const bufA = Buffer.from(expected, 'hex');
  const bufB = Buffer.from(provided, 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

module.exports = {
  TEST_CONSULT_EMAIL,
  SAMPLE_TEST_DOCTORS,
  listDoctorsForUser,
  getDoctorByIdForUser,
  notifyDoctorAppBooking,
  verifyDoctorWebhookSignature,
};
