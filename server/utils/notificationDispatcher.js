const User = require('../models/User');
const Family = require('../models/Family');
const Member = require('../models/Member');
const Reading = require('../models/Reading');
const Appointment = require('../models/Appointment');
const PushSubscription = require('../models/PushSubscription');
const NotificationPreference = require('../models/NotificationPreference');
const { isPushConfigured, sendPushToUser } = require('./pushService');

const DEFAULT_THRESHOLDS = Object.freeze({
  bpLowSystolic: 90,
  bpLowDiastolic: 60,
  bpHighSystolic: 140,
  bpHighDiastolic: 90,
  sugarLow: 70,
  sugarHigh: 200,
});

const BREAKFAST_TIPS = [
  {
    title: 'Healthy Breakfast Idea: Moong Dal Chilla',
    body: 'Try protein-rich moong dal chilla with fresh mint chutney — gentle on blood sugar and low in sodium.',
  },
  {
    title: 'Healthy Breakfast Idea: Vegetable Oats Upma',
    body: 'Warm vegetable oats upma with light seasoning supports steady morning energy and healthy BP.',
  },
  {
    title: 'Healthy Breakfast Idea: Sprouted Moong Salad',
    body: 'Sprouted moong with cucumber, tomato, and lemon offers fiber and potassium for heart wellness.',
  },
  {
    title: 'Healthy Breakfast Idea: Besan Chilla & Curd',
    body: 'Chickpea flour chilla paired with plain homemade curd keeps blood sugar balanced through the morning.',
  },
  {
    title: 'Healthy Breakfast Idea: Ragi Dosa & Sambar',
    body: 'Finger millet (ragi) dosa with vegetable sambar delivers calcium and slow-release energy.',
  },
  {
    title: 'Healthy Breakfast Idea: Light Poha with Peanuts',
    body: 'Flattened rice poha with curry leaves, roasted peanuts, and lemon — keep salt minimal for BP care.',
  },
  {
    title: 'Healthy Breakfast Idea: Vegetable Dalia Khichdi',
    body: 'Broken wheat dalia cooked with carrots and peas is high-fiber and comforting for elders.',
  },
  {
    title: 'Healthy Breakfast Idea: Methi Thepla & Curd',
    body: 'Fenugreek leaves in whole-wheat methi thepla help support healthy blood sugar levels.',
  },
  {
    title: 'Healthy Breakfast Idea: Steamed Idli & Sambar',
    body: 'Soft steamed idlis with lentil sambar provide light, easy-to-digest morning nourishment.',
  },
  {
    title: 'Healthy Breakfast Idea: Paneer Bhurji & Multigrain Toast',
    body: 'Lightly spiced homemade paneer bhurji keeps you fuller longer without spiking glucose.',
  },
  {
    title: 'Healthy Breakfast Idea: Rava Vegetable Uttapam',
    body: 'Topped with onions, capsicum, and tomatoes — a colorful, heart-friendly Indian breakfast.',
  },
  {
    title: 'Healthy Breakfast Idea: Oats & Chia Porridge',
    body: 'Unsweetened oats with chia seeds, cinnamon, and a few almonds support steady cholesterol and BP.',
  },
  {
    title: 'Healthy Breakfast Idea: Lauki & Moong Paratha',
    body: 'Bottle gourd stuffed whole-wheat paratha with plain curd — hydrating, light, and diabetes-friendly.',
  },
  {
    title: 'Healthy Breakfast Idea: Boiled Chana Chaat',
    body: 'Black chana tossed with onion, coriander, and lemon gives steady plant protein and fiber.',
  },
];

function getISTParts(date = new Date()) {
  const dateFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const hourFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  });

  const todayIST = dateFormatter.format(date); // YYYY-MM-DD
  const rawHour = Number(hourFormatter.format(date));
  const currentHourIST = Number.isFinite(rawHour) ? rawHour % 24 : 0;

  return { todayIST, currentHourIST };
}

function getDayIndexIST(todayIST) {
  const parts = todayIST.split('-').map(Number);
  if (parts.length !== 3) return 0;
  const utcMs = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.floor(utcMs / (1000 * 60 * 60 * 24));
}

