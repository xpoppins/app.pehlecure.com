const PushSubscription = require('../models/PushSubscription');

let webpush = null;
try {
  webpush = require('web-push');
} catch {
  webpush = null;
}

const DEFAULT_PUSH_ICON = '/icons/android/launchericon-192x192.png';

let vapidInitialized = false;
let vapidMissingWarned = false;

function getVapidPublicKey() {
  const key = (process.env.VAPID_PUBLIC_KEY || '').trim();
  return key || null;
}

function ensureVapidConfigured() {
  if (!webpush) {
    if (!vapidMissingWarned) {
      vapidMissingWarned = true;
      console.info('[pushService] web-push module unavailable — push dispatch disabled.');
    }
    return false;
  }

  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:support@pehlecure.com').trim();

  if (!publicKey || !privateKey) {
    if (!vapidMissingWarned) {
      vapidMissingWarned = true;
      console.info(
        '[pushService] VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY not configured — Web Push notifications are running in no-op mode.'
      );
    }
    return false;
  }

  if (!vapidInitialized) {
    try {
      webpush.setVapidDetails(subject, publicKey, privateKey);
      vapidInitialized = true;
    } catch (err) {
      if (!vapidMissingWarned) {
        vapidMissingWarned = true;
        console.info('[pushService] Invalid VAPID configuration — Web Push disabled:', err.message);
      }
      return false;
    }
  }

  return true;
}

function isPushConfigured() {
  return ensureVapidConfigured();
}

async function sendPushToUser(userId, payload) {
  if (!userId || !ensureVapidConfigured()) {
    return { sent: 0, failed: 0, removed: 0, skipped: true };
  }

  const subscriptions = await PushSubscription.find({
    userId,
    active: true,
  }).lean();

  if (!subscriptions.length) {
    return { sent: 0, failed: 0, removed: 0, skipped: false };
  }

  const isHighUrgency =
    payload?.urgency === 'high' || payload?.tag === 'pehlecure-test';

  const normalizedPayload = JSON.stringify({
    title: String(payload?.title || 'pehleCURE'),
    body: String(payload?.body || ''),
    tag: String(payload?.tag || 'pehlecure-alert'),
    url: typeof payload?.url === 'string' && payload.url.startsWith('/') ? payload.url : '/#/',
    icon: payload?.icon || DEFAULT_PUSH_ICON,
    badge: payload?.badge || DEFAULT_PUSH_ICON,
    urgency: isHighUrgency ? 'high' : 'normal',
  });

  const sendOptions = isHighUrgency
    ? { urgency: 'high', TTL: 120 }
    : { urgency: 'normal', TTL: 14400 };

  let sent = 0;
  let failed = 0;
  const staleIds = [];
  const successIds = [];

  const results = await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.keys.p256dh,
              auth: sub.keys.auth,
            },
          },
          normalizedPayload,
          sendOptions
        );
        return { ok: true, id: sub._id };
      } catch (err) {
        const statusCode = err?.statusCode || err?.status;
        return { ok: false, id: sub._id, statusCode };
      }
    })
  );

  for (const res of results) {
    if (res.status === 'fulfilled' && res.value?.ok) {
      sent += 1;
      successIds.push(res.value.id);
    } else {
      failed += 1;
      const statusCode = res.status === 'fulfilled' ? res.value?.statusCode : undefined;
      const id = res.status === 'fulfilled' ? res.value?.id : undefined;
      if (id && (statusCode === 404 || statusCode === 410)) {
        staleIds.push(id);
      }
    }
  }

  if (staleIds.length > 0) {
    await PushSubscription.deleteMany({ _id: { $in: staleIds } }).catch(() => {});
  }
  if (successIds.length > 0) {
    await PushSubscription.updateMany(
      { _id: { $in: successIds } },
      { $set: { lastUsedAt: new Date() } }
    ).catch(() => {});
  }

  return { sent, failed, removed: staleIds.length, skipped: false };
}

module.exports = {
  DEFAULT_PUSH_ICON,
  isPushConfigured,
  getVapidPublicKey,
  sendPushToUser,
};
