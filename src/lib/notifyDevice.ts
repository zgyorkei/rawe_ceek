import { deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { browserPushDeps, currentSubscription, endPush, pushSupport, subscribePush, type PushSupport } from 'pwa-kit/push';
import type { Db } from 'desktop-kit/sync';
import { normaliseSettings, type NotificationSettings } from './notifySettings';
import { notificationSettingsPath, pushSubscriptionPath } from './raceData';
import { viteEnv } from './viteEnv';

// RW.NOTIFY, the page's side: this device's push subscription (pwa-kit/push: permission is asked only when the owner
// turns notifications on, never on load) kept in pushSubscriptions/{deviceId}, and the settings document. The sender
// (lib/notify) reads both with its service account.

/** The site's public VAPID key: a page setting (VITE_VAPID_PUBLIC_KEY), not a secret; the private half stays on Vercel. */
export const vapidPublicKey = (): string => (viteEnv().VITE_VAPID_PUBLIC_KEY ?? '').trim();

/** The device's zone, for the settings' default. */
export const deviceZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Budapest';

/** Whether this device can take notifications, and why not (on iPhone and iPad: only the app on the Home Screen). */
export function deviceSupport(): PushSupport {
  if (typeof window === 'undefined') return 'unsupported';
  const nav = navigator as Navigator & { standalone?: boolean };
  const ios = /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true;
  return pushSupport({
    desktop: false,
    ios,
    standalone,
    worker: 'serviceWorker' in nav,
    push: 'PushManager' in window,
    notification: 'Notification' in window,
    key: vapidPublicKey() !== '',
  });
}

/** Whether this device has a subscription now (nothing is asked). */
export async function isOn(): Promise<boolean> {
  return (await currentSubscription(browserPushDeps(vapidPublicKey()))) !== null;
}

/** Turns notifications on for this device: asks for permission (from the owner's tap), subscribes, keeps the record. */
export async function turnOn(db: Db, owner: string): Promise<'on' | 'denied'> {
  const sub = await subscribePush(browserPushDeps(vapidPublicKey()));
  if (sub === 'denied') return 'denied';
  const t = Date.now();
  await setDoc(doc(db, pushSubscriptionPath(sub.deviceId)), { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth, owner, createdAt: t, updatedAt: t }, { merge: true });
  return 'on';
}

/** Turns them off for this device: the subscription ends and its record goes. */
export async function turnOff(db: Db): Promise<void> {
  const sub = await endPush(browserPushDeps(vapidPublicKey()));
  if (sub) await deleteDoc(doc(db, pushSubscriptionPath(sub.deviceId)));
}

/** Listens to settings/notifications, the defaults (in this device's zone) while none is stored. */
export function watchNotificationSettings(db: Db, listener: (settings: NotificationSettings, stored: boolean) => void, onError: (err: Error) => void): () => void {
  return onSnapshot(
    doc(db, notificationSettingsPath()),
    (snap) => listener(normaliseSettings(snap.exists() ? snap.data() : null, deviceZone()), snap.exists()),
    onError,
  );
}
