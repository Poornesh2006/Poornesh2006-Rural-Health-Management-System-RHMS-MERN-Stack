import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { request } from "@playwright/test";
import { PATIENT_PASSWORD, STAFF_PASSWORD } from "./settings.js";

/*
 * Shared by the browser checks. Sign-ins come from backend/.env (seeded
 * accounts) or E2E_* environment variables; nothing secret is written here.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
function readEnv() {
  try {
    return Object.fromEntries(readFileSync(join(root, "backend", ".env"), "utf8").split(/\r?\n/).filter((line) => /^\w+=/.test(line)).map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1).replace(/^"|"$/g, "")]));
  } catch {
    return {};
  }
}
// The test runner uses its own database; the crawl script uses the running app's.
const env = process.env.E2E_API_URL?.includes(":5055") ? { SEED_STAFF_PASSWORD: STAFF_PASSWORD, SEED_PATIENT_PASSWORD: PATIENT_PASSWORD } : { ...readEnv(), ...process.env };

export const API = process.env.E2E_API_URL || "http://localhost:5000/api/v1";
export const ACCOUNTS = {
  admin: { email: "admin@rhms.example", password: env.SEED_STAFF_PASSWORD },
  doctor: { email: "doctor@rhms.example", password: env.SEED_STAFF_PASSWORD },
  nurse: { email: "nurse@rhms.example", password: env.SEED_STAFF_PASSWORD },
  receptionist: { email: "reception@rhms.example", password: env.SEED_STAFF_PASSWORD },
  pharmacist: { email: "pharmacy@rhms.example", password: env.SEED_STAFF_PASSWORD },
  lab_technician: { email: "lab@rhms.example", password: env.SEED_STAFF_PASSWORD },
  health_worker: { email: "healthworker@rhms.example", password: env.SEED_STAFF_PASSWORD },
  patient: { email: env.E2E_PATIENT || "9876500003", password: env.SEED_PATIENT_PASSWORD },
};

const sessions = {};
/** Signs in once per role through the API, kept for 10 minutes so repeated runs don't meet the sign-in limit. */
export async function session(role) {
  const kept = join(tmpdir(), `rhms-session-${role}-${API.replace(/\W+/g, "")}.json`);
  if (!sessions[role] && existsSync(kept) && Date.now() - statSync(kept).mtimeMs < 10 * 60000) sessions[role] = JSON.parse(readFileSync(kept, "utf8"));
  if (!sessions[role]) {
    const http = await request.newContext();
    const response = await http.post(`${API}/auth/login`, { data: ACCOUNTS[role] });
    if (!response.ok()) throw new Error(`Sign-in failed for ${role}: ${response.status()}`);
    sessions[role] = (await response.json()).data;
    writeFileSync(kept, JSON.stringify(sessions[role]), { mode: 0o600 });
    await http.dispose();
  }
  return sessions[role];
}

/** Opens the app already signed in, without the welcome animation. */
export async function signInAs(page, role, { language = "en", theme = "light" } = {}) {
  const { accessToken, refreshToken, user } = await session(role);
  await page.addInitScript(
    ([access, refresh, profile, lang, mode]) => {
      if (localStorage.getItem("rhms-access-token")) return;
      localStorage.setItem("rhms-access-token", access);
      localStorage.setItem("rhms-refresh-token", refresh);
      localStorage.setItem("rhms-user", profile);
      if (lang !== "en") localStorage.setItem("rhms-language", lang);
      if (mode !== "light") localStorage.setItem("rhms-theme", mode);
    },
    [accessToken, refreshToken, JSON.stringify(user), language, theme],
  );
}

/** The account's saved language wins over the device's, so answer with the one being checked. */
export const useLanguage = (page, language) =>
  page.route("**/api/v1/auth/language", (route) => (route.request().method() === "GET" ? route.fulfill({ json: { success: true, data: { language, chosen: true } }, headers: { "access-control-allow-origin": new URL(page.url()).origin, "access-control-allow-credentials": "true" } }) : route.continue()));

/** Layout problems a person would notice: sideways scrolling, clipped controls, small targets. */
export const findLayoutProblems = (page, { touch }) =>
  page.evaluate((isTouch) => {
    const problems = [];
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > width + 1) problems.push(`page scrolls sideways: ${document.documentElement.scrollWidth} > ${width}`);
    const visible = (node) => {
      const box = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      return box.width > 1 && box.height > 1 && style.visibility !== "hidden" && style.opacity !== "0";
    };
    const scrolls = (node) => {
      for (let parent = node.parentElement; parent; parent = parent.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(parent).overflowX) && parent !== document.body) return true;
      return false;
    };
    for (const node of document.querySelectorAll("button, a[href], input, select, textarea, h1, h2, h3, p")) {
      if (!visible(node) || node.closest(".sr-only, .sr-only-focusable, aside")) continue;
      const box = node.getBoundingClientRect();
      const name = `${node.tagName.toLowerCase()} "${(node.getAttribute("aria-label") || node.innerText || node.name || "").trim().slice(0, 40)}"`;
      if ((box.right > width + 1 || box.left < -1) && !scrolls(node)) problems.push(`off screen: ${name} ${Math.round(box.left)}..${Math.round(box.right)}`);
      if (isTouch && /^(button|select)$/i.test(node.tagName) && box.height < 43.5) problems.push(`small target ${Math.round(box.height)}px: ${name}`);
      if (isTouch && node.tagName === "A" && box.height < 43.5 && !node.closest("p") && getComputedStyle(node).display !== "inline") problems.push(`small link ${Math.round(box.height)}px: ${name}`);
    }
    return [...new Set(problems)];
  }, touch);
