/*
 * Extra pictures for the study guide (start serve.mjs, and run capture.mjs,
 * first). Saved next to the other pictures, with the place of every marker.
 *   node docs/guide/study/capture.mjs [name ...]
 */
process.env.E2E_API_URL = "http://localhost:5055/api/v1";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { API, SHOTS, SITE } from "../settings.mjs";

const { session, signInAs, useLanguage } = await import("../../../frontend/e2e/helpers.js");
const SIZES = {
  desktop: { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1.5 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true },
};
const only = process.argv.slice(2);
const POSITIONS = join(SHOTS, "positions.json");
const browser = await chromium.launch();
let problems = 0;

async function open(role, size = "desktop", { language = "en", worker = false } = {}) {
  const context = await browser.newContext({ ...SIZES[size], locale: "en-IN", timezoneId: "Asia/Kolkata", serviceWorkers: worker ? "allow" : "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  if (role) await signInAs(page, role, { language });
  if (language !== "en") {
    await useLanguage(page, language);
    if (!role) await page.addInitScript((value) => localStorage.setItem("rhms-language", value), language);
  }
  return page;
}
async function go(page, path) {
  await page.goto(SITE + path, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(700);
}
async function save(name, buffer, marks = []) {
  const file = await sharp(buffer).jpeg({ quality: 86, chromaSubsampling: "4:4:4" }).toFile(join(SHOTS, `${name}.jpg`));
  const positions = JSON.parse(readFileSync(POSITIONS, "utf8"));
  positions[name] = { width: file.width, height: file.height, marks };
  writeFileSync(POSITIONS, JSON.stringify(positions, null, 1));
  console.log(name);
}
async function shot(page, name, marks = [], { top } = {}) {
  if (top) await top.first().evaluate((node) => window.scrollTo(0, node.getBoundingClientRect().top + window.scrollY - 90));
  await page.mouse.move(0, 0);
  await page.waitForTimeout(500);
  const { width, height } = page.viewportSize();
  const boxes = [];
  for (const mark of marks) {
    const box = await mark.first().boundingBox({ timeout: 3000 }).catch(() => null);
    if (!box || box.y + box.height / 2 > height || box.y < 0) {
      problems += 1;
      console.log(`  PROBLEM ${name}: marker ${boxes.length + 1} is not on the screen`);
      boxes.push(null);
    } else boxes.push([box.x / width, box.y / height, box.width / width, box.height / height].map((value) => Math.round(value * 10000) / 100));
  }
  await save(name, await page.screenshot(), boxes);
}
async function part(name, work) {
  if (only.length && !only.includes(name)) return;
  await work().catch((error) => {
    problems += 1;
    console.log(`  PROBLEM in ${name}: ${error.message.slice(0, 400)}`);
  });
}

/** [picture, role, address] for screens that need no steps. */
const PLAIN = [
  ["nurse-home", "nurse", "/"], ["pharmacist-home", "pharmacist", "/"], ["lab-home", "lab_technician", "/"], ["vhn-home", "health_worker", "/"],
  ["vaccination", "nurse", "/vaccination"], ["referrals", "doctor", "/referrals"], ["households", "health_worker", "/operations/households"],
  ["follow-ups", "nurse", "/operations/follow-ups"], ["outreach", "health_worker", "/outreach"], ["handovers", "nurse", "/operations/handovers"],
  ["alerts", "admin", "/operations/alerts"], ["verification", "receptionist", "/operations/verification"], ["today-at-phc", "admin", "/operations"],
  ["platform", "admin", "/platform"], ["ai-page", "doctor", "/ai-governance"], ["devices", "admin", "/devices"], ["visit-history", "doctor", "/patients/visits"],
  ["pharmacy-work", "pharmacist", "/pharmacy"], ["lab-work", "lab_technician", "/laboratory"], ["about-project", "admin", "/about-project"], ["help", "patient", "/help"],
  ["notifications", "admin", "/notifications"], ["doctor-day", "admin", "/doctor-dashboard"], ["admin-reminders", "admin", "/reminders"],
];
await part("plain", async () => {
  let page, last;
  for (const [name, role, path] of PLAIN) {
    if (role !== last) page = await open(role);
    last = role;
    await go(page, path);
    await shot(page, name);
  }
});
await part("public", async () => {
  let page = await open(null);
  await go(page, "/download");
  await shot(page, "download");
  await go(page, "/");
  await shot(page, "our-doctors", [], { top: page.getByRole("heading", { name: /Our doctors/i }) });
  page = await open(null, "phone");
  await go(page, "/download");
  await shot(page, "download-phone");
  page = await open(null, "phone", { language: "ta" });
  await go(page, "/");
  await shot(page, "landing-tamil");
  page = await open("receptionist", "desktop", { language: "ta" });
  await go(page, "/");
  await shot(page, "desk-home-tamil");
});
await part("card", async () => {
  const page = await open("receptionist");
  await go(page, "/patients/RPHC-PAT-2026-000001");
  await shot(page, "patient-file");
});
await part("offline", async () => {
  const page = await open("receptionist", "desktop", { worker: true });
  await go(page, "/patients/register");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(4000);
  await page.context().setOffline(true);
  for (const [label, value] of [["First name", "Ponni"], ["Last name or initial", "V"], ["Date of birth", "1988-04-12"], ["Phone", "9755500123"], ["Village", "Bargur"]]) await page.getByLabel(label, { exact: false }).first().fill(value);
  await page.getByLabel("Gender").selectOption("female");
  await page.locator("form button[type=submit]").click();
  const note = page.getByText(/Saved on this device/).first();
  await note.waitFor();
  await shot(page, "offline-saved", [note, page.getByText(/You are offline|Offline/).first()]);
});
await part("papers", async () => {
  // The real PDF files, turned into pictures by study/pdf-pictures.py.
  const { accessToken } = await session("patient");
  const ask = async (path) => fetch(API + path, { headers: { authorization: `Bearer ${accessToken}` } });
  const record = JSON.stringify((await (await ask("/me/health-record")).json()).data);
  const number = record.match(/RX-\d{8}-\d{6}/)[0];
  const bill = (await (await ask("/me/bills")).json()).data;
  const id = (bill.items || bill.bills || bill)[0].id;
  for (const [name, path] of [["paper-prescription", `/me/prescriptions/${number}/pdf`], ["paper-receipt", `/me/bills/${id}/pdf`]]) writeFileSync(join(SHOTS, `${name}.pdf`), Buffer.from(await (await ask(path)).arrayBuffer()));
});
await browser.close();
console.log(`${problems} problems`);
