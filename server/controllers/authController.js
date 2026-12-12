const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const Family = require('../models/Family');
const User = require('../models/User');
const Member = require('../models/Member');
const Reading = require('../models/Reading');
const Medicine = require('../models/Medicine');
const Appointment = require('../models/Appointment');
const Alert = require('../models/Alert');
const {
  sendPasswordResetOtpEmail,
  sendPasswordChangedEmail,
} = require('../utils/emailService');

const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 45 * 1000; // 45 seconds
const MAX_OTP_ATTEMPTS = 5;
const GENERIC_FORGOT_MESSAGE =
  'If an account exists for this email, a 6-digit verification code has been sent.';

const hashOtp = (otp) =>
  crypto.createHash('sha256').update(String(otp)).digest('hex');

const safeCompareHex = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const makeToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });

const makeInviteCode = () => crypto.randomBytes(3).toString('hex').toUpperCase();

const userPayload = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  familyId: user.familyId,
  memberId: user.memberId,
  onboardingCompleted: user.onboardingCompleted,
  hasPassword: Boolean(user.passwordHash),
  preferences: user.preferences || {},
});

exports.registerManager = async (req, res, next) => {
  try {
    const { name, email, password, familyName } = req.body;
    if (await User.findOne({ email })) {
      return res.status(400).json({ message: 'Email already used' });
    }
    const family = await Family.create({ name: familyName, inviteCode: makeInviteCode() });
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name, email, passwordHash, role: 'manager', familyId: family._id,
    });
    const member = await Member.create({
      familyId: family._id, userId: user._id, name, relation: 'Self / Manager', hasLogin: true,
    });
    user.memberId = member._id;
    await user.save();

    res.status(201).json({ token: makeToken(user._id), user: userPayload(user), family });
  } catch (err) { next(err); }
};

exports.joinFamily = async (req, res, next) => {
  try {
    const { name, email, password, inviteCode, gender, dob, relation } = req.body;
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanCode = typeof inviteCode === 'string' ? inviteCode.trim().toUpperCase() : '';
    const cleanRelation = typeof relation === 'string' ? relation.trim() : '';
    const allowedGenders = ['male', 'female', 'other'];

    if (!cleanName || !cleanEmail || typeof password !== 'string' || !password || !cleanCode) {
      return res.status(400).json({ message: 'Please fill in all required fields.' });
    }
    if (!allowedGenders.includes(gender)) {
      return res.status(400).json({ message: 'Please select a valid gender.' });
    }
    if (!cleanRelation) {
      return res.status(400).json({ message: 'Please enter your relation to the family.' });
    }
    const parsedDob = dob ? new Date(dob) : null;
    if (!parsedDob || Number.isNaN(parsedDob.getTime()) || parsedDob > new Date() || parsedDob.getFullYear() < 1900) {
      return res.status(400).json({ message: 'Please enter a valid date of birth.' });
    }

    const family = await Family.findOne({ inviteCode: cleanCode });
    if (!family) return res.status(400).json({ message: 'Invalid invite code' });
    if (await User.findOne({ email: cleanEmail })) {
      return res.status(400).json({ message: 'Email already used' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      passwordHash,
      role: 'member',
      familyId: family._id,
    });
    const member = await Member.create({
      familyId: family._id,
      userId: user._id,
      name: cleanName,
      relation: cleanRelation,
      gender,
      dob: parsedDob,
      hasLogin: true,
    });
    user.memberId = member._id;
    await user.save();

    res.status(201).json({ token: makeToken(user._id), user: userPayload(user) });
  } catch (err) { next(err); }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(400).json({ message: 'Wrong email or password' });
    }
    res.json({ token: makeToken(user._id), user: userPayload(user) });
  } catch (err) { next(err); }
};

exports.googleLogin = async (req, res, next) => {
  try {
    const { email, name, googleId } = req.body;
    let user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'No account found. Please register first.' });
    }
    if (!user.googleId) {
      user.googleId = googleId;
      await user.save();
    }
    res.json({ token: makeToken(user._id), user: userPayload(user) });
  } catch (err) { next(err); }
};

exports.me = (req, res) => res.json({ user: userPayload(req.user) });

