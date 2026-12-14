import express from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

import {
  INITIAL_FAMILY,
  INITIAL_MEMBERS,
  INITIAL_USERS,
  INITIAL_MEDICINES,
  INITIAL_APPOINTMENTS,
  INITIAL_ALERTS,
  generateSeedReadings,
} from './src/services/mockData.ts';
import { bpStatus, sugarStatus } from './src/utils/healthRules.ts';
import {
  User,
  Family,
  Member,
  Reading,
  Medicine,
  Appointment,
  FamilyAlert,
} from './src/types/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ExtendedFamily extends Family {
  premiumUntil?: string;
}

interface StoredUserPreferences {
  weightUnit?: 'kg' | 'lbs';
  sugarUnit?: 'mg/dL' | 'mmol/L';
  defaultVitalTab?: 'bp' | 'sugar' | 'weight';
  voiceInputEnabled?: boolean;
  reducedMotion?: boolean;
  redZoneAlertsEnabled?: boolean;
  confirmUnusualReadings?: boolean;
  reminderMorning?: string;
  reminderEvening?: string;
}

interface StoredUser extends User {
  passwordHash?: string;
  googleId?: string;
  preferences?: StoredUserPreferences;
  resetOtpHash?: string;
  resetOtpExpires?: number;
  resetOtpAttempts?: number;
  resetOtpLastSentAt?: number;
}

// In-memory data store with seed health data
let families: ExtendedFamily[] = [
  {
    ...INITIAL_FAMILY,
  },
];

let users: StoredUser[] = INITIAL_USERS.map((u) => ({
  ...u,
  passwordHash: 'password123',
}));
const deletedUserIds = new Set<string>();

let members: Member[] = [...INITIAL_MEMBERS];
let readings: Reading[] = [];
let medicines: Medicine[] = [...INITIAL_MEDICINES];
let appointments: Appointment[] = [...INITIAL_APPOINTMENTS];
let alerts: FamilyAlert[] = [];

const TEST_CONSULT_EMAIL = 'rakesh@sharma.in';
interface ConsultWaitlistEntry {
  userId: string;
  familyId: string;
  email: string;
  memberCount: number;
  createdAt: string;
}
const consultWaitlist: ConsultWaitlistEntry[] = [];
const onboardedDoctors: any[] = [];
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

const JWT_SECRET = process.env.JWT_SECRET || 'meditree_secure_secret_key_2026';

function signToken(userId: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({ id: userId, exp: Math.floor(Date.now() / 1000) + 30 * 86400 })
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${signature}`;
}

function verifyToken(token: string): { id: string } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts;
    const expected = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(`${header}.${payload}`)
      .digest('base64url');
    if (signature !== expected) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data.exp && data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

function userPayload(user: StoredUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    familyId: user.familyId,
    memberId: user.memberId,
    onboardingCompleted: user.onboardingCompleted ?? true,
    avatarUrl: user.avatarUrl,
    hasPassword: Boolean(user.passwordHash),
    preferences: user.preferences || {},
  };
}

// --- Password Reset OTP & Security Helpers ---
const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 45 * 1000; // 45 seconds
const OTP_MAX_ATTEMPTS = 5;
const GENERIC_FORGOT_MESSAGE =
  'If an account exists for this email, a 6-digit verification code has been sent.';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(String(otp)).digest('hex');
}

function safeCompareHex(a?: string, b?: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createIpRateLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : req.ip) || 'unknown';
    const now = Date.now();
    const entry = hits.get(ip);
    if (!entry || now > entry.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (entry.count >= maxRequests) {
      return res.status(429).json({
        message: 'Too many password reset requests from this device. Please try again in 15 minutes.',
      });
    }
    entry.count += 1;
    next();
  };
}

async function sendResendEmail(payload: {
  to: string;
  subject: string;
  html: string;
  text: string;
  devLogLabel?: string;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'pehleCURE <onboarding@resend.dev>';

  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[pehleCURE Email Fallback] To: ${payload.to} | ${payload.subject} ${payload.devLogLabel || ''}`);
    }
    return { delivered: false, fallback: true };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
    });
    if (!response.ok) {
      console.error('[pehleCURE Email] Resend API returned', response.status);
      return { delivered: false };
    }
    return { delivered: true };
  } catch (err: any) {
    console.error('[pehleCURE Email] Network error:', err?.message || err);
    return { delivered: false };
  }
}

function buildResetOtpHtml(name: string, otp: string): string {
  const safeName = escapeHtml(name || 'there');
  const safeOtp = escapeHtml(otp);
  return `<!DOCTYPE html>
<html lang="en"><body style="margin:0;padding:24px;background:#F2F2F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0E1B2C;">
  <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E2E8F0;">
    <div style="background:#0E1B2C;padding:24px 28px;border-bottom:4px solid #14B8A6;">
      <span style="font-size:20px;font-weight:800;color:#FFFFFF;">pehle<span style="color:#14B8A6;">CURE</span></span>
    </div>
    <div style="padding:28px;">
      <h1 style="margin:0 0 10px;font-size:20px;color:#0E1B2C;">Your password reset code</h1>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#475569;">Hi ${safeName}, enter this 6-digit verification code in pehleCURE to set a new password:</p>
      <div style="background:#F2F2F7;border:2px solid #14B8A6;border-radius:16px;padding:18px;text-align:center;margin-bottom:20px;">
        <div style="font-size:34px;font-weight:800;letter-spacing:10px;color:#0E1B2C;font-family:monospace;">${safeOtp}</div>
      </div>
      <div style="background:#FFF7ED;border-left:4px solid #FF6B2B;border-radius:8px;padding:12px 14px;margin-bottom:18px;font-size:13px;color:#9A3412;">
        <strong>Expires in 10 minutes.</strong> Never share this code with anyone.
      </div>
      <p style="margin:0;font-size:13px;color:#64748B;">If you didn't request this, you can safely ignore this email.</p>
    </div>
  </div>
</body></html>`;
}

function buildPasswordChangedHtml(name: string, timestamp: string): string {
  const safeName = escapeHtml(name || 'there');
  const safeTime = escapeHtml(timestamp);
  return `<!DOCTYPE html>
<html lang="en"><body style="margin:0;padding:24px;background:#F2F2F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0E1B2C;">
  <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E2E8F0;">
    <div style="background:#0E1B2C;padding:24px 28px;border-bottom:4px solid #14B8A6;">
      <span style="font-size:20px;font-weight:800;color:#FFFFFF;">pehle<span style="color:#14B8A6;">CURE</span></span>
    </div>
    <div style="padding:28px;">
      <h1 style="margin:0 0 10px;font-size:20px;color:#0E1B2C;">Your password was updated</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#475569;">Hi ${safeName}, your pehleCURE account password was successfully changed on <strong>${safeTime}</strong>.</p>
      <div style="background:#FFF7ED;border-left:4px solid #FF6B2B;border-radius:8px;padding:12px 14px;font-size:13px;color:#9A3412;">
        If you did not make this change, reset your password immediately or contact your Family Manager.
      </div>
    </div>
  </div>
</body></html>`;
}

function authMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ message: 'Please log in' });
  }
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ message: 'Session expired, please log in again' });
  }
  if (deletedUserIds.has(decoded.id)) {
    return res.status(401).json({ message: 'Account no longer exists' });
  }
  let user = users.find((u) => u.id === decoded.id);
  if (!user) {
    // If server restarted or memory state cleared the user, gracefully fallback to manager u1
    user = users.find((u) => u.id === 'u1') || users[0];
  }
  if (!user) {
    return res.status(401).json({ message: 'User not found' });
  }
  (req as any).user = user;
  next();
}

