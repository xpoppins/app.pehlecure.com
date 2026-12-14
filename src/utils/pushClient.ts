import * as api from '../services/apiClient';

export type DevicePushState =
  | 'unsupported'
  | 'ios-needs-install'
  | 'denied'
  | 'subscribed'
  | 'unsubscribed';

export interface SubscribeDeviceResult {
  ok: boolean;
  state: DevicePushState;
  activeDeviceCount?: number;
  reason?: 'unsupported' | 'ios-needs-install' | 'not-configured' | 'denied' | 'error';
  message?: string;
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const iOSUa = /iPad|iPhone|iPod/i.test(ua);
  const iPadOs = navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
  return iOSUa || iPadOs;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia?.('(display-mode: standalone)')?.matches === true
  );
}

export function isIosSafariNotStandalone(): boolean {
  return isIosDevice() && !isStandalonePwa();
}

export function isPushSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function getFriendlyDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Device';
  const ua = navigator.userAgent || '';

  let platform = 'Desktop';
  if (/iPhone/i.test(ua)) platform = 'iPhone';
  else if (/iPad/i.test(ua)) platform = 'iPad';
  else if (/Android/i.test(ua)) platform = 'Android';
  else if (/Mac/i.test(ua)) platform = 'Mac';
  else if (/Windows/i.test(ua)) platform = 'Windows';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  return `${platform} · ${browser}`;
}

async function getReadyRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) {
      return existing;
    }
    // Race navigator.serviceWorker.ready with a short timeout so dev/unsupported contexts never hang
    const ready = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 5000)),
    ]);
    return ready;
  } catch {
    return null;
  }
}

export async function getCurrentDeviceSubscriptionState(): Promise<DevicePushState> {
  if (isIosSafariNotStandalone()) return 'ios-needs-install';
  if (!isPushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';

  const reg = await getReadyRegistration();
  if (!reg || !reg.pushManager) return 'unsubscribed';

  try {
    const sub = await reg.pushManager.getSubscription();
    return sub && Notification.permission === 'granted' ? 'subscribed' : 'unsubscribed';
  } catch {
    return 'unsubscribed';
  }
}

export async function subscribeThisDevice(): Promise<SubscribeDeviceResult> {
  if (isIosSafariNotStandalone()) {
    return {
      ok: false,
      state: 'ios-needs-install',
      reason: 'ios-needs-install',
      message: 'Tap Share -> Add to Home Screen first to enable iPhone push notifications.',
    };
  }

  if (!isPushSupported()) {
    return {
      ok: false,
      state: 'unsupported',
      reason: 'unsupported',
      message: 'Push notifications are not supported in this browser.',
    };
  }

  try {
    const vapid = await api.getVapidPublicKey();
    if (!vapid?.configured || !vapid.publicKey) {
      return {
        ok: false,
        state: 'unsubscribed',
        reason: 'not-configured',
        message: 'Push notifications are being configured on the server. Please try again later.',
      };
    }

    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }

    if (permission !== 'granted') {
      return {
        ok: false,
        state: permission === 'denied' ? 'denied' : 'unsubscribed',
        reason: 'denied',
        message:
          permission === 'denied'
            ? 'Notifications are blocked in your browser settings.'
            : 'Notification permission was not granted.',
      };
    }

    const reg = await getReadyRegistration();
    if (!reg || !reg.pushManager) {
      return {
        ok: false,
        state: 'unsubscribed',
        reason: 'error',
        message: 'App service worker is still starting up. Please refresh and try again.',
      };
    }

    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      const appServerKey = urlBase64ToUint8Array(vapid.publicKey);
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey,
      });
    }

    const subJson = subscription.toJSON();
    const saved = await api.subscribePushDevice({
      subscription: subJson,
      deviceLabel: getFriendlyDeviceLabel(),
    });

    return {
      ok: true,
      state: 'subscribed',
      activeDeviceCount: saved.activeDeviceCount,
    };
  } catch (err: any) {
    return {
      ok: false,
      state: Notification.permission === 'denied' ? 'denied' : 'unsubscribed',
      reason: 'error',
      message: err?.message || 'Could not enable push alerts on this device.',
    };
  }
}

export async function unsubscribeThisDevice(
  authTokenOverride?: string | null
): Promise<{ ok: boolean; activeDeviceCount?: number }> {
  if (!isPushSupported()) return { ok: true };

  try {
    const reg = await getReadyRegistration();
    if (!reg || !reg.pushManager) return { ok: true };

    const subscription = await reg.pushManager.getSubscription();
    if (!subscription) return { ok: true };

    const endpoint = subscription.endpoint;
    const serverPromise = endpoint
      ? api.unsubscribePushDevice(endpoint, authTokenOverride).catch(() => ({ ok: false }))
      : Promise.resolve({ ok: true });

    await subscription.unsubscribe().catch(() => {});
    const res = await serverPromise;
    return {
      ok: true,
      activeDeviceCount: (res as { activeDeviceCount?: number })?.activeDeviceCount,
    };
  } catch {
    return { ok: false };
  }
}
