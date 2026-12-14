const Family = require('../models/Family');
const Member = require('../models/Member');
const User = require('../models/User');
const Reading = require('../models/Reading');
const Medicine = require('../models/Medicine');
const Appointment = require('../models/Appointment');
const Alert = require('../models/Alert');

exports.getFamily = async (req, res, next) => {
  try {
    const family = await Family.findById(req.user.familyId);
    res.json(family);
  } catch (err) { next(err); }
};

exports.regenerateCode = async (req, res, next) => {
  try {
    const family = await Family.findById(req.user.familyId);
    family.inviteCode = require('crypto').randomBytes(3).toString('hex').toUpperCase();
    await family.save();
    res.json(family);
  } catch (err) { next(err); }
};

exports.getMembers = async (req, res, next) => {
  try {
    const members = await Member.find({ familyId: req.user.familyId });
    res.json(members);
  } catch (err) { next(err); }
};

exports.addMember = async (req, res, next) => {
  try {
    const body = req.body || {};
    const payload = {
      familyId: req.user.familyId,
      name: typeof body.name === 'string' ? body.name.trim() : '',
      relation: typeof body.relation === 'string' ? body.relation.trim() : '',
      conditions: Array.isArray(body.conditions) ? body.conditions : [],
      goals: Array.isArray(body.goals) ? body.goals : [],
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
      hasLogin: false,
    };

    if (body.gender === 'male' || body.gender === 'female' || body.gender === 'other') {
      payload.gender = body.gender;
    }

    if (body.dob && typeof body.dob === 'string' && body.dob.trim()) {
      const parsedDob = new Date(body.dob.trim());
      if (!Number.isNaN(parsedDob.getTime())) {
        payload.dob = parsedDob;
      }
    }

    if (body.heightCm !== undefined && body.heightCm !== null && body.heightCm !== '') {
      const parsedHeight = Number(body.heightCm);
      if (Number.isFinite(parsedHeight) && parsedHeight > 0) {
        payload.heightCm = parsedHeight;
      }
    }

    if (body.emergencyContact && (body.emergencyContact.name || body.emergencyContact.phone)) {
      payload.emergencyContact = {
        name: typeof body.emergencyContact.name === 'string' ? body.emergencyContact.name.trim() : '',
        phone: typeof body.emergencyContact.phone === 'string' ? body.emergencyContact.phone.trim() : '',
        relation: typeof body.emergencyContact.relation === 'string' ? body.emergencyContact.relation.trim() : '',
      };
    }

    if (typeof body.avatarUrl === 'string' && body.avatarUrl.trim()) {
      payload.avatarUrl = body.avatarUrl.trim();
    }

    const member = await Member.create(payload);
    res.status(201).json(member);
  } catch (err) { next(err); }
};

exports.updateMember = async (req, res, next) => {
  try {
    const { checkMemberAccess } = require('../utils/access');
    const access = await checkMemberAccess(req.user, req.params.id);
    if (!access.ok) return res.status(access.status).json({ message: access.message });
    const member = await Member.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(member);
  } catch (err) { next(err); }
};

exports.deleteMember = async (req, res, next) => {
  try {
    const { checkMemberAccess } = require('../utils/access');
    const access = await checkMemberAccess(req.user, req.params.id);
    if (!access.ok) return res.status(access.status).json({ message: access.message });
    await Reading.deleteMany({ memberId: req.params.id });
    await Medicine.deleteMany({ memberId: req.params.id });
    await Appointment.deleteMany({ memberId: req.params.id });
    await Member.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (err) { next(err); }
};

exports.createMemberLogin = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const member = await Member.findById(req.params.id);
    if (!member) return res.status(404).json({ message: 'Member not found' });
    const passwordHash = await require('bcryptjs').hash(password, 10);
    const user = await User.create({
      name: member.name, email, passwordHash, role: 'member', familyId: member.familyId, memberId: member._id,
    });
    member.userId = user._id;
    member.hasLogin = true;
    await member.save();
    res.status(201).json(user);
  } catch (err) { next(err); }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { password } = req.body;
    const member = await Member.findById(req.params.id);
    if (!member || !member.userId) return res.status(404).json({ message: 'Member not found' });
    const user = await User.findById(member.userId);
    user.passwordHash = await require('bcryptjs').hash(password, 10);
    await user.save();
    res.json({ message: 'Password reset' });
  } catch (err) { next(err); }
};

exports.getAlerts = async (req, res, next) => {
  try {
    const alerts = await Alert.find({ familyId: req.user.familyId }).sort({ createdAt: -1 });
    res.json(alerts);
  } catch (err) { next(err); }
};

exports.dismissAlert = async (req, res, next) => {
  try {
    await Alert.findByIdAndDelete(req.params.id);
    res.json({ message: 'Dismissed' });
  } catch (err) { next(err); }
};

function computeOverviewAgeGroup(dob) {
  if (!dob) return 'unknown';
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return 'unknown';
  const now = new Date();
  let age = now.getFullYear() - parsed.getFullYear();
  const m = now.getMonth() - parsed.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < parsed.getDate())) {
    age -= 1;
  }
  if (age < 0 || age > 120) return 'unknown';
  if (age >= 60) return 'senior';
  if (age >= 38) return 'adult';
  if (age >= 15) return 'young';
  return 'child';
}

function mapReadingStatusToOverview(status) {
  if (status === 'red') return 'critical';
  if (status === 'amber' || status === 'yellow') return 'watch';
  if (status === 'green') return 'optimal';
  return 'awaiting';
}

exports.getTreeOverview = async (req, res, next) => {
  try {
    const familyId = req.user.familyId;
    const [family, rawMembers, managerUsers, latestReadings] = await Promise.all([
      Family.findById(familyId).select('name managerId').lean(),
      Member.find({ familyId }).select('_id name relation gender dob userId').lean(),
      User.find({ familyId, role: 'manager' }).select('_id memberId').lean(),
      Reading.aggregate([
        { $match: { familyId: familyId } },
        { $sort: { takenAt: -1 } },
        {
          $group: {
            _id: '$memberId',
            status: { $first: '$status' },
            takenAt: { $first: '$takenAt' },
          },
        },
      ]),
    ]);

    const managerUserIds = new Set(managerUsers.map((u) => String(u._id)));
    const managerMemberIds = new Set(
      managerUsers.map((u) => (u.memberId ? String(u.memberId) : '')).filter(Boolean)
    );
    if (family?.managerId) {
      managerUserIds.add(String(family.managerId));
    }

    const latestByMemberId = new Map();
    latestReadings.forEach((r) => {
      latestByMemberId.set(String(r._id), r);
    });

    const selfMemberId = req.user.memberId ? String(req.user.memberId) : null;

    const overviewMembers = rawMembers.map((m) => {
      const idStr = String(m._id);
      const latest = latestByMemberId.get(idStr);
      const isMemberManager =
        managerMemberIds.has(idStr) ||
        (m.userId ? managerUserIds.has(String(m.userId)) : false);
      const isSelf = Boolean(selfMemberId && idStr === selfMemberId);

      return {
        _id: idStr,
        id: idStr,
        name: m.name,
        relation: m.relation || 'Family Member',
        gender: m.gender || 'other',
        ageGroup: computeOverviewAgeGroup(m.dob),
        isManager: isMemberManager,
        isSelf,
        overviewStatus: mapReadingStatusToOverview(latest?.status),
        lastActiveAt: latest?.takenAt ? new Date(latest.takenAt).toISOString() : null,
      };
    });

    res.json({
      familyName: family?.name || 'My Family',
      members: overviewMembers,
    });
  } catch (err) {
    next(err);
  }
};