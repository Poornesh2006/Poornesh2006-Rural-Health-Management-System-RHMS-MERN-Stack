import { useSyncExternalStore } from "react";

/*
 * Installing RHMS as an app. Chrome, Edge and Android offer an install window
 * ("beforeinstallprompt"); it is kept here until someone presses the button.
 * iPhones and iPads have no such window, so they get written steps instead.
 */
const INSTALLED_KEY = "rhms-app-installed";
const ANDROID_VERSION_KEY = "rhms-android-version";

const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

/** "iphone" | "ipad" | "android" | "windows" | "mac" | "other" */
export function detectDevice() {
  const agent = window.navigator.userAgent;
  if (/iPhone|iPod/.test(agent)) return "iphone";
  // An iPad says it is a Mac, but a Mac has no touch screen.
  if (/iPad/.test(agent) || (/Macintosh/.test(agent) && window.navigator.maxTouchPoints > 1)) return "ipad";
  if (/Android/.test(agent)) return "android";
  if (/Windows/.test(agent)) return "windows";
  if (/Macintosh/.test(agent)) return "mac";
  return "other";
}

let promptEvent = null;
let snapshot = { canPrompt: false, installed: isStandalone() || window.localStorage.getItem(INSTALLED_KEY) === "true" };
const listeners = new Set();

function update(patch) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((listener) => listener());
}

function markInstalled() {
  promptEvent = null;
  window.localStorage.setItem(INSTALLED_KEY, "true");
  update({ canPrompt: false, installed: true });
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  promptEvent = event;
  // The browser only offers this while the app is not installed (or was removed).
  window.localStorage.removeItem(INSTALLED_KEY);
  update({ canPrompt: true, installed: isStandalone() });
});
window.addEventListener("appinstalled", markInstalled);
// Android's Chrome can tell a page that its app is already on the phone.
window.navigator.getInstalledRelatedApps?.().then((apps) => apps.length && markInstalled()).catch(() => {});

/** The Android app opens the site with its version number in the address. */
function readAndroidVersion() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("app") === "android" && Number(params.get("v"))) window.sessionStorage.setItem(ANDROID_VERSION_KEY, params.get("v"));
  return Number(window.sessionStorage.getItem(ANDROID_VERSION_KEY)) || 0;
}
/** 0 when this window is not the Android app. */
export const androidAppVersion = readAndroidVersion();

/** Opens the browser's own install window. Resolves to true when the person agreed. */
export async function promptInstall() {
  if (!promptEvent) return false;
  const event = promptEvent;
  promptEvent = null; // a browser allows each offer to be used once
  update({ canPrompt: false });
  await event.prompt();
  const { outcome } = await event.userChoice;
  if (outcome === "accepted") markInstalled();
  return outcome === "accepted";
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useInstall = () => useSyncExternalStore(subscribe, () => snapshot);
