import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { findLayoutProblems, signInAs } from "./helpers.js";

/* Opens the key screens on every device: no errors, nothing off screen, big enough to tap. */
const SCREENS = [
  ["visitor", "home", "/"], ["visitor", "login", "/login"], ["visitor", "signup", "/signup"], ["visitor", "about", "/about"], ["visitor", "waiting-room", "/display"],
  ["patient", "home", "/"], ["patient", "book-visit", "/my-appointments?book=1"], ["patient", "timeline", "/my-record?tab=timeline"], ["patient", "health", "/my-health"], ["patient", "bills", "/my-bills"], ["patient", "family", "/family"], ["patient", "settings", "/settings"],
  ["receptionist", "front-desk", "/"], ["receptionist", "check-in", "/check-in"], ["receptionist", "billing", "/billing"], ["receptionist", "calendar", "/appointments/calendar"], ["receptionist", "register", "/patients/register"],
  ["doctor", "dashboard", "/"], ["doctor", "consultation", "/doctors"], ["doctor", "patient-record", "/patients/RPHC-PAT-2026-000001"],
  ["admin", "dashboard", "/"], ["admin", "messages", "/messages"], ["admin", "clinic-overview", "/insights"], ["admin", "staff", "/staff"],
];

for (const [role, name, path] of SCREENS) {
  test(`${role}: ${name}`, async ({ page }, info) => {
    const problems = [];
    page.on("pageerror", (error) => problems.push(`crash: ${error.message}`));
    page.on("console", (message) => message.type() === "error" && problems.push(`console: ${message.text().slice(0, 200)}`));
    if (role !== "visitor") await signInAs(page, role);
    await page.goto(path);
    await expect(page.locator("h1, [role=dialog] h2").first()).toBeVisible();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(300);
    problems.push(...(await findLayoutProblems(page, { touch: Boolean(info.project.use.hasTouch) })));
    if (process.env.E2E_SCREENSHOTS) {
      const folder = `../docs/screenshots/${info.project.name}`;
      mkdirSync(folder, { recursive: true });
      await page.screenshot({ path: `${folder}/${role}-${name}.jpg`, type: "jpeg", quality: 70, scale: "css" });
    }
    expect(problems).toEqual([]);
  });
}