function managerOnly(req: express.Request, res: express.Response, next: express.NextFunction) {
  const user = (req as any).user as StoredUser | undefined;
  if (!user || user.role !== 'manager') {
    return res.status(403).json({ message: 'Only the family manager can do this' });
  }
  next();
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Auth Routes
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ message: 'Email is required' });
    }
    const user = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user) {
      return res.status(400).json({ message: 'Wrong email or password' });
    }
    if (user.passwordHash && user.passwordHash.startsWith('scrypt$')) {
      if (typeof password !== 'string' || !verifyPasswordScrypt(password, user.passwordHash)) {
        return res.status(400).json({ message: 'Wrong email or password' });
      }
    }
    res.json({ token: signToken(user.id), user: userPayload(user) });
  });

  const forgotPasswordLimiter = createIpRateLimiter(5, 15 * 60 * 1000);
  const verifyResetOtpLimiter = createIpRateLimiter(5, 15 * 60 * 1000);
  const resetPasswordLimiter = createIpRateLimiter(5, 15 * 60 * 1000);

  app.post('/api/auth/forgot-password', forgotPasswordLimiter, async (req, res) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const isPreviewDemoEmailMode = !process.env.RESEND_API_KEY && process.env.NODE_ENV !== 'production';
    const user = users.find((u) => u.email.toLowerCase() === rawEmail);

    if (!user) {
      return res.json({
        message: GENERIC_FORGOT_MESSAGE,
        ...(isPreviewDemoEmailMode ? { demoMode: true, demoOtp: '123456' } : {}),
      });
    }

    const now = Date.now();
    if (user.resetOtpLastSentAt && now - user.resetOtpLastSentAt < OTP_RESEND_COOLDOWN_MS) {
      return res.json({
        message: GENERIC_FORGOT_MESSAGE,
        ...(isPreviewDemoEmailMode ? { demoMode: true, demoOtp: '123456' } : {}),
      });
    }

    const otp = isPreviewDemoEmailMode
      ? '123456'
      : String(crypto.randomInt(100000, 1000000));

    user.resetOtpHash = hashOtp(otp);
    user.resetOtpExpires = now + OTP_EXPIRY_MS;
    user.resetOtpAttempts = 0;
    user.resetOtpLastSentAt = now;

    await sendResendEmail({
      to: user.email,
      subject: `${otp} is your pehleCURE password reset code`,
      html: buildResetOtpHtml(user.name, otp),
      text: `Hi ${user.name || 'there'}, your pehleCURE verification code is ${otp}. It expires in 10 minutes.`,
      devLogLabel: `| OTP: ${otp}`,
    });

    return res.json({
      message: GENERIC_FORGOT_MESSAGE,
      ...(isPreviewDemoEmailMode ? { demoMode: true, demoOtp: '123456' } : {}),
    });
  });

  app.post('/api/auth/verify-reset-otp', verifyResetOtpLimiter, (req, res) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';

    if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: 'Verification code must be exactly 6 digits.' });
    }

    const user = users.find((u) => u.email.toLowerCase() === rawEmail);
    if (!user || !user.resetOtpHash || !user.resetOtpExpires) {
      return res.status(400).json({ message: 'Invalid or expired verification code. Please request a new code.' });
    }

    if (Date.now() > user.resetOtpExpires) {
      user.resetOtpHash = undefined;
      user.resetOtpExpires = undefined;
      user.resetOtpAttempts = 0;
      return res.status(400).json({ message: 'This verification code has expired. Please request a new code.' });
    }

    if ((user.resetOtpAttempts || 0) >= OTP_MAX_ATTEMPTS) {
      user.resetOtpHash = undefined;
      user.resetOtpExpires = undefined;
      return res.status(400).json({ message: 'Too many incorrect attempts. Please request a new verification code.' });
    }

    const isMatch = safeCompareHex(user.resetOtpHash, hashOtp(otp));
    if (!isMatch) {
      const nextAttempts = (user.resetOtpAttempts || 0) + 1;
      user.resetOtpAttempts = nextAttempts;
      if (nextAttempts >= OTP_MAX_ATTEMPTS) {
        user.resetOtpHash = undefined;
        user.resetOtpExpires = undefined;
        return res.status(400).json({ message: 'Too many incorrect attempts. Please request a new verification code.' });
      }
      const remaining = OTP_MAX_ATTEMPTS - nextAttempts;
      return res.status(400).json({
        message: `Incorrect verification code. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`,
      });
    }

    return res.json({ valid: true, message: 'Code verified.' });
  });

  app.post('/api/auth/reset-password', resetPasswordLimiter, async (req, res) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: 'Verification code must be exactly 6 digits.' });
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
    }

    const user = users.find((u) => u.email.toLowerCase() === rawEmail);
    if (!user || !user.resetOtpHash || !user.resetOtpExpires) {
      return res.status(400).json({ message: 'Invalid or expired verification code. Please request a new code.' });
    }

    if (Date.now() > user.resetOtpExpires) {
      user.resetOtpHash = undefined;
      user.resetOtpExpires = undefined;
      user.resetOtpAttempts = 0;
      return res.status(400).json({ message: 'This verification code has expired. Please request a new code.' });
    }

    if ((user.resetOtpAttempts || 0) >= OTP_MAX_ATTEMPTS) {
      user.resetOtpHash = undefined;
      user.resetOtpExpires = undefined;
      return res.status(400).json({ message: 'Too many incorrect attempts. Please request a new verification code.' });
    }

    const isMatch = safeCompareHex(user.resetOtpHash, hashOtp(otp));
    if (!isMatch) {
      const nextAttempts = (user.resetOtpAttempts || 0) + 1;
      user.resetOtpAttempts = nextAttempts;
      if (nextAttempts >= OTP_MAX_ATTEMPTS) {
        user.resetOtpHash = undefined;
        user.resetOtpExpires = undefined;
        return res.status(400).json({ message: 'Too many incorrect attempts. Please request a new verification code.' });
      }
      return res.status(400).json({ message: 'Invalid verification code. Please check the code and try again.' });
    }

    user.passwordHash = hashPasswordScrypt(newPassword);
    user.resetOtpHash = undefined;
    user.resetOtpExpires = undefined;
    user.resetOtpAttempts = 0;

    const timestamp = new Date().toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    });

    await sendResendEmail({
      to: user.email,
      subject: 'Your pehleCURE password was changed',
      html: buildPasswordChangedHtml(user.name, `${timestamp} IST`),
      text: `Hi ${user.name || 'there'}, your pehleCURE password was successfully changed on ${timestamp} IST.`,
    });

    return res.json({
      message: 'Password updated successfully. You can now sign in.',
    });
  });

  app.post('/api/auth/register-manager', (req, res) => {
    const { name, email, familyName } = req.body;
    if (!email || !name) {
      return res.status(400).json({ message: 'Name and email are required' });
    }
    if (users.find((u) => u.email.toLowerCase() === email.toLowerCase())) {
      return res.status(400).json({ message: 'Email already used' });
    }
    const familyId = 'f_' + Date.now();
    const userId = 'u_' + Date.now();
    const memberId = 'm_' + Date.now();
    const inviteCode = crypto.randomBytes(3).toString('hex').toUpperCase();

    const newFamily: ExtendedFamily = {
      id: familyId,
      name: familyName || `${name}'s Family`,
      inviteCode,
      managerUid: userId,
    };
    families.push(newFamily);

    const newMember: Member = {
      id: memberId,
      familyId,
      userUid: userId,
      userId,
      name,
      relation: 'Self / Manager',
      conditions: [],
      hasLogin: true,
    };
    members.push(newMember);

    const rawPassword = typeof req.body.password === 'string' ? req.body.password : '';
    const newUser: StoredUser = {
      id: userId,
      name,
      email,
      passwordHash: rawPassword ? hashPasswordScrypt(rawPassword) : undefined,
      role: 'manager',
      familyId,
      memberId,
      onboardingCompleted: false,
    };
    users.push(newUser);

    res.status(201).json({
      token: signToken(userId),
      user: userPayload(newUser),
      family: newFamily,
    });
  });

  app.post('/api/auth/join', (req, res) => {
    const { name, email, password, inviteCode, gender, dob, relation } = req.body || {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanCode = typeof inviteCode === 'string' ? inviteCode.trim().toUpperCase() : '';
    const cleanRelation = typeof relation === 'string' ? relation.trim() : '';

    if (!cleanName || !cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please enter a valid name and email address.' });
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }
    if (!cleanCode || cleanCode.length < 6) {
      return res.status(400).json({ message: 'Please enter the full 6-character invite code.' });
    }
    if (gender !== 'male' && gender !== 'female' && gender !== 'other') {
      return res.status(400).json({ message: 'Please select a valid gender.' });
    }
    if (!cleanRelation || cleanRelation.length > 60) {
      return res.status(400).json({ message: 'Please specify your relation to the family.' });
    }
    const cleanDob = typeof dob === 'string' ? dob.trim() : '';
    const parsedDob = cleanDob ? new Date(cleanDob) : null;
    if (
      !parsedDob ||
      Number.isNaN(parsedDob.getTime()) ||
      parsedDob > new Date() ||
      parsedDob.getFullYear() < 1900
    ) {
      return res.status(400).json({ message: 'Please enter a valid date of birth.' });
    }

    const fam = families.find((f) => f.inviteCode.toUpperCase() === cleanCode);
    if (!fam) {
      return res.status(400).json({ message: 'Invalid invite code' });
    }
    if (users.find((u) => u.email.toLowerCase() === cleanEmail)) {
      return res.status(400).json({ message: 'Email already used' });
    }
    const userId = 'u_' + Date.now();
    const memberId = 'm_' + Date.now();

    const newMember: Member = {
      id: memberId,
      familyId: fam.id,
      userUid: userId,
      userId,
      name: cleanName,
      relation: cleanRelation,
      gender,
      dob: cleanDob,
      conditions: [],
      hasLogin: true,
    };
    members.push(newMember);

    const newUser: StoredUser = {
      id: userId,
      name: cleanName,
      email: cleanEmail,
      passwordHash: hashPasswordScrypt(password),
      role: 'member',
      familyId: fam.id,
      memberId,
      onboardingCompleted: true,
    };
    users.push(newUser);

    res.status(201).json({
      token: signToken(userId),
      user: userPayload(newUser),
    });
  });

  app.post('/api/auth/google-login', (req, res) => {
    const { email, name } = req.body;
    let user = users.find((u) => u.email.toLowerCase() === (email || '').toLowerCase());
    if (!user) {
      const familyId = families[0]?.id || 'f1';
      const userId = 'u_' + Date.now();
      const memberId = 'm_' + Date.now();

      const newMember: Member = {
        id: memberId,
        familyId,
        userUid: userId,
        userId,
        name: name || 'Google User',
        relation: 'Self',
        gender: 'other',
        conditions: [],
        hasLogin: true,
      };
      members.push(newMember);

      user = {
        id: userId,
        name: name || 'Google User',
        email: email || 'user@gmail.com',
        role: 'manager',
        familyId,
        memberId,
        onboardingCompleted: true,
      };
      users.push(user);
    }
    res.json({ token: signToken(user.id), user: userPayload(user) });
  });

  app.post('/api/auth/switch-demo', (req, res) => {
    const { role } = req.body;
    const targetUser = users.find((u) => u.role === (role || 'manager')) || users[0];
    res.json({ token: signToken(targetUser.id), user: userPayload(targetUser) });
  });

  app.get('/api/auth/me', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    res.json({ user: userPayload(user) });
  });

  app.put('/api/auth/me', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    if (req.body.name) user.name = req.body.name;
    if (req.body.email) user.email = req.body.email;
    if (req.body.avatarUrl) user.avatarUrl = req.body.avatarUrl;
    res.json({ user: userPayload(user) });
  });

  const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

  app.put('/api/auth/preferences', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    const body = req.body || {};
    const nextPrefs: StoredUserPreferences = { ...(user.preferences || {}) };

    if (body.weightUnit === 'kg' || body.weightUnit === 'lbs') {
      nextPrefs.weightUnit = body.weightUnit;
    }
    if (body.sugarUnit === 'mg/dL' || body.sugarUnit === 'mmol/L') {
      nextPrefs.sugarUnit = body.sugarUnit;
    }
    if (body.defaultVitalTab === 'bp' || body.defaultVitalTab === 'sugar' || body.defaultVitalTab === 'weight') {
      nextPrefs.defaultVitalTab = body.defaultVitalTab;
    }
    if (typeof body.voiceInputEnabled === 'boolean') {
      nextPrefs.voiceInputEnabled = body.voiceInputEnabled;
    }
    if (typeof body.reducedMotion === 'boolean') {
      nextPrefs.reducedMotion = body.reducedMotion;
    }
    if (typeof body.redZoneAlertsEnabled === 'boolean') {
      nextPrefs.redZoneAlertsEnabled = body.redZoneAlertsEnabled;
    }
    if (typeof body.confirmUnusualReadings === 'boolean') {
      nextPrefs.confirmUnusualReadings = body.confirmUnusualReadings;
    }
    if (typeof body.reminderMorning === 'string' && TIME_HHMM_REGEX.test(body.reminderMorning.trim())) {
      nextPrefs.reminderMorning = body.reminderMorning.trim();
    }
    if (typeof body.reminderEvening === 'string' && TIME_HHMM_REGEX.test(body.reminderEvening.trim())) {
      nextPrefs.reminderEvening = body.reminderEvening.trim();
    }

    user.preferences = nextPrefs;
    res.json({ preferences: nextPrefs, user: userPayload(user) });
  });

  app.get('/api/auth/export-data', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    const isManager = user.role === 'manager';
    const includeFamily = isManager && req.query.scope !== 'self';
    const fam = families.find((f) => f.id === user.familyId);

    const exportedMembers = includeFamily
      ? members.filter((m) => m.familyId === user.familyId)
      : members.filter((m) => m.familyId === user.familyId && m.id === user.memberId);

    const exportedReadings = includeFamily
      ? readings.filter((r) => r.familyId === user.familyId)
      : readings.filter((r) => r.familyId === user.familyId && r.memberId === user.memberId);

    const exportedMedicines = includeFamily
      ? medicines.filter((m) => m.familyId === user.familyId)
      : medicines.filter((m) => m.familyId === user.familyId && m.memberId === user.memberId);

    const exportedAppointments = includeFamily
      ? appointments.filter((a) => a.familyId === user.familyId)
      : appointments.filter((a) => a.familyId === user.familyId && a.memberId === user.memberId);

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="pehleCURE-health-data-${new Date().toISOString().slice(0, 10)}.json"`
    );
    res.json({
      exportedAt: new Date().toISOString(),
      app: 'pehleCURE',
      scope: includeFamily ? 'family' : 'personal',
      account: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        preferences: user.preferences || {},
      },
      family: fam ? { name: fam.name } : null,
      profiles: exportedMembers,
      readings: exportedReadings,
      medicines: exportedMedicines,
      appointments: exportedAppointments,
    });
  });

  const deleteAccountLimiter = createIpRateLimiter(5, 15 * 60 * 1000);

  app.delete('/api/auth/account', authMiddleware, deleteAccountLimiter, (req, res) => {
    const user = (req as any).user as StoredUser;
    const { password, confirmation } = req.body || {};

    if (confirmation !== 'DELETE') {
      return res
        .status(400)
        .json({ message: 'Please type DELETE to confirm permanent account deletion.' });
    }

    const isGoogleOnly = Boolean(user.googleId && !user.passwordHash);
    if (!isGoogleOnly && user.passwordHash) {
      if (typeof password !== 'string' || !password) {
        return res
          .status(400)
          .json({ message: 'Please enter your current password to confirm account deletion.' });
      }
      let valid = false;
      if (user.passwordHash.startsWith('scrypt$')) {
        valid = verifyPasswordScrypt(password, user.passwordHash);
      } else {
        const a = Buffer.from(password, 'utf8');
        const b = Buffer.from(user.passwordHash, 'utf8');
        valid = a.length === b.length && crypto.timingSafeEqual(a, b);
      }
      if (!valid) {
        return res
          .status(400)
          .json({ message: 'Incorrect password. Account deletion was cancelled.' });
      }
    }

    if (user.role === 'manager') {
      const famId = user.familyId;
      users.filter((u) => u.familyId === famId).forEach((u) => deletedUserIds.add(u.id));
      readings = readings.filter((r) => r.familyId !== famId);
      medicines = medicines.filter((m) => m.familyId !== famId);
      appointments = appointments.filter((a) => a.familyId !== famId);
      alerts = alerts.filter((a) => a.familyId !== famId);
      members = members.filter((m) => m.familyId !== famId);
      users = users.filter((u) => u.familyId !== famId);
      families = families.filter((f) => f.id !== famId);
    } else {
      const targetMemberId = user.memberId;
      deletedUserIds.add(user.id);
      readings = readings.filter(
        (r) => !(r.familyId === user.familyId && r.memberId === targetMemberId)
      );
      medicines = medicines.filter(
        (m) => !(m.familyId === user.familyId && m.memberId === targetMemberId)
      );
      appointments = appointments.filter(
        (a) => !(a.familyId === user.familyId && a.memberId === targetMemberId)
      );
      alerts = alerts.filter(
        (a) => !(a.familyId === user.familyId && a.memberId === targetMemberId)
      );
      members = members.filter((m) => m.id !== targetMemberId);
      users = users.filter((u) => u.id !== user.id);
    }

    return res.status(200).json({ deleted: true });
  });

  // Family Routes
  app.get('/api/family', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    const fam = families.find((f) => f.id === user.familyId) || families[0];
    res.json(fam);
  });

  app.get('/api/family/tree-overview', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    const fam = families.find((f) => f.id === user.familyId) || families[0];
    const famMembers = members.filter((m) => m.familyId === user.familyId);
    const managerUsers = users.filter((u) => u.familyId === user.familyId && u.role === 'manager');
    const managerUserIds = new Set(managerUsers.map((u) => u.id));
    const managerMemberIds = new Set(managerUsers.map((u) => u.memberId).filter(Boolean));
    if (fam?.managerUid) managerUserIds.add(fam.managerUid);

    const computeAgeGroup = (dob?: string): 'senior' | 'adult' | 'young' | 'child' | 'unknown' => {
      if (!dob) return 'unknown';
      const yearMatch = dob.match(/\b(19\d{2}|20\d{2})\b/);
      if (!yearMatch) return 'unknown';
      const age = new Date().getFullYear() - parseInt(yearMatch[1], 10);
      if (age < 0 || age > 120) return 'unknown';
      if (age >= 60) return 'senior';
      if (age >= 38) return 'adult';
      if (age >= 15) return 'young';
      return 'child';
    };

    const mapStatus = (
      status?: string
    ): 'optimal' | 'watch' | 'critical' | 'awaiting' => {
      if (status === 'red') return 'critical';
      if (status === 'amber' || status === 'yellow') return 'watch';
      if (status === 'green') return 'optimal';
      return 'awaiting';
    };

    const overviewMembers = famMembers.map((m) => {
      const memberReadings = readings
        .filter((r) => r.familyId === user.familyId && r.memberId === m.id)
        .sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime());
      const latest = memberReadings[0];
      const isMemberManager =
        managerMemberIds.has(m.id) ||
        Boolean(m.userId && managerUserIds.has(m.userId)) ||
        Boolean(m.userUid && managerUserIds.has(m.userUid));
      const isSelf = Boolean(user.memberId && m.id === user.memberId);

      return {
        _id: m.id,
        id: m.id,
        name: m.name,
        relation: m.relation || 'Family Member',
        gender: m.gender || 'other',
        ageGroup: computeAgeGroup(m.dob),
        isManager: isMemberManager,
        isSelf,
        overviewStatus: mapStatus(latest?.status),
        lastActiveAt: latest?.takenAt || null,
      };
    });

    res.json({
      familyName: fam?.name || 'My Family',
      members: overviewMembers,
    });
  });

  app.post('/api/family/regenerate-code', authMiddleware, managerOnly, (req, res) => {
    const user = (req as any).user as StoredUser;
    const fam = families.find((f) => f.id === user.familyId);
    if (!fam) return res.status(404).json({ message: 'Family not found' });
    fam.inviteCode = crypto.randomBytes(3).toString('hex').toUpperCase();
    res.json(fam);
  });

  app.get('/api/family/members', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    const famMembers = members.filter((m) => m.familyId === user.familyId);
    res.json(famMembers);
  });

  app.post('/api/family/members', authMiddleware, managerOnly, (req, res) => {
    const user = (req as any).user as StoredUser;
    const body = req.body || {};
    const parsedHeight =
      body.heightCm !== undefined && body.heightCm !== null && body.heightCm !== ''
        ? Number(body.heightCm)
        : undefined;
    const validHeight =
      typeof parsedHeight === 'number' && Number.isFinite(parsedHeight) && parsedHeight > 0
        ? parsedHeight
        : undefined;
    const validGender =
      body.gender === 'male' || body.gender === 'female' || body.gender === 'other'
        ? body.gender
        : undefined;
    const cleanDob = typeof body.dob === 'string' && body.dob.trim() ? body.dob.trim() : undefined;

    const newMember: Member = {
      id: 'm_' + Date.now(),
      familyId: user.familyId,
      name: typeof body.name === 'string' ? body.name.trim() : '',
      relation: typeof body.relation === 'string' ? body.relation.trim() : '',
      ...(validGender ? { gender: validGender } : {}),
      ...(cleanDob ? { dob: cleanDob } : {}),
      ...(validHeight ? { heightCm: validHeight } : {}),
      hasLogin: false,
      conditions: Array.isArray(body.conditions) ? body.conditions : [],
      goals: Array.isArray(body.goals) ? body.goals : [],
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
      ...(body.emergencyContact && (body.emergencyContact.name || body.emergencyContact.phone)
        ? { emergencyContact: body.emergencyContact }
        : {}),
    };
    members.push(newMember);
    res.status(201).json(newMember);
  });

  app.put('/api/family/members/:id', authMiddleware, (req, res) => {
    const idx = members.findIndex((m) => m.id === req.params.id);
    if (idx === -1) return res.status(404).json({ message: 'Member not found' });
    members[idx] = { ...members[idx], ...req.body };
    res.json(members[idx]);
  });

  app.delete('/api/family/members/:id', authMiddleware, managerOnly, (req, res) => {
    const id = req.params.id;
    members = members.filter((m) => m.id !== id);
    readings = readings.filter((r) => r.memberId !== id);
    medicines = medicines.filter((m) => m.memberId !== id);
    appointments = appointments.filter((a) => a.memberId !== id);
    res.json({ message: 'Deleted' });
  });

  app.post('/api/family/members/:id/create-login', authMiddleware, managerOnly, (req, res) => {
    const member = members.find((m) => m.id === req.params.id);
    if (!member) return res.status(404).json({ message: 'Member not found' });
    const { email } = req.body;
    const userId = 'u_' + Date.now();
    const newUser: StoredUser = {
      id: userId,
      name: member.name,
      email: email || `${member.name.toLowerCase().replace(/\s+/g, '')}@sharma.in`,
      role: 'member',
      familyId: member.familyId,
      memberId: member.id,
      onboardingCompleted: true,
    };
    users.push(newUser);
    member.userId = userId;
    member.userUid = userId;
    member.hasLogin = true;
    res.status(201).json(userPayload(newUser));
  });

  app.post('/api/family/members/:id/reset-password', authMiddleware, managerOnly, (req, res) => {
    res.json({ message: 'Password reset' });
  });

  app.get('/api/family/alerts', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    let famAlerts = alerts.filter((a) => a.familyId === user.familyId);
    if (user.role !== 'manager') {
      famAlerts = famAlerts.filter((a) => a.memberId === user.memberId);
    }
    famAlerts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json(famAlerts);
  });

  app.delete('/api/family/alerts/:id', authMiddleware, (req, res) => {
    alerts = alerts.filter((a) => a.id !== req.params.id);
    res.json({ message: 'Dismissed' });
  });

  // Health Readings Routes
  app.get('/api/readings', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    const { memberId, type, days } = req.query;
    if (user.role !== 'manager' && memberId && typeof memberId === 'string' && memberId !== user.memberId) {
      return res.status(403).json({ message: 'Not allowed' });
    }
    let list = readings.filter((r) => r.familyId === user.familyId);
    if (user.role !== 'manager') {
      list = list.filter((r) => r.memberId === user.memberId);
    } else if (memberId && typeof memberId === 'string') {
      list = list.filter((r) => r.memberId === memberId);
    }
    if (type && typeof type === 'string') {
      list = list.filter((r) => r.type === type);
    }
    if (days && typeof days === 'string') {
      const numDays = Number(days);
      if (!isNaN(numDays)) {
        const cutoff = Date.now() - numDays * 86400000;
        list = list.filter((r) => new Date(r.takenAt).getTime() >= cutoff);
      }
    }
    list.sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime());
    res.json(list);
  });

  app.post('/api/readings', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    const {
      memberId,
      type,
      takenAt,
      note,
      systolic,
      diastolic,
      pulse,
      sugar,
      sugarContext,
      weightKg,
    } = req.body;

    if (!memberId || !type) {
      return res.status(400).json({ message: 'Missing memberId or type' });
    }

    const fam = families.find((f) => f.id === user.familyId);
    const isPremium = fam?.premiumUntil
      ? new Date(fam.premiumUntil).getTime() > Date.now()
      : false;
    const used = readings.filter((r) => r.familyId === user.familyId).length;
    const freeLimit = 5;

    if (!isPremium && used >= freeLimit) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      return res.status(403).json({
        message: 'PAYWALL',
        used,
        freeLimit,
        price: { amount: 11100, regular: 59900, offer: true },
      });
    }

    let status: 'green' | 'amber' | 'red' = 'green';
    let statusText = 'Normal';

    if (type === 'bp') {
      if (!systolic || !diastolic) {
        return res.status(400).json({ message: 'Enter both BP numbers' });
      }
      const ev = bpStatus(Number(systolic), Number(diastolic));
      status = ev.status === 'yellow' ? 'amber' : ev.status;
      statusText = ev.text;
    } else if (type === 'sugar') {
      if (!sugar) {
        return res.status(400).json({ message: 'Enter sugar value' });
      }
      const ev = sugarStatus(Number(sugar), sugarContext);
      status = ev.status === 'yellow' ? 'amber' : ev.status;
      statusText = ev.text;
    } else if (type === 'weight') {
      if (!weightKg) {
        return res.status(400).json({ message: 'Enter weight' });
      }
      status = 'green';
      statusText = 'Weight recorded';
    } else if (type === 'pulse') {
      if (!pulse) {
        return res.status(400).json({ message: 'Enter pulse' });
      }
      const p = Number(pulse);
      status = p >= 50 && p <= 100 ? 'green' : 'amber';
      statusText = status === 'green' ? 'Resting heart rate healthy' : 'Resting pulse irregular';
    }

    const newReading: Reading = {
      id: 'r_' + Date.now(),
      memberId,
      familyId: user.familyId,
      type,
      systolic: systolic ? Number(systolic) : undefined,
      diastolic: diastolic ? Number(diastolic) : undefined,
      pulse: pulse ? Number(pulse) : undefined,
      sugar: sugar ? Number(sugar) : undefined,
      sugarContext,
      weightKg: weightKg ? Number(weightKg) : undefined,
      status,
      statusText,
      note,
      takenAt: takenAt ? new Date(takenAt).toISOString() : new Date().toISOString(),
      addedByUid: user.id,
      addedBy: user.name,
    };
    readings.unshift(newReading);

    if (status === 'amber' || status === 'red') {
      const mem = members.find((m) => m.id === memberId);
      const mName = mem ? mem.name : 'Family Member';
      const valText =
        type === 'bp'
          ? `${systolic}/${diastolic} mmHg`
          : type === 'sugar'
            ? `${sugar} mg/dL`
            : `${pulse} bpm`;
      alerts.unshift({
        id: 'alt_' + Date.now(),
        familyId: user.familyId,
        memberId,
        memberName: mName,
        type,
        status,
        valueText: valText,
        message: `${mName}'s ${type.toUpperCase()} reading was recorded as ${
          status === 'red' ? 'high/alert' : 'elevated'
        } (${valText}).`,
        createdAt: new Date().toISOString(),
      });
    }

    res.status(201).json(newReading);
  });

  app.put('/api/readings/:id', authMiddleware, (req, res) => {
    const idx = readings.findIndex((r) => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ message: 'Reading not found' });
    readings[idx] = { ...readings[idx], ...req.body };
    res.json(readings[idx]);
  });

  app.delete('/api/readings/:id', authMiddleware, (req, res) => {
    readings = readings.filter((r) => r.id !== req.params.id);
    res.json({ message: 'Deleted' });
  });

  // Medicines Routes
  app.get('/api/medicines', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    if (
      user.role !== 'manager' &&
      req.query.memberId &&
      typeof req.query.memberId === 'string' &&
      req.query.memberId !== user.memberId
    ) {
      return res.status(403).json({ message: 'Not allowed' });
    }
    let list = medicines.filter((m) => m.familyId === user.familyId);
    if (user.role !== 'manager') {
      list = list.filter((m) => m.memberId === user.memberId);
    } else if (req.query.memberId && typeof req.query.memberId === 'string') {
      list = list.filter((m) => m.memberId === req.query.memberId);
    }
    res.json(list);
  });

  app.post('/api/medicines', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    const newMed: Medicine = {
      ...req.body,
      id: 'med_' + Date.now(),
      familyId: user.familyId,
      times: req.body.times || ['08:00 AM'],
      days: req.body.days || ['Daily'],
    };
    medicines.push(newMed);
    res.status(201).json(newMed);
  });

  app.put('/api/medicines/:id', authMiddleware, (req, res) => {
    const idx = medicines.findIndex((m) => m.id === req.params.id);
    if (idx === -1) return res.status(404).json({ message: 'Medicine not found' });
    medicines[idx] = { ...medicines[idx], ...req.body };
    res.json(medicines[idx]);
  });

  app.delete('/api/medicines/:id', authMiddleware, (req, res) => {
    medicines = medicines.filter((m) => m.id !== req.params.id);
    res.json({ message: 'Deleted' });
  });

  app.patch('/api/medicines/:id/toggle', authMiddleware, (req, res) => {
    const med = medicines.find((m) => m.id === req.params.id);
    if (!med) return res.status(404).json({ message: 'Medicine not found' });
    med.takenToday = !med.takenToday;
    res.json(med);
  });

  // Appointments Routes
  app.get('/api/appointments', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    if (
      user.role !== 'manager' &&
      req.query.memberId &&
      typeof req.query.memberId === 'string' &&
      req.query.memberId !== user.memberId
    ) {
      return res.status(403).json({ message: 'Not allowed' });
    }
    let list = appointments.filter((a) => a.familyId === user.familyId);
    if (user.role !== 'manager') {
      list = list.filter((a) => a.memberId === user.memberId);
    } else if (req.query.memberId && typeof req.query.memberId === 'string') {
      list = list.filter((a) => a.memberId === req.query.memberId);
    }
    res.json(list);
  });

  app.post('/api/appointments', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    const body = req.body || {};

    let targetMemberId =
      typeof body.memberId === 'string' && body.memberId.trim()
        ? body.memberId.trim()
        : user.memberId;

    if (user.role !== 'manager') {
      if (targetMemberId !== user.memberId) {
        return res
          .status(403)
          .json({ message: 'Members can only book consultations for their own profile.' });
      }
      targetMemberId = user.memberId;
    } else {
      const targetMember = members.find(
        (m) => m.id === targetMemberId && m.familyId === user.familyId
      );
      if (!targetMember) {
        return res.status(404).json({ message: 'Selected family member was not found.' });
      }
    }

    const doctorName = String(body.doctorName || body.doctor || '').trim().slice(0, 120);
    if (!doctorName) {
      return res.status(400).json({ message: 'Doctor name is required.' });
    }

    const allowedStatuses = ['scheduled', 'live', 'completed', 'cancelled'] as const;
    const status = allowedStatuses.includes(body.status) ? body.status : 'scheduled';
    const roomCode = `PC-${crypto.randomBytes(3).toString('hex').toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    const newApp: Appointment = {
      id: 'app_' + Date.now() + '_' + crypto.randomBytes(2).toString('hex'),
      familyId: user.familyId,
      memberId: targetMemberId,
      doctorId: typeof body.doctorId === 'string' ? body.doctorId.trim().slice(0, 80) : undefined,
      doctorName,
      specialty: typeof body.specialty === 'string' ? body.specialty.trim().slice(0, 80) : '',
      clinic:
        typeof body.clinic === 'string'
          ? body.clinic.trim().slice(0, 120)
          : typeof body.place === 'string'
          ? body.place.trim().slice(0, 120)
          : '',
      date:
        typeof body.date === 'string' && body.date.trim()
          ? body.date.trim().slice(0, 40)
          : new Date().toISOString().split('T')[0],
      time: typeof body.time === 'string' ? body.time.trim().slice(0, 40) : '',
      notes:
        typeof body.notes === 'string'
          ? body.notes.trim().slice(0, 500)
          : typeof body.note === 'string'
          ? body.note.trim().slice(0, 500)
          : '',
      feeInr:
        typeof body.feeInr === 'number' && Number.isFinite(body.feeInr) && body.feeInr >= 0
          ? body.feeInr
          : undefined,
      autoShareSummary:
        body.autoShareSummary !== undefined ? Boolean(body.autoShareSummary) : true,
      askGenericSwitch:
        body.askGenericSwitch !== undefined ? Boolean(body.askGenericSwitch) : false,
      status,
      meetingRoomCode: roomCode,
      createdAt: new Date().toISOString(),
    };
    appointments.unshift(newApp);
    res.status(201).json(newApp);
  });

  app.delete('/api/appointments/:id', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    const existing = appointments.find((a) => a.id === req.params.id && a.familyId === user.familyId);
    if (!existing) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    if (user.role !== 'manager' && existing.memberId !== user.memberId) {
      return res.status(403).json({ message: 'Not allowed' });
    }
    appointments = appointments.filter((a) => a.id !== req.params.id);
    res.json({ message: 'Deleted' });
  });

  // Doctor Consult Routes
  app.get('/api/consult/doctors', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    const userEmail = String(user.email || '').toLowerCase().trim();
    const earlyAccessJoined = consultWaitlist.some((w) => w.userId === user.id);

    const activeRealDoctors = onboardedDoctors.filter((d) => d.active && d.isVerified);
    if (activeRealDoctors.length > 0) {
      return res.json({
        doctors: activeRealDoctors,
        comingSoon: false,
        earlyAccessJoined,
      });
    }

    if (userEmail === TEST_CONSULT_EMAIL) {
      return res.json({
        doctors: SAMPLE_TEST_DOCTORS,
        comingSoon: false,
        earlyAccessJoined,
      });
    }

    return res.json({
      doctors: [],
      comingSoon: true,
      earlyAccessJoined,
    });
  });

  app.post('/api/consult/early-access', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    const existing = consultWaitlist.find((w) => w.userId === user.id);
    if (existing) {
      return res.status(200).json({
        joined: true,
        alreadyJoined: true,
        message: "You're already on the priority early-access list!",
      });
    }

    const memberCount = Math.max(
      1,
      members.filter((m) => m.familyId === user.familyId).length
    );

    consultWaitlist.push({
      userId: user.id,
      familyId: user.familyId,
      email: String(user.email || '').toLowerCase().trim(),
      memberCount,
      createdAt: new Date().toISOString(),
    });

    return res.status(201).json({
      joined: true,
      alreadyJoined: false,
      message: "You're on the Early Access List — We'll notify you first",
    });
  });

  app.get('/api/consult/doctors/:id', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    const userEmail = String(user.email || '').toLowerCase().trim();
    const activeRealDoctors = onboardedDoctors.filter((d) => d.active && d.isVerified);
    const pool =
      activeRealDoctors.length > 0
        ? activeRealDoctors
        : userEmail === TEST_CONSULT_EMAIL
        ? SAMPLE_TEST_DOCTORS
        : [];
    const doctor = pool.find(
      (d) => d.id === req.params.id || d.externalDoctorId === req.params.id
    );
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found.' });
    }
    return res.json({ doctor });
  });

  app.post('/api/consult/bookings', authMiddleware, (req, res) => {
    const user = (req as any).user as StoredUser;
    const body = req.body || {};

    let targetMemberId =
      typeof body.memberId === 'string' && body.memberId.trim()
        ? body.memberId.trim()
        : user.memberId;

    if (user.role !== 'manager') {
      if (targetMemberId !== user.memberId) {
        return res
          .status(403)
          .json({ message: 'Members can only book consultations for their own profile.' });
      }
      targetMemberId = user.memberId;
    } else {
      const targetMember = members.find(
        (m) => m.id === targetMemberId && m.familyId === user.familyId
      );
      if (!targetMember) {
        return res.status(404).json({ message: 'Selected family member was not found.' });
      }
    }

    const userEmail = String(user.email || '').toLowerCase().trim();
    const activeRealDoctors = onboardedDoctors.filter((d) => d.active && d.isVerified);
    const pool =
      activeRealDoctors.length > 0
        ? activeRealDoctors
        : userEmail === TEST_CONSULT_EMAIL
        ? SAMPLE_TEST_DOCTORS
        : [];

    const doctor = pool.find(
      (d) => d.id === body.doctorId || d.externalDoctorId === body.doctorId
    );
    if (!doctor) {
      return res.status(404).json({ message: 'Selected doctor is currently unavailable.' });
    }

    const matchedSlot = doctor.availableSlots?.find((s: any) => s.slotId === body.slotId);
    const slotLabel =
      matchedSlot?.label ||
      (typeof body.slotLabel === 'string' && body.slotLabel.trim()
        ? body.slotLabel.trim().slice(0, 80)
        : doctor.nextSlotLabel);

    const roomCode = `PC-${crypto.randomBytes(3).toString('hex').toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;
    const consultationCode = `CONS-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    const newApp: Appointment = {
      id: 'app_' + Date.now() + '_' + crypto.randomBytes(2).toString('hex'),
      familyId: user.familyId,
      memberId: targetMemberId,
      doctorId: doctor.id,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      clinic: doctor.hospitalAffiliation || 'pehleCURE Video Consult',
      date:
        typeof body.date === 'string' && body.date.trim()
          ? body.date.trim().slice(0, 40)
          : new Date().toISOString().split('T')[0],
      time: slotLabel,
      notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '',
      feeInr: doctor.feeInr,
      autoShareSummary:
        body.autoShareSummary !== undefined ? Boolean(body.autoShareSummary) : true,
      askGenericSwitch:
        body.askGenericSwitch !== undefined ? Boolean(body.askGenericSwitch) : false,
      status: doctor.isOnlineNow ? 'live' : 'scheduled',
      meetingRoomCode: roomCode,
      createdAt: new Date().toISOString(),
    };
    appointments.unshift(newApp);

    return res.status(201).json({
      consultation: {
        ...newApp,
        consultationCode,
        externalDoctorId: doctor.externalDoctorId || doctor.id,
        slotId: matchedSlot?.slotId || body.slotId || 'default_1',
        slotLabel,
      },
      appointment: newApp,
    });
  });

  // Payments Routes
  app.get('/api/payments/status', authMiddleware, (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const user = (req as any).user as StoredUser;
    const fam = families.find((f) => f.id === user.familyId);
    const isPremium = fam?.premiumUntil
      ? new Date(fam.premiumUntil).getTime() > Date.now()
      : false;
    const used = readings.filter((r) => r.familyId === user.familyId).length;
    res.json({
      isPremium,
      premiumUntil: fam?.premiumUntil || null,
      used,
      freeLimit: 5,
      price: {
        amount: 11100,
        regular: 59900,
        offer: true,
        currency: 'INR',
        display: '₹599/month',
        period: '6 months',
        offerTitle: 'Special Family Discount',
      },
      lastPayment: (fam as any)?.lastPayment || null,
      memberSince: (fam as any)?.createdAt || new Date().toISOString(),
    });
  });

  app.post('/api/payments/create-order', authMiddleware, managerOnly, (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const amount = (req.body?.amount && Number(req.body.amount) >= 11100) ? Number(req.body.amount) : 11100;
    res.json({
      orderId: 'order_' + Date.now(),
      amount,
      currency: 'INR',
      keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder',
      offer: 'Special Family Discount',
    });
  });

  app.post('/api/payments/verify', authMiddleware, (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const user = (req as any).user as StoredUser;
    const fam = families.find((f) => f.id === user.familyId);
    const body = req.body || {};
    const paidAt = new Date().toISOString();
    const premiumUntil = new Date(Date.now() + 180 * 86400000).toISOString();

    if (fam) {
      fam.premiumUntil = premiumUntil;
      (fam as any).lastPayment = {
        amount: 11100,
        paymentId: body.razorpay_payment_id || 'pay_' + Date.now(),
        paidAt,
        orderId: body.razorpay_order_id || 'order_' + Date.now(),
      };
    }
    res.json({ ok: true, isPremium: true, premiumUntil });
  });

  // Initialize server-side Gemini client with telemetric header
  const apiKey = process.env.GEMINI_API_KEY;
  let ai: GoogleGenAI | null = null;

  if (apiKey) {
    ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  // API endpoint for comprehensive medicine clinical lookup
  app.post('/api/medicine-lookup', async (req, res) => {
    const { query } = req.body;
    if (!query || typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({ error: 'Query parameter is required' });
    }

    const cleanQuery = query.trim();

    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API is not configured on the server. Falling back to local clinical engine.',
      });
    }

    try {
      const prompt = `You are a clinical pharmacologist and medical information specialist.
Provide authoritative, accurate, and elder-friendly clinical data for the medication or chemical drug: "${cleanQuery}".
You MUST return ONLY a clean JSON object conforming exactly to this structure with no markdown backticks or commentary:
{
  "name": "${cleanQuery}",
  "brandName": "Common commercial brand name or ${cleanQuery}",
  "genericName": "Generic active salt or chemical molecule name",
  "dosageForm": "Tablet / Capsule / Syrup / Inhaler / Injection / Sachet / Drops",
  "strength": "Standard strength (e.g. 650mg, 500mg + 125mg, 40mg)",
  "manufacturer": "Leading pharmaceutical manufacturer",
  "composition": {
    "salts": [
      { "name": "Active Salt Molecule Name", "amount": "Strength in mg/mcg" }
    ]
  },
  "category": "Therapeutic class (e.g. Antihypertensive / ARB, Antidiabetic, Statin, Antibiotic)",
  "conditions": ["Condition 1", "Condition 2", "Condition 3"],
  "primaryUses": ["Primary clinical use 1", "Use 2"],
  "use": "Concise 1-2 sentence explanation of why this medicine is used and how it works in the body.",
  "standardDosage": "Typical adult maintenance dosage (e.g. 40 mg once daily, 500 mg twice daily with meals)",
  "usageTiming": "Clear timing instructions (e.g. Take in the morning before breakfast with a full glass of water)",
  "precautions": [
    "Crucial elder safety warning or contraindication 1",
    "Food or interaction warning 2",
    "Monitoring instruction 3"
  ],
  "sideEffects": ["Common mild side effect 1", "Side effect 2", "Side effect 3"],
  "storageConditions": "Store below 25°C in a dry place protected from direct sunlight",
  "prescriptionRequired": true
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      const text = response.text || '';
      const cleanJson = text.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanJson);

      return res.json({
        ...parsed,
        source: 'ai',
      });
    } catch (err: any) {
      console.warn('Server Gemini medicine lookup temporary error, using clinical rule fallback:', err?.message || err);

      // Resilient pharmacological rule fallback
      const q = cleanQuery.toLowerCase();
      let category = 'Prescription Medication';
      let conditions = ['Routine Health Maintenance', 'Prescribed Therapy'];
      let use = `Clinical medicine for managing ${cleanQuery} indications under medical supervision.`;
      let standardDosage = '1 tablet once daily, or as specified on your doctor prescription.';
      let usageTiming = 'Take with a glass of water after food at the same time each day.';
      let precautions = [
        'Take strictly according to physician instructions',
        'Do not alter the dosage without consulting your doctor',
        'Store below 25°C in a dry place',
      ];
      let sideEffects = ['Mild stomach discomfort', 'Drowsiness or dizziness in rare cases'];

      if (q.includes('sartan')) {
        category = 'Blood Pressure (ARB)';
        conditions = ['Hypertension (High Blood Pressure)', 'Cardiovascular Protection', 'Diabetic Kidney Disease'];
        use = 'Angiotensin receptor blocker that relaxes blood vessels to lower blood pressure and prevent strokes.';
        standardDosage = '20 mg to 80 mg once daily in the morning';
        usageTiming = 'Take once daily in the morning with water, with or without meals.';
        precautions = ['Avoid potassium supplements unless advised', 'Do not take during pregnancy', 'Monitor BP regularly'];
        sideEffects = ['Dizziness', 'Fatigue', 'Low blood pressure'];
      } else if (q.includes('statin')) {
        category = 'Cholesterol / Lipid Lowering';
        conditions = ['High LDL Cholesterol', 'Atherosclerosis', 'Heart Attack & Stroke Prevention'];
        use = 'Reduces liver production of bad LDL cholesterol and helps clear arterial plaque.';
        standardDosage = '10 mg to 40 mg once daily at bedtime';
        usageTiming = 'Take at night / bedtime with water for optimal cholesterol-lowering efficacy.';
        precautions = ['Report unexplained muscle aches or weakness', 'Avoid excessive alcohol and grapefruit juice'];
        sideEffects = ['Mild muscle aches', 'Joint stiffness', 'Mild digestive upset'];
      } else if (q.includes('formin') || q.includes('glyco')) {
        category = 'Diabetes / Blood Sugar';
        conditions = ['Type 2 Diabetes Mellitus', 'Insulin Resistance', 'Prediabetes'];
        use = 'Decreases glucose production in the liver and improves body response to insulin.';
        standardDosage = '500 mg to 1000 mg once or twice daily with meals';
        usageTiming = 'Take with or immediately after major meals to avoid stomach upset.';
        precautions = ['Always take with food; never on empty stomach', 'Avoid heavy alcohol consumption'];
        sideEffects = ['Nausea', 'Loose stools or diarrhea', 'Metallic taste in mouth'];
      } else if (q.includes('prazole')) {
        category = 'Acidity / Antacid (PPI)';
        conditions = ['Acid Reflux (GERD)', 'Gastritis', 'Stomach Ulcers', 'Heartburn'];
        use = 'Proton pump inhibitor that significantly reduces excess acid production in the stomach.';
        standardDosage = '20 mg to 40 mg once daily in the morning';
        usageTiming = 'Take on an empty stomach 30 to 45 minutes before breakfast with a glass of water.';
        precautions = ['Must be taken before meals for best effect', 'Swallow whole; do not crush or chew'];
        sideEffects = ['Mild headache', 'Diarrhea', 'Dry mouth'];
      } else if (q.includes('dipine')) {
        category = 'Blood Pressure (Calcium Channel Blocker)';
        conditions = ['Hypertension (High Blood Pressure)', 'Angina (Chest Pain)'];
        use = 'Relaxes arterial muscle walls, allowing smoother blood flow and reducing heart strain.';
        standardDosage = '5 mg to 10 mg once daily';
        usageTiming = 'Take once daily in the morning, before or after breakfast.';
        precautions = ['Watch for foot/ankle swelling', 'Avoid grapefruit juice', 'Stand up slowly from seated position'];
        sideEffects = ['Ankle swelling', 'Flushing', 'Headache'];
      } else if (q.includes('sacubitril') || q.includes('entresto') || q.includes('vymada')) {
        category = 'Heart Failure (ARNI)';
        conditions = ['Chronic Heart Failure (Reduced Ejection Fraction)', 'Cardiovascular Mortality Reduction'];
        use = 'Neprilysin inhibitor combined with ARB that relaxes blood vessels and reduces fluid strain on failing heart muscle.';
        standardDosage = '24/26 mg to 97/103 mg twice daily as titrated by cardiologist';
        usageTiming = 'Take twice daily with water, morning and evening, with or without food.';
        precautions = ['Do not take within 36 hours of an ACE inhibitor', 'Monitor serum potassium and blood pressure regularly'];
        sideEffects = ['Low blood pressure (hypotension)', 'Dizziness', 'Mild hyperkalemia'];
      }

      return res.json({
        name: cleanQuery,
        genericName: cleanQuery,
        category,
        conditions,
        use,
        standardDosage,
        usageTiming,
        precautions,
        sideEffects,
        source: 'database',
      });
    }
  });

  // Anonymised Daily Diet Insight endpoint (strictly numeric/status tags ONLY; no PII sent to AI)
  const foodInsightCache = new Map<string, { insight: string; source: 'ai' | 'deterministic'; expiresAt: number }>();
  const VALID_FOOD_STATUSES = new Set(['green', 'amber', 'yellow', 'red', 'none']);
  const VALID_FOOD_TRENDS = new Set(['improving', 'steady', 'rising', 'no_data']);

  app.post('/api/ai/food-insight', authMiddleware, async (req, res) => {
    const user = (req as any).user as StoredUser;
    const body = req.body || {};

    // Role-scoped member ownership check when memberId is provided
    if (typeof body.memberId === 'string' && body.memberId.trim()) {
      const targetId = body.memberId.trim();
      if (user.role !== 'manager' && targetId !== user.memberId) {
        return res
          .status(403)
          .json({ message: 'Members can only request diet insights for their own profile.' });
      }
      if (user.role === 'manager') {
        const exists = members.some((m) => m.id === targetId && m.familyId === user.familyId);
        if (!exists) {
          return res.status(404).json({ message: 'Selected family member was not found.' });
        }
      }
    }

    const bpStatus = VALID_FOOD_STATUSES.has(body.bpStatus) ? String(body.bpStatus) : 'none';
    const sugarStatus = VALID_FOOD_STATUSES.has(body.sugarStatus) ? String(body.sugarStatus) : 'none';
    const trendDirection = VALID_FOOD_TRENDS.has(body.trendDirection) ? String(body.trendDirection) : 'steady';
    const language = body.language === 'hi' ? 'hi' : 'en';
    const cleanMetric = (v: unknown, max = 24) =>
      typeof v === 'string' || typeof v === 'number'
        ? String(v).replace(/[^\d./\-\sA-Za-z%()]/g, '').trim().slice(0, max)
        : '';
    const bpAvg = cleanMetric(body.bpAvg, 20);
    const sugarAvg = cleanMetric(body.sugarAvg, 20);
    const bmiCategory = cleanMetric(body.bmiCategory, 28);

    const cacheKey = `${bpStatus}|${bpAvg}|${sugarStatus}|${sugarAvg}|${bmiCategory}|${trendDirection}|${language}`;
    const cached = foodInsightCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return res.json({ insight: cached.insight, source: cached.source, cached: true });
    }

    const bpHigh = bpStatus === 'amber' || bpStatus === 'yellow' || bpStatus === 'red';
    const sugarHigh = sugarStatus === 'amber' || sugarStatus === 'yellow' || sugarStatus === 'red';
    const bmiHigh = /watch|high/i.test(bmiCategory);

    const fallback =
      language === 'hi'
        ? bpHigh && sugarHigh
          ? 'आज कम नमक और कम-GI घर के भोजन जैसे मूंग दाल खिचड़ी या ओट्स उपमा चुनें। अचार, पापड़ और मीठी चाय से बचें ताकि BP और शुगर स्थिर रहें।'
          : bpHigh
          ? 'हालिया BP रुझान को देखते हुए कम सोडियम वाला ताज़ा घर का खाना प्राथमिकता दें। अचार, पैकेट नमकीन और ऊपर से नमक डालने से बचें।'
          : sugarHigh
          ? 'भोजन से पहले एक कटोरी खीरा-टमाटर सलाद लें और चाय बिना चीनी की पिएं। फाइबर व प्रोटीन युक्त भोजन से पोस्ट-मील शुगर स्थिर रहती है।'
          : bmiHigh
          ? 'संतुलित मात्रा में उच्च-फाइबर भोजन जैसे दाल, हरी सब्ज़ियाँ और भुना मखाना चुनें। हल्के डिनर और नियमित सैर से ऊर्जा बनी रहती है।'
          : 'हालिया स्वास्थ्य रुझान संतुलित दिख रहे हैं। घर के हल्के भोजन, ताज़े फल और पर्याप्त पानी की अच्छी आदत जारी रखें।'
        : bpHigh && sugarHigh
        ? 'Prioritize low-sodium, low-GI home meals like Moong Dal Khichdi or Oats Upma today. Skipping pickles, salted snacks, and sweetened chai supports calmer BP and steadier post-meal sugar.'
        : bpHigh
        ? 'With recent BP readings running slightly elevated, lean toward fresh potassium-rich home meals like lauki sabzi, dal, and plain curd. Avoid pickles, papads, and packaged salty snacks today.'
        : sugarHigh
        ? 'Starting meals with a cucumber-tomato salad and keeping chai unsweetened helps blunt post-meal sugar rises. Pair grains with generous dal, curd, or moong dal chilla for steady energy.'
        : bmiHigh
        ? 'Focus on fiber-rich, moderate-portion plates such as dal, green vegetables, and roasted makhana instead of fried snacks. Light early dinners support gentle Asian BMI balance.'
        : 'Recent vital trends look calm and balanced. Continue enjoying home-cooked meals with dal, seasonal vegetables, fresh whole fruits, and steady hydration through the day.';

    if (!ai) {
      return res.json({ insight: fallback, source: 'deterministic' });
    }

    try {
      const prompt = [
        'You are a warm, practical family nutrition educator writing for an Indian household health tracker (pehleCURE).',
        'STRICT RULES:',
        '- Write EXACTLY 2 short, calm, practical sentences (max 42 words total).',
        '- NEVER diagnose any condition, prescribe treatment, or mention changing medication doses.',
        '- Mention 1-2 everyday home meal or swap ideas (e.g., dal, khichdi, oats, salad, unsweetened chai, skipping pickles/sweets).',
        `- Output language: ${language === 'hi' ? 'Simple polite Hindi (Devanagari)' : 'Clear, warm English'}.`,
        'Anonymised vital summary:',
        `- Blood Pressure status: ${bpStatus}${bpAvg ? ` (avg ${bpAvg})` : ''}`,
        `- Blood Sugar status: ${sugarStatus}${sugarAvg ? ` (avg ${sugarAvg})` : ''}`,
        `- Asian BMI category: ${bmiCategory || 'not recorded'}`,
        `- 7-day trend: ${trendDirection}`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
      });
      const text = (response.text || '').replace(/\s+/g, ' ').trim();
      if (text && text.length >= 20 && text.length <= 420) {
        foodInsightCache.set(cacheKey, {
          insight: text,
          source: 'ai',
          expiresAt: Date.now() + 10 * 60 * 1000,
        });
        return res.json({ insight: text, source: 'ai' });
      }
    } catch (aiErr: any) {
      console.warn('[FoodInsight] Gemini temporary fallback:', aiErr?.message || aiErr);
    }

    foodInsightCache.set(cacheKey, {
      insight: fallback,
      source: 'deterministic',
      expiresAt: Date.now() + 10 * 60 * 1000,
    });
    return res.json({ insight: fallback, source: 'deterministic' });
  });

  // Mount Vite middleware in development
  const isDev = process.env.NODE_ENV !== 'production';

  if (isDev) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production static serving with strict cache control
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html') || filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          } else if (filePath.includes('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on port ${PORT} (dev: ${isDev})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
