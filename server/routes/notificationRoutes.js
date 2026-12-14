const crypto = require('crypto');
const router = require('express').Router();
const mongoose = require('mongoose');
const { protect } = require('../middleware/auth');
const Member = require('../models/Member');
const PushSubscription = require('../models/PushSubscription');
const NotificationPreference = require('../models/NotificationPreference');
const {
  isPushConfigured,
  getVapidPublicKey,
  sendPushToUser,
} = require('../utils/pushService');
const {
  DEFAULT_THRESHOLDS,
  runScheduledNotifications,
} = require('../utils/notificationDispatcher');

const BLOCKED_HOST_RE =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|\[::1\]|172\.(1[6-9]|2\d|3[0-1])\.)/i;

function isValidPushEndpoint(endpoint) {
  if (typeof endpoint !== 'string') return false;
  const trimmed = endpoint.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (BLOCKED_HOST_RE.test(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

function clampNumber(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

async function getOrCreatePreference(user) {
  let pref = await NotificationPreference.findOne({ userId: user._id });
  if (!pref) {
    pref = await NotificationPreference.create({
      userId: user._id,
      familyId: user.familyId,
    });
  }
  return pref;
}

function serializePreferences(pref, isManager, accessibleMembers) {
  const existingRuleMap = new Map(
    (pref.memberRules || []).map((r) => [String(r.memberId), r])
  );

  const normalizedMemberRules = accessibleMembers.map((m) => {
    const mid = String(m._id);
    const existing = existingRuleMap.get(mid);
    return {
      memberId: mid,
      bpAlert: isManager ? (existing ? Boolean(existing.bpAlert) : true) : false,
      sugarAlert: existing ? Boolean(existing.sugarAlert) : true,
    };
  });

  const t = pref.thresholds || {};
  return {
    enabled: Boolean(pref.enabled),
    breakfastEnabled: Boolean(pref.breakfastEnabled),
    breakfastHourIST: Number(pref.breakfastHourIST ?? 8),
    routineEnabled: Boolean(pref.routineEnabled),
    routineHourIST: Number(pref.routineHourIST ?? 9),
    appointmentEnabled: Boolean(pref.appointmentEnabled),
    planExpiryEnabled: isManager ? Boolean(pref.planExpiryEnabled) : false,
    memberRules: normalizedMemberRules,
    thresholds: {
      bpLowSystolic: Number(t.bpLowSystolic ?? DEFAULT_THRESHOLDS.bpLowSystolic),
      bpLowDiastolic: Number(t.bpLowDiastolic ?? DEFAULT_THRESHOLDS.bpLowDiastolic),
      bpHighSystolic: Number(t.bpHighSystolic ?? DEFAULT_THRESHOLDS.bpHighSystolic),
      bpHighDiastolic: Number(t.bpHighDiastolic ?? DEFAULT_THRESHOLDS.bpHighDiastolic),
      sugarLow: Number(t.sugarLow ?? DEFAULT_THRESHOLDS.sugarLow),
      sugarHigh: Number(t.sugarHigh ?? DEFAULT_THRESHOLDS.sugarHigh),
    },
  };
}

// GET /api/notifications/vapid-public-key
router.get('/vapid-public-key', protect, (req, res) => {
  const configured = isPushConfigured();
  res.json({
    configured,
    publicKey: configured ? getVapidPublicKey() : null,
  });
});

// POST /api/notifications/subscribe
router.post('/subscribe', protect, async (req, res, next) => {
  try {
    const { subscription, deviceLabel } = req.body || {};
    const endpoint = subscription?.endpoint;
    const p256dh = subscription?.keys?.p256dh;
    const auth = subscription?.keys?.auth;

    if (!isValidPushEndpoint(endpoint)) {
      return res.status(400).json({ message: 'Valid HTTPS push endpoint is required' });
    }
    if (typeof p256dh !== 'string' || !p256dh.trim() || typeof auth !== 'string' || !auth.trim()) {
      return res.status(400).json({ message: 'Push subscription encryption keys are required' });
    }

    const cleanLabel =
      typeof deviceLabel === 'string' && deviceLabel.trim()
        ? deviceLabel.trim().slice(0, 80)
        : 'Web Device';
    const cleanUa = String(req.headers['user-agent'] || '').slice(0, 300);

    await PushSubscription.findOneAndUpdate(
      { endpoint: endpoint.trim() },
      {
        $set: {
          userId: req.user._id,
          familyId: req.user.familyId,
          endpoint: endpoint.trim(),
          keys: {
            p256dh: p256dh.trim(),
            auth: auth.trim(),
          },
          deviceLabel: cleanLabel,
          userAgent: cleanUa,
          active: true,
          lastUsedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    await getOrCreatePreference(req.user);

    const activeDeviceCount = await PushSubscription.countDocuments({
      userId: req.user._id,
      active: true,
    });

    res.status(201).json({ ok: true, activeDeviceCount });
  } catch (err) {
    next(err);
  }
});

// POST /api/notifications/unsubscribe
router.post('/unsubscribe', protect, async (req, res, next) => {
  try {
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : '';
    if (!endpoint) {
      return res.status(400).json({ message: 'Subscription endpoint is required' });
    }

    await PushSubscription.deleteOne({
      userId: req.user._id,
      endpoint,
    });

    const activeDeviceCount = await PushSubscription.countDocuments({
      userId: req.user._id,
      active: true,
    });

    res.json({ ok: true, activeDeviceCount });
  } catch (err) {
    next(err);
  }
});

// GET /api/notifications/preferences
router.get('/preferences', protect, async (req, res, next) => {
  try {
    const isManager = req.user.role === 'manager';
    const pref = await getOrCreatePreference(req.user);

    let accessibleMembers = [];
    if (isManager) {
      accessibleMembers = await Member.find({ familyId: req.user.familyId })
        .select('_id name relation gender dob avatarUrl hasLogin')
        .sort({ createdAt: 1 })
        .lean();
    } else if (req.user.memberId) {
      const selfMember = await Member.findOne({
        _id: req.user.memberId,
        familyId: req.user.familyId,
      })
        .select('_id name relation gender dob avatarUrl hasLogin')
        .lean();
      if (selfMember) accessibleMembers = [selfMember];
    }

    const activeDeviceCount = await PushSubscription.countDocuments({
      userId: req.user._id,
      active: true,
    });

    res.json({
      configured: isPushConfigured(),
      role: req.user.role,
      activeDeviceCount,
      preferences: serializePreferences(pref, isManager, accessibleMembers),
      members: accessibleMembers.map((m) => ({
        id: String(m._id),
        name: m.name,
        relation: m.relation || 'Family Member',
        gender: m.gender,
        dob: m.dob,
        avatarUrl: m.avatarUrl,
        hasLogin: Boolean(m.hasLogin),
      })),
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/notifications/preferences
router.put('/preferences', protect, async (req, res, next) => {
  try {
    const isManager = req.user.role === 'manager';
    const body = req.body || {};
    const pref = await getOrCreatePreference(req.user);

    if (typeof body.enabled === 'boolean') pref.enabled = body.enabled;
    if (typeof body.breakfastEnabled === 'boolean') {
      pref.breakfastEnabled = body.breakfastEnabled;
    }
    if (body.breakfastHourIST !== undefined) {
      pref.breakfastHourIST = clampNumber(body.breakfastHourIST, 6, 11, pref.breakfastHourIST);
    }
    if (typeof body.routineEnabled === 'boolean') {
      pref.routineEnabled = body.routineEnabled;
    }
    if (body.routineHourIST !== undefined) {
      pref.routineHourIST = clampNumber(body.routineHourIST, 7, 21, pref.routineHourIST);
    }
    if (typeof body.appointmentEnabled === 'boolean') {
      pref.appointmentEnabled = body.appointmentEnabled;
    }

    // Manager-only plan expiry toggle
    if (isManager && typeof body.planExpiryEnabled === 'boolean') {
      pref.planExpiryEnabled = body.planExpiryEnabled;
    }

    // Load accessible members for strict ownership & role validation
    let accessibleMembers = [];
    if (isManager) {
      accessibleMembers = await Member.find({ familyId: req.user.familyId })
        .select('_id name relation gender dob avatarUrl hasLogin')
        .sort({ createdAt: 1 })
        .lean();
    } else if (req.user.memberId) {
      const selfMember = await Member.findOne({
        _id: req.user.memberId,
        familyId: req.user.familyId,
      })
        .select('_id name relation gender dob avatarUrl hasLogin')
        .lean();
      if (selfMember) accessibleMembers = [selfMember];
    }

    const allowedMemberIdSet = new Set(accessibleMembers.map((m) => String(m._id)));

    if (Array.isArray(body.memberRules)) {
      const nextRules = [];
      const seen = new Set();

      for (const rawRule of body.memberRules) {
        const mid = String(rawRule?.memberId || '').trim();
        if (!mongoose.Types.ObjectId.isValid(mid)) continue;
        if (!allowedMemberIdSet.has(mid) || seen.has(mid)) continue;
        seen.add(mid);

        nextRules.push({
          memberId: new mongoose.Types.ObjectId(mid),
          // Members cannot enable BP alerts (Manager-only clinical policy)
          bpAlert: isManager ? Boolean(rawRule?.bpAlert) : false,
          sugarAlert: Boolean(rawRule?.sugarAlert),
        });
      }

      pref.memberRules = nextRules;
    }

    // Manager-only custom vital thresholds with clinically safe validation
    if (isManager && body.thresholds && typeof body.thresholds === 'object') {
      const t = body.thresholds;
      const bpLowSystolic = clampNumber(
        t.bpLowSystolic,
        50,
        130,
        DEFAULT_THRESHOLDS.bpLowSystolic
      );
      const bpHighSystolic = clampNumber(
        t.bpHighSystolic,
        110,
        220,
        DEFAULT_THRESHOLDS.bpHighSystolic
      );
      const bpLowDiastolic = clampNumber(
        t.bpLowDiastolic,
        30,
        90,
        DEFAULT_THRESHOLDS.bpLowDiastolic
      );
      const bpHighDiastolic = clampNumber(
        t.bpHighDiastolic,
        70,
        140,
        DEFAULT_THRESHOLDS.bpHighDiastolic
      );
      const sugarLow = clampNumber(t.sugarLow, 40, 140, DEFAULT_THRESHOLDS.sugarLow);
      const sugarHigh = clampNumber(t.sugarHigh, 120, 400, DEFAULT_THRESHOLDS.sugarHigh);

      if (bpLowSystolic >= bpHighSystolic) {
        return res
          .status(400)
          .json({ message: 'Low Systolic BP must be lower than High Systolic BP' });
      }
      if (bpLowDiastolic >= bpHighDiastolic) {
        return res
          .status(400)
          .json({ message: 'Low Diastolic BP must be lower than High Diastolic BP' });
      }
      if (sugarLow >= sugarHigh) {
        return res
          .status(400)
          .json({ message: 'Low Blood Sugar must be lower than High Blood Sugar' });
      }

      pref.thresholds = {
        bpLowSystolic,
        bpLowDiastolic,
        bpHighSystolic,
        bpHighDiastolic,
        sugarLow,
        sugarHigh,
      };
    }

    await pref.save();

    const activeDeviceCount = await PushSubscription.countDocuments({
      userId: req.user._id,
      active: true,
    });

    res.json({
      ok: true,
      configured: isPushConfigured(),
      role: req.user.role,
      activeDeviceCount,
      preferences: serializePreferences(pref, isManager, accessibleMembers),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/notifications/test
router.post('/test', protect, async (req, res, next) => {
  try {
    if (!isPushConfigured()) {
      return res.status(503).json({
        message: 'Push notifications are not configured on the server yet (missing VAPID keys).',
      });
    }

    const result = await sendPushToUser(req.user._id, {
      title: 'pehleCURE Alerts Active ✓',
      body: 'Real-time family care alerts & daily reminders are ready on this device.',
      tag: 'pehlecure-test',
      url: '/#/settings',
      urgency: 'normal',
    });

    if (result.sent === 0) {
      return res.status(400).json({
        message: 'No active push subscription found for your account. Enable push alerts first.',
      });
    }

    res.json({ ok: true, sent: result.sent });
  } catch (err) {
    next(err);
  }
});

// POST /api/notifications/run-scheduled (Cron-secret protected, NO JWT)
router.post('/run-scheduled', async (req, res, next) => {
  try {
    const expectedSecret = (process.env.CRON_SECRET || '').trim();
    const providedSecret = String(req.headers['x-cron-secret'] || '').trim();

    if (!expectedSecret || !providedSecret) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const expectedBuf = Buffer.from(expectedSecret, 'utf8');
    const providedBuf = Buffer.from(providedSecret, 'utf8');

    if (
      expectedBuf.length !== providedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const sent = await runScheduledNotifications();
    res.json({ ok: true, sent });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