function resolveThresholds(pref) {
  const t = pref?.thresholds || {};
  return {
    bpLowSystolic: Number.isFinite(Number(t.bpLowSystolic))
      ? Number(t.bpLowSystolic)
      : DEFAULT_THRESHOLDS.bpLowSystolic,
    bpLowDiastolic: Number.isFinite(Number(t.bpLowDiastolic))
      ? Number(t.bpLowDiastolic)
      : DEFAULT_THRESHOLDS.bpLowDiastolic,
    bpHighSystolic: Number.isFinite(Number(t.bpHighSystolic))
      ? Number(t.bpHighSystolic)
      : DEFAULT_THRESHOLDS.bpHighSystolic,
    bpHighDiastolic: Number.isFinite(Number(t.bpHighDiastolic))
      ? Number(t.bpHighDiastolic)
      : DEFAULT_THRESHOLDS.bpHighDiastolic,
    sugarLow: Number.isFinite(Number(t.sugarLow))
      ? Number(t.sugarLow)
      : DEFAULT_THRESHOLDS.sugarLow,
    sugarHigh: Number.isFinite(Number(t.sugarHigh))
      ? Number(t.sugarHigh)
      : DEFAULT_THRESHOLDS.sugarHigh,
  };
}

function findMemberRule(pref, memberIdStr) {
  const rules = Array.isArray(pref?.memberRules) ? pref.memberRules : [];
  return rules.find((r) => String(r.memberId) === memberIdStr) || null;
}

/**
 * Non-blocking real-time vital push dispatcher.
 * Triggered strictly AFTER Reading.create() succeeds — never throws.
 */
async function dispatchVitalPushAsync(reading, member, familyId) {
  try {
    if (!isPushConfigured() || !reading || !member || !familyId) return;
    if (reading.type !== 'bp' && reading.type !== 'sugar') return;

    const memberIdStr = String(member._id || member.id);
    const memberName = member.name || 'Family Member';

    const familyUsers = await User.find({ familyId })
      .select('_id role memberId')
      .lean();
    if (!familyUsers.length) return;

    const userIds = familyUsers.map((u) => u._id);
    const prefs = await NotificationPreference.find({ userId: { $in: userIds } }).lean();
    const prefByUser = new Map(prefs.map((p) => [String(p.userId), p]));

    const managerUser = familyUsers.find((u) => u.role === 'manager');
    const managerThresholds = resolveThresholds(
      managerUser ? prefByUser.get(String(managerUser._id)) : null
    );

    if (reading.type === 'bp') {
      const systolic = Number(reading.systolic);
      const diastolic = Number(reading.diastolic);
      if (!Number.isFinite(systolic) || !Number.isFinite(diastolic)) return;

      // Rule 1: Blood Pressure alerts go strictly to FAMILY MANAGER ONLY
      const managers = familyUsers.filter((u) => u.role === 'manager');
      await Promise.allSettled(
        managers.map(async (mgr) => {
          const pref = prefByUser.get(String(mgr._id));
          if (pref && pref.enabled === false) return;

          const rule = findMemberRule(pref, memberIdStr);
          if (rule && rule.bpAlert === false) return;

          const th = resolveThresholds(pref);
          const isLow = systolic < th.bpLowSystolic || diastolic < th.bpLowDiastolic;
          const isHigh = systolic >= th.bpHighSystolic || diastolic >= th.bpHighDiastolic;
          if (!isLow && !isHigh) return;

          const severity = isHigh ? 'High' : 'Low';
          await sendPushToUser(mgr._id, {
            title: `BP Alert: ${memberName} (${systolic}/${diastolic} mmHg)`,
            body: `${severity} BP reading logged. Tap to review ${memberName}'s vitals.`,
            tag: `bp-alert-${memberIdStr}`,
            url: '/#/track',
            urgency: 'high',
          });
        })
      );
      return;
    }

    if (reading.type === 'sugar') {
      const value = Number(reading.sugar);
      if (!Number.isFinite(value)) return;

      // Rule 2: Blood Sugar alerts go to FAMILY MANAGER + CONCERNED MEMBER (if separate user)
      const recipients = familyUsers.filter((u) => {
        if (u.role === 'manager') return true;
        const matchesUser = member.userId && String(u._id) === String(member.userId);
        const matchesMember = u.memberId && String(u.memberId) === memberIdStr;
        return Boolean(matchesUser || matchesMember);
      });

      await Promise.allSettled(
        recipients.map(async (recipient) => {
          const pref = prefByUser.get(String(recipient._id));
          if (pref && pref.enabled === false) return;

          const rule = findMemberRule(pref, memberIdStr);
          if (rule && rule.sugarAlert === false) return;

          // Managers use their own thresholds; regular members inherit family manager's care thresholds
          const th =
            recipient.role === 'manager' ? resolveThresholds(pref) : managerThresholds;

          const isLow = value < th.sugarLow;
          const isHigh = value >= th.sugarHigh;
          if (!isLow && !isHigh) return;

          const rangeText = isHigh ? `High (>=${th.sugarHigh})` : `Low (<${th.sugarLow})`;
          await sendPushToUser(recipient._id, {
            title: `Blood Sugar Alert: ${memberName} (${value} mg/dL)`,
            body: `${rangeText} sugar reading logged. Tap to review.`,
            tag: `sugar-alert-${memberIdStr}`,
            url: '/#/track',
            urgency: 'high',
          });
        })
      );
    }
  } catch (err) {
    console.info('[notificationDispatcher] Vital push skipped:', err?.message || err);
  }
}

