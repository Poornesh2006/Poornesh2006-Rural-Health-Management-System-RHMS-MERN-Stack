/*
 * Lighthouse scores for the main pages, on a phone and on a computer.
 *   E2E_BASE_URL=https://… E2E_API_URL=https://…/api/v1 node e2e/lighthouse.mjs [--public]
 */
import { chromium } from "@playwright/test";
import lighthouse, { desktopConfig } from "lighthouse";
import { signInAs } from "./helpers.js";

const base = process.env.E2E_BASE_URL || "http://localhost:4173";
const pages = [
  ["visitor", "/"],
  ["visitor", "/login"],
  ["visitor", "/signup"],
  ...(process.argv.includes("--public") ? [] : [["patient", "/"], ["patient", "/my-appointments"], ["receptionist", "/check-in"], ["doctor", "/"], ["admin", "/insights"]]),
];
const port = 9333;

const only = process.env.ONLY;
for (const [role, path] of pages) {
  if (only && !only.split(",").includes(role + path)) continue;
  const context = await chromium.launchPersistentContext("", { args: [`--remote-debugging-port=${port}`] });
  if (role !== "visitor") {
    const page = await context.newPage();
    await signInAs(page, role);
    await page.goto(base, { waitUntil: "networkidle" });
    await page.close();
  }
  for (const device of ["mobile", "desktop"]) {
    const { lhr } = await lighthouse(base + path, { port, logLevel: "error", onlyCategories: ["performance", "accessibility", "best-practices", "seo"], disableStorageReset: role !== "visitor" }, device === "desktop" ? desktopConfig : undefined);
    const scores = Object.values(lhr.categories).map((item) => `${item.title} ${item.score === null ? "–" : Math.round(item.score * 100)}`);
    console.log(`${device.padEnd(7)} ${role} ${path}: ${scores.join(", ")}`);
    const failed = Object.values(lhr.categories).filter((item) => item.id !== "performance").flatMap((item) => item.auditRefs).map((ref) => lhr.audits[ref.id]).filter((audit) => audit.score !== null && audit.score < 0.9);
    for (const audit of new Set(failed)) console.log(`   ${audit.id}: ${(audit.details?.items || []).slice(0, 3).map((item) => item.node?.snippet || item.description || item.url || "").join(" | ").slice(0, 300)}`);
    if (lhr.audits["cumulative-layout-shift"].numericValue > 0.1) console.log("   moved: " + (lhr.audits["layout-shifts"]?.details?.items || []).slice(0, 4).map((item) => item.node?.snippet?.slice(0, 120)).join(" | "));
    if (lhr.categories.performance.score < 0.9) console.log(`   LCP ${lhr.audits["largest-contentful-paint"].displayValue}, FCP ${lhr.audits["first-contentful-paint"].displayValue}, blocking ${lhr.audits["total-blocking-time"].displayValue}, shift ${lhr.audits["cumulative-layout-shift"].displayValue}`);
  }
  await context.close();
}
