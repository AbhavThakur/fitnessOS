/** Reminders on this device: the browser's permission and our record of where to send. */

import { deleteReminder, saveReminder } from "./supabase";

export const DEFAULT_HOUR = 18;

export const canPush = () =>
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

async function registration() {
  const found = await navigator.serviceWorker.getRegistration();
  if (!found) throw new Error("Reload the app once, then try again.");
  return found;
}

export async function currentSubscription() {
  if (!canPush()) return null;
  const found = await navigator.serviceWorker.getRegistration();
  return found ? found.pushManager.getSubscription() : null;
}

export async function turnOn(publicKey, { hour, tone }) {
  // Must come first: iPhones only ask straight after a tap
  if ((await Notification.requestPermission()) !== "granted")
    throw new Error(
      "Notifications are blocked. Allow them for fitnessOS in your settings, then try again.",
    );
  // A fresh address, so one left by another account is never reused
  await forgetDevice();
  const subscription = await (
    await registration()
  ).pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: publicKey,
  });
  const { endpoint, keys } = subscription.toJSON();
  await saveReminder({
    endpoint,
    p256dh: keys.p256dh,
    auth: keys.auth,
    remind_hour: hour,
    tone,
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
}

/** Stops reminders here, also when signing out. */
export async function forgetDevice() {
  const subscription = await currentSubscription();
  if (!subscription) return;
  // Without a connection the server notices on its next send and drops the record
  await deleteReminder(subscription.endpoint).catch(() => {});
  await subscription.unsubscribe();
}