exports.forgotPassword = async (req, res, next) => {
  try {
    const rawEmail = req.body?.email;
    if (typeof rawEmail !== 'string' || !rawEmail.trim()) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const normalizedEmail = rawEmail.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select(
      '+resetOtpHash +resetOtpExpires +resetOtpAttempts +resetOtpLastSentAt'
    );

    if (user) {
      const now = Date.now();
      const lastSentMs = user.resetOtpLastSentAt ? user.resetOtpLastSentAt.getTime() : 0;

      // Enforce server-side 45-second resend cooldown without leaking account existence
      if (!lastSentMs || now - lastSentMs >= OTP_RESEND_COOLDOWN_MS) {
        const otp = String(crypto.randomInt(100000, 1000000));
        user.resetOtpHash = hashOtp(otp);
        user.resetOtpExpires = new Date(now + OTP_EXPIRY_MS);
        user.resetOtpAttempts = 0;
        user.resetOtpLastSentAt = new Date(now);
        await user.save();

        await sendPasswordResetOtpEmail({
          to: user.email,
          name: user.name,
          otp,
        });
      }
    }

    return res.status(200).json({ message: GENERIC_FORGOT_MESSAGE });
  } catch (err) {
    next(err);
  }
};

exports.verifyResetOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body || {};
    if (typeof email !== 'string' || typeof otp !== 'string') {
      return res.status(400).json({ message: 'Invalid verification request.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();

    const user = await User.findOne({ email: normalizedEmail }).select(
      '+resetOtpHash +resetOtpExpires +resetOtpAttempts'
    );

    if (!user || !user.resetOtpHash || !user.resetOtpExpires) {
      return res.status(400).json({ message: 'Invalid or expired verification code. Please request a new code.' });
    }

    if (user.resetOtpExpires.getTime() < Date.now()) {
      user.resetOtpHash = undefined;
      user.resetOtpExpires = undefined;
      user.resetOtpAttempts = 0;
      await user.save();
      return res.status(400).json({ message: 'This verification code has expired. Please request a new one.' });
    }

    if ((user.resetOtpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      user.resetOtpHash = undefined;
      user.resetOtpExpires = undefined;
      await user.save();
      return res.status(400).json({ message: 'Too many incorrect attempts. Please request a new code.' });
    }

    const incomingHash = hashOtp(cleanOtp);
    const isMatch = safeCompareHex(incomingHash, user.resetOtpHash);

    if (!isMatch) {
      const nextAttempts = (user.resetOtpAttempts || 0) + 1;
      user.resetOtpAttempts = nextAttempts;
      if (nextAttempts >= MAX_OTP_ATTEMPTS) {
        user.resetOtpHash = undefined;
        user.resetOtpExpires = undefined;
      }
      await user.save();

      if (nextAttempts >= MAX_OTP_ATTEMPTS) {
        return res.status(400).json({ message: 'Too many incorrect attempts. Please request a new verification code.' });
      }
      return res.status(400).json({
        message: `Incorrect code. You have ${MAX_OTP_ATTEMPTS - nextAttempts} attempt(s) remaining.`,
      });
    }

    return res.status(200).json({ valid: true, message: 'Code verified.' });
  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { email, otp, newPassword } = req.body || {};
    if (
      typeof email !== 'string' ||
      typeof otp !== 'string' ||
      typeof newPassword !== 'string'
    ) {
      return res.status(400).json({ message: 'Invalid password reset request.' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();

    const user = await User.findOne({ email: normalizedEmail }).select(
      '+resetOtpHash +resetOtpExpires +resetOtpAttempts'
    );

    if (!user || !user.resetOtpHash || !user.resetOtpExpires) {
      return res.status(400).json({ message: 'Invalid or expired verification code. Please request a new code.' });
    }

    if (user.resetOtpExpires.getTime() < Date.now()) {
      user.resetOtpHash = undefined;
      user.resetOtpExpires = undefined;
      user.resetOtpAttempts = 0;
      await user.save();
      return res.status(400).json({ message: 'This verification code has expired. Please request a new one.' });
    }

    if ((user.resetOtpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      user.resetOtpHash = undefined;
      user.resetOtpExpires = undefined;
      await user.save();
      return res.status(400).json({ message: 'Too many incorrect attempts. Please request a new code.' });
    }

    const incomingHash = hashOtp(cleanOtp);
    const isMatch = safeCompareHex(incomingHash, user.resetOtpHash);

    if (!isMatch) {
      const nextAttempts = (user.resetOtpAttempts || 0) + 1;
      user.resetOtpAttempts = nextAttempts;
      if (nextAttempts >= MAX_OTP_ATTEMPTS) {
        user.resetOtpHash = undefined;
        user.resetOtpExpires = undefined;
      }
      await user.save();
      return res.status(400).json({
        message:
          nextAttempts >= MAX_OTP_ATTEMPTS
            ? 'Too many incorrect attempts. Please request a new verification code.'
            : 'Invalid verification code. Please check and try again.',
      });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetOtpHash = undefined;
    user.resetOtpExpires = undefined;
    user.resetOtpAttempts = 0;
    await user.save();

    await sendPasswordChangedEmail({
      to: user.email,
      name: user.name,
    });

    return res.status(200).json({
      message: 'Password updated successfully. You can now sign in.',
    });
  } catch (err) {
    next(err);
  }
};

const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

exports.updatePreferences = async (req, res, next) => {
  try {
    const body = req.body || {};
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'Account not found.' });

    const current = user.preferences ? user.preferences.toObject?.() || { ...user.preferences } : {};
    const nextPrefs = { ...current };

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
    await user.save();

    return res.json({ preferences: user.preferences, user: userPayload(user) });
  } catch (err) {
    next(err);
  }
};

exports.exportData = async (req, res, next) => {
  try {
    const user = req.user;
    const isManager = user.role === 'manager';
    const includeFamily = isManager && req.query.scope !== 'self';

    const family = await Family.findById(user.familyId).select('name createdAt').lean();

    const memberFilter = includeFamily
      ? { familyId: user.familyId }
      : { familyId: user.familyId, _id: user.memberId };

    const recordFilter = includeFamily
      ? { familyId: user.familyId }
      : { familyId: user.familyId, memberId: user.memberId };

    const [members, readings, medicines, appointments] = await Promise.all([
      Member.find(memberFilter).lean(),
      Reading.find(recordFilter).sort({ takenAt: -1 }).lean(),
      Medicine.find(recordFilter).lean(),
      Appointment.find(recordFilter).sort({ createdAt: -1 }).lean(),
    ]);

    const sanitizeDoc = (doc) => {
      if (!doc || typeof doc !== 'object') return doc;
      const { __v, passwordHash, resetOtpHash, resetOtpExpires, resetOtpAttempts, resetOtpLastSentAt, ...rest } = doc;
      return rest;
    };

    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'pehleCURE',
      scope: includeFamily ? 'family' : 'personal',
      account: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        preferences: user.preferences || {},
        createdAt: user.createdAt,
      },
      family: family ? { name: family.name, createdAt: family.createdAt } : null,
      profiles: members.map(sanitizeDoc),
      readings: readings.map(sanitizeDoc),
      medicines: medicines.map(sanitizeDoc),
      appointments: appointments.map(sanitizeDoc),
    };

    res.setHeader('Content-Disposition', `attachment; filename="pehleCURE-health-data-${new Date().toISOString().slice(0, 10)}.json"`);
    return res.json(payload);
  } catch (err) {
    next(err);
  }
};

exports.deleteAccount = async (req, res, next) => {
  try {
    const { password, confirmation } = req.body || {};
    if (confirmation !== 'DELETE') {
      return res.status(400).json({ message: 'Please type DELETE to confirm permanent account deletion.' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'Account not found.' });
    }

    const isGoogleOnlyAccount = Boolean(user.googleId && !user.passwordHash);
    if (!isGoogleOnlyAccount) {
      if (typeof password !== 'string' || !password) {
        return res.status(400).json({ message: 'Please enter your current password to confirm account deletion.' });
      }
      const validPassword = user.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false;
      if (!validPassword) {
        return res.status(400).json({ message: 'Incorrect password. Account deletion was cancelled.' });
      }
    }

    if (user.role === 'manager') {
      const famId = user.familyId;
      await Promise.all([
        Reading.deleteMany({ familyId: famId }),
        Medicine.deleteMany({ familyId: famId }),
        Appointment.deleteMany({ familyId: famId }),
        Alert.deleteMany({ familyId: famId }),
        Member.deleteMany({ familyId: famId }),
        User.deleteMany({ familyId: famId }),
        Family.findByIdAndDelete(famId),
      ]);
    } else {
      const targetMemberId = user.memberId;
      await Promise.all([
        targetMemberId ? Reading.deleteMany({ familyId: user.familyId, memberId: targetMemberId }) : Promise.resolve(),
        targetMemberId ? Medicine.deleteMany({ familyId: user.familyId, memberId: targetMemberId }) : Promise.resolve(),
        targetMemberId ? Appointment.deleteMany({ familyId: user.familyId, memberId: targetMemberId }) : Promise.resolve(),
        targetMemberId ? Alert.deleteMany({ familyId: user.familyId, memberId: targetMemberId }) : Promise.resolve(),
        targetMemberId ? Member.findByIdAndDelete(targetMemberId) : Promise.resolve(),
        User.findByIdAndDelete(user._id),
      ]);
    }

    return res.status(200).json({ deleted: true });
  } catch (err) {
    next(err);
  }
};