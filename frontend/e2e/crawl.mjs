/*
 * Opens every screen each role can reach and reports errors and layout problems.
 *   node e2e/crawl.mjs [role] [width]x[height] [--ta] [--dark] [--shots=folder]
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { findLayoutProblems, signInAs, useLanguage } from "./helpers.js";

const args = process.argv.slice(2);
const only = args.find((arg) => /^[a-z_]+$/.test(arg));
const [width, height] = (args.find((arg) => /^\d+x\d+$/.test(arg)) || "375x812").split("x").map(Number);
const shots = args.find((arg) => arg.startsWith("--shots="))?.slice(8);
const base = process.env.E2E_BASE_URL || "http://localhost:5173";
if (shots) mkdirSync(shots, { recursive: true });

const PATHS = {
  visitor: ["/", "/login", "/signup", "/forgot-password", "/about", "/privacy", "/terms", "/display", "/nothing-here"],
  patient: ["/", "/my-appointments", "/my-appointments?book=1", "/my-record", "/my-record?tab=timeline", "/my-record?tab=history", "/my-record?tab=visits", "/my-record?tab=prescriptions", "/my-record?tab=reports", "/my-health", "/my-bills", "/my-feedback", "/family", "/settings", "/notifications", "/help"],
  receptionist: ["/", "/check-in", "/patients", "/patients/register", "/patients/visits", "/appointments", "/appointments/calendar", "/appointments/queue", "/appointments/waiting", "/billing", "/billing?tab=prices", "/operations", "/operations/handovers", "/operations/verification", "/reports", "/settings"],
  doctor: ["/", "/doctors", "/pharmacy", "/laboratory", "/vaccination", "/referrals", "/operations/follow-ups", "/operations/alerts", "/analytics", "/ai-governance", "/reminders", "/feedback", "/settings", "/about-project"],
  admin: ["/", "/messages", "/messages?tab=announcements", "/messages?tab=templates", "/messages?tab=blocks", "/insights", "/staff", "/doctor-dashboard", "/platform", "/devices", "/outreach", "/operations/households", "/settings", "/feedback", "/patients/RPHC-PAT-2026-000001", "/patients/RPHC-PAT-2026-000001?tab=timeline", "/patients/RPHC-PAT-2026-000001?tab=prescriptions", "/patients/RPHC-PAT-2026-000001?tab=health", "/patients/RPHC-PAT-2026-000001?tab=reminders"],
  pharmacist: ["/", "/pharmacy", "/billing"],
  lab_technician: ["/", "/laboratory"],
  health_worker: ["/", "/vaccination", "/operations/follow-ups"],
};

const browser = await chromium.launch(process.env.E2E_CHANNEL ? { channel: process.env.E2E_CHANNEL } : {});
let total = 0;
for (const [role, paths] of Object.entries(PATHS).filter(([name]) => !only || name === only)) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 1024, isMobile: width < 1024, colorScheme: args.includes("--dark") ? "dark" : "light" });
  const page = await context.newPage();
  if (role !== "visitor") await signInAs(page, role, { language: args.includes("--ta") ? "ta" : "en", theme: args.includes("--dark") ? "dark" : "light" });
  if (args.includes("--ta")) {
    await useLanguage(page, "ta");
    if (role === "visitor") await page.addInitScript(() => localStorage.setItem("rhms-language", "ta"));
  }
  let found = [];
  page.on("console", (message) => ["error", "warning"].includes(message.type()) && found.push(`${message.type()}: ${message.text().slice(0, 220)}`));
  page.on("pageerror", (error) => found.push(`crash: ${error.message.slice(0, 300)}`));
  page.on("response", (response) => response.status() >= 400 && found.push(`HTTP ${response.status()} ${response.url().replace(/^https?:\/\/[^/]+/, "")}`));
  for (const path of paths) {
    found = [];
    await page.goto(base + path, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(250);
    if (!(await page.locator("h1, [role=dialog] h2").count())) found.push("no main heading");
    if (/[a-z]+[A-Z]?\w*\.[a-z]\w+\.[a-z]\w+|\{\{\w+\}\}|\bundefined\b|\bNaN\b|Invalid Date/.test(await page.locator("body").innerText())) found.push(`odd text: ${(await page.locator("body").innerText()).match(/.*(?:[a-z]+[A-Z]?\w*\.[a-z]\w+\.[a-z]\w+|\{\{\w+\}\}|\bundefined\b|\bNaN\b|Invalid Date).*/)?.[0].slice(0, 120)}`);
    found.push(...(await findLayoutProblems(page, { touch: width < 1024 })));
    if (shots) await page.screenshot({ path: `${shots}/${role}${path.replace(/\W+/g, "-").replace(/-$/, "") || "-home"}.png`, fullPage: true });
    total += found.length;
    if (found.length) console.log(`\n${role} ${path}\n  ${[...new Set(found)].slice(0, 14).join("\n  ")}`);
  }
  await context.close();
}
await browser.close();
console.log(`\n${total} problems at ${width}x${height}`);
