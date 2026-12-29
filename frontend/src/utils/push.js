import { api } from "../services/api";

/*
 * Browser push notifications ("phone notifications"): reminders that show up
 * even when the app is closed. The server's public VAPID key is fetched, the
 * browser subscribes, and the subscription is saved for the signed-in user.
 */

export function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** "default" | "granted" | "denied" | "unsupported" */
export function pushPermission() {
  return pushSupported() ? Notification.permission : "unsupported";
}

function urlBase64ToUint8Array(base64) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(padded);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

/** Same hash the server uses as the subscription's id (sha256 of the endpoint, hex). */
async function endpointHash(endpoint) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * The service worker that receives pushes. In production the PWA worker
 * (/sw.js, which imports /push-sw.js) is used; in development there is no
 * PWA worker, so /push-sw.js is registered on its own.
 */
async function getRegistration() {
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing) return existing;
  await navigator.serviceWorker.register(import.meta.env.DEV ? "/push-sw.js" : "/sw.js");
  return navigator.serviceWorker.ready;
}

/** Is this browser currently subscribed? */
export async function getCurrentSubscription() {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return registration ? registration.pushManager.getSubscription() : null;
}

/** Asks permission, subscribes this device and saves it. Throws a readable error. */
export async function enablePush() {
  if (!pushSupported()) throw new Error("unsupported");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error(permission === "denied" ? "denied" : "dismissed");

  const { data } = await api.get("/notifications/push/public-key");
  if (!data.data.enabled) throw new Error("server-off");

  const registration = await getRegistration();
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(data.data.publicKey),
    });
  }
  await api.post("/notifications/push-subscriptions", { subscription: subscription.toJSON() });
  return subscription;
}

/** Stops push on this device (browser and server). */
export async function disablePush() {
  const subscription = await getCurrentSubscription();
  if (!subscription) return;
  const hash = await endpointHash(subscription.endpoint);
  await subscription.unsubscribe();
  await api.delete(`/notifications/push-subscriptions/${hash}`);
}