function parseAppointmentDate(appt) {
  if (appt.at) {
    const d = new Date(appt.at);
    if (!Number.isNaN(d.getTime())) return d;
  }
  if (appt.date) {
    const timePart =
      typeof appt.time === 'string' && /^\d{1,2}:\d{2}/.test(appt.time.trim())
        ? appt.time.trim().slice(0, 5)
        : '09:00';
    const candidate = new Date(`${appt.date}T${timePart}:00+05:30`);
    if (!Number.isNaN(candidate.getTime())) return candidate;
  }
  return null;
}

/**
 * IST-aware scheduled notifications dispatcher (invoked by cron).
 */
async function runScheduledNotifications() {
  const sent = {
    breakfast: 0,
    routine: 0,
    planExpiry: 0,
    appointments: 0,
  };

  if (!isPushConfigured()) {
    return { ...sent, pushConfigured: false };
  }

  const now = new Date();
  const { todayIST, currentHourIST } = getISTParts(now);

  // Quiet Hours Safety: never send scheduled non-urgent notifications before 7 AM or after 10 PM IST
  if (currentHourIST < 7 || currentHourIST >= 22) {
    return { ...sent, skippedQuietHours: true, currentHourIST, todayIST };
  }

  const activeUserIds = await PushSubscription.distinct('userId', { active: true });
  if (!activeUserIds.length) {
    return { ...sent, currentHourIST, todayIST };
  }

  const users = await User.find({ _id: { $in: activeUserIds } })
    .select('_id name role familyId memberId')
    .lean();

  const familyIds = [...new Set(users.map((u) => String(u.familyId)).filter(Boolean))];
  const families = await Family.find({ _id: { $in: familyIds } })
    .select('_id name premiumUntil')
    .lean();
  const familyById = new Map(families.map((f) => [String(f._id), f]));

  const existingPrefs = await NotificationPreference.find({
    userId: { $in: activeUserIds },
  });
  const prefByUserId = new Map(existingPrefs.map((p) => [String(p.userId), p]));

  const todayStartIST = new Date(`${todayIST}T00:00:00+05:30`);
  const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tipIndex = getDayIndexIST(todayIST) % BREAKFAST_TIPS.length;

  for (const user of users) {
    try {
      let pref = prefByUserId.get(String(user._id));
      if (!pref) {
        pref = await NotificationPreference.create({
          userId: user._id,
          familyId: user.familyId,
        });
        prefByUserId.set(String(user._id), pref);
      }

      if (!pref.enabled) continue;

      let prefDirty = false;

      // 1) Healthy Breakfast Tips
      const breakfastHour = Math.floor(Number(pref.breakfastHourIST ?? 8));
      if (
        pref.breakfastEnabled &&
        currentHourIST === breakfastHour &&
        pref.lastBreakfastDateIST !== todayIST
      ) {
        const tip = BREAKFAST_TIPS[tipIndex];
        const res = await sendPushToUser(user._id, {
          title: tip.title,
          body: tip.body,
          tag: `breakfast-${todayIST}`,
          url: '/#/food-guide',
          urgency: 'normal',
        });
        if (res.sent > 0) {
          sent.breakfast += 1;
          pref.lastBreakfastDateIST = todayIST;
          prefDirty = true;
        }
      }

      // 2) Daily Routine Vitals Check (With Smart Skip if already logged today)
      const routineHour = Math.floor(Number(pref.routineHourIST ?? 9));
      if (
        pref.routineEnabled &&
        currentHourIST === routineHour &&
        pref.lastRoutineDateIST !== todayIST
      ) {
        let alreadyLoggedToday = false;
        if (user.memberId) {
          const existingReading = await Reading.exists({
            memberId: user.memberId,
            takenAt: { $gte: todayStartIST },
          });
          alreadyLoggedToday = Boolean(existingReading);
        }

        if (alreadyLoggedToday) {
          pref.lastRoutineDateIST = todayIST;
          prefDirty = true;
        } else {
          const res = await sendPushToUser(user._id, {
            title: 'Daily Routine Check',
            body: "Take 30 seconds to log today's BP, Sugar, or Weight on pehleCURE.",
            tag: `routine-${todayIST}`,
            url: '/#/add-reading',
            urgency: 'normal',
          });
          if (res.sent > 0) {
            sent.routine += 1;
            pref.lastRoutineDateIST = todayIST;
            prefDirty = true;
          }
        }
      }

      // 3) Plan / Subscription Expiry Reminders (Manager-Only, 9 AM - 8 PM IST)
      if (
        user.role === 'manager' &&
        pref.planExpiryEnabled &&
        currentHourIST >= 9 &&
        currentHourIST <= 20
      ) {
        const family = familyById.get(String(user.familyId));
        if (family?.premiumUntil) {
          const expiryDate = new Date(family.premiumUntil);
          if (!Number.isNaN(expiryDate.getTime())) {
            const daysLeft = Math.ceil(
              (expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
            );
            const expiryKeyPrefix = expiryDate.toISOString().slice(0, 10);

            let milestone = null;
            let title = '';
            let body = '';

            if (daysLeft <= 15 && daysLeft > 7) {
              milestone = `${expiryKeyPrefix}:15d`;
              title = `Your pehleCURE PRO plan renews in ${daysLeft} days`;
              body =
                'Renew early to keep unlimited family vitals & reports active without interruption.';
            } else if (daysLeft <= 7 && daysLeft > 3) {
              milestone = `${expiryKeyPrefix}:7d`;
              title = '7 days left on pehleCURE PRO';
              body = 'Your family PRO access ends soon. Tap to extend in seconds.';
            } else if (daysLeft <= 3 && daysLeft > 1) {
              milestone = `${expiryKeyPrefix}:3d`;
              title = '3 days left on pehleCURE PRO';
              body = "Keep your family's care vault and alerts uninterrupted.";
            } else if (daysLeft === 1) {
              milestone = `${expiryKeyPrefix}:1d`;
              title = 'pehleCURE PRO expires tomorrow';
              body = 'Tap to renew your family plan today.';
            } else if (daysLeft === 0) {
              milestone = `${expiryKeyPrefix}:expired`;
              title = 'Your pehleCURE PRO plan has ended';
              body = 'Renew anytime to restore unlimited family tracking.';
            }

            if (
              milestone &&
              !(pref.notifiedPlanMilestones || []).includes(milestone)
            ) {
              const res = await sendPushToUser(user._id, {
                title,
                body,
                tag: `plan-expiry-${milestone}`,
                url: '/#/settings',
                urgency: 'normal',
              });
              if (res.sent > 0) {
                sent.planExpiry += 1;
                pref.notifiedPlanMilestones = [
                  ...(pref.notifiedPlanMilestones || []),
                  milestone,
                ].slice(-20);
                prefDirty = true;
              }
            }
          }
        }
      }

      // 4) Upcoming Doctor Appointment Reminder (24-Hour Notice)
      if (pref.appointmentEnabled) {
        const apptFilter =
          user.role === 'manager'
            ? { familyId: user.familyId, status: 'scheduled' }
            : user.memberId
              ? { familyId: user.familyId, memberId: user.memberId, status: 'scheduled' }
              : null;

        if (apptFilter) {
          const appts = await Appointment.find(apptFilter)
            .select('_id doctorName doctor date time at memberId')
            .lean();

          const notifiedSet = new Set(pref.notifiedAppointmentIds || []);
          const memberCache = new Map();

          for (const appt of appts) {
            const apptId = String(appt._id);
            if (notifiedSet.has(apptId)) continue;

            const scheduledAt = parseAppointmentDate(appt);
            if (!scheduledAt) continue;
            if (scheduledAt <= now || scheduledAt > next24h) continue;

            let memberLabel = '';
            if (appt.memberId) {
              const mid = String(appt.memberId);
              if (!memberCache.has(mid)) {
                const mDoc = await Member.findById(mid).select('name').lean();
                memberCache.set(mid, mDoc?.name || '');
              }
              memberLabel = memberCache.get(mid) || '';
            }

            const docName = appt.doctorName || appt.doctor || 'Doctor';
            const timeLabel = appt.time ? ` at ${appt.time}` : '';
            const res = await sendPushToUser(user._id, {
              title: `Upcoming Doctor Visit: ${docName}`,
              body: `${memberLabel ? `${memberLabel} has` : 'You have'} an appointment within 24 hours (${appt.date}${timeLabel}). Tap to review.`,
              tag: `appt-${apptId}`,
              url: '/#/consult',
              urgency: 'normal',
            });

            if (res.sent > 0) {
              sent.appointments += 1;
              notifiedSet.add(apptId);
              pref.notifiedAppointmentIds = Array.from(notifiedSet).slice(-50);
              prefDirty = true;
            }
          }
        }
      }

      if (prefDirty) {
        await pref.save();
      }
    } catch (userErr) {
      console.info(
        '[notificationDispatcher] Scheduled dispatch error for user:',
        userErr?.message || userErr
      );
    }
  }

  return { ...sent, currentHourIST, todayIST };
}

module.exports = {
  DEFAULT_THRESHOLDS,
  dispatchVitalPushAsync,
  runScheduledNotifications,
};
