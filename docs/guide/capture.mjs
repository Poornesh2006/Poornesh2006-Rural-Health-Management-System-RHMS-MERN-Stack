/*
 * Photographs the running app for the guide (start serve.mjs first).
 * Each picture is saved with the exact position of the buttons it explains,
 * so the numbered markers in the guide always sit on the real control.
 *   node docs/guide/capture.mjs            everything (needs a freshly started serve.mjs)
 *   node docs/guide/capture.mjs admin ...  only these parts
 */
process.env.E2E_API_URL = "http://localhost:5055/api/v1";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import mongoose from "mongoose";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { API, CLINIC, DATABASE, MAIL, SHOTS, SITE } from "./settings.mjs";

const { session, signInAs, useLanguage } = await import("../../frontend/e2e/helpers.js");
const db = (await mongoose.createConnection(DATABASE).asPromise()).db;
writeFileSync(CLINIC, JSON.stringify((await (await fetch(`${API}/public/clinic`)).json()).data));
const browser = await chromium.launch();
const SIZES = {
  desktop: { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1.5 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true },
};
const POSITIONS = join(SHOTS, "positions.json");
const only = process.argv.slice(2);
const positions = only.length && existsSync(POSITIONS) ? JSON.parse(readFileSync(POSITIONS, "utf8")) : {};
let problems = 0;

async function open(role, size = "desktop", { language = "en", theme = "light" } = {}) {
  const context = await browser.newContext({ ...SIZES[size], locale: "en-IN", timezoneId: "Asia/Kolkata", colorScheme: theme, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  if (role) await signInAs(page, role, { language, theme });
  if (language !== "en") {
    await useLanguage(page, language);
    if (!role) await page.addInitScript((value) => localStorage.setItem("rhms-language", value), language);
  }
  return page;
}
async function go(page, path) {
  await page.goto(SITE + path, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(500);
}
/** marks: locators in the order they are explained. */
async function shot(page, name, marks = [], { top } = {}) {
  if (top) await top.evaluate((node) => window.scrollTo(0, node.getBoundingClientRect().top + window.scrollY - 90));
  await page.mouse.move(0, 0);
  // Messages that fade away would cover the buttons being explained.
  await page.addStyleTag({ content: "*{caret-color:transparent!important}" }).catch(() => {});
  await page.waitForTimeout(400);
  const { width, height } = page.viewportSize();
  const boxes = [];
  for (const mark of marks) {
    const box = await mark.first().boundingBox({ timeout: 3000 }).catch(() => null);
    if (!box || box.y + box.height / 2 > height || box.y < 0) {
      console.log(`  PROBLEM ${name}: marker ${boxes.length + 1} is not on the screen`);
      problems += 1;
      boxes.push(null);
      continue;
    }
    boxes.push([box.x / width, box.y / height, box.width / width, box.height / height].map((value) => Math.round(value * 10000) / 100));
  }
  const file = await sharp(await page.screenshot()).jpeg({ quality: 86, chromaSubsampling: "4:4:4" }).toFile(join(SHOTS, `${name}.jpg`));
  positions[name] = { width: file.width, height: file.height, marks: boxes };
  writeFileSync(POSITIONS, JSON.stringify(positions, null, 1));
  console.log(name);
}
const button = (page, name) => page.getByRole("button", { name });
async function call(role, method, path, body) {
  const { accessToken } = await session(role);
  const response = await fetch(API + path, { method, headers: { "content-type": "application/json", authorization: `Bearer ${accessToken}` }, body: body && JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(`${path}: ${data.message}`);
  return data.data;
}
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const mails = () => readdirSync(MAIL).sort().map((file) => JSON.parse(readFileSync(join(MAIL, file), "utf8")));
async function newestCode(count) {
  for (let i = 0; i < 40 && mails().length <= count; i += 1) await wait(250);
  return mails().at(-1).html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").match(/\b\d{6}\b/)[0];
}

/** Runs one part of the day; the others stay as they were photographed before. */
async function part(name, work) {
  if (only.length && !only.includes(name)) return;
  await work().catch((error) => {
    problems += 1;
    console.log(`  PROBLEM in ${name}: ${error.message.slice(0, 500)}`);
  });
}

// A visitor signs up
await part("visitor", async () => {
  let page = await open(null);
  await go(page, "/");
  await shot(page, "landing", [page.getByRole("link", { name: /Book an appointment/ })]);
  page = await open(null, "phone");
  await go(page, "/");
  await shot(page, "landing-phone");
  await go(page, "/login");
  await shot(page, "login-phone", [page.locator("form input").first(), page.locator("form input[type=password]"), page.locator("form button[type=submit]"), page.getByText("One-time code")]);
  await go(page, "/signup");
  const phone = page;
  await phone.getByLabel("First name").fill("Kavitha");
  await phone.getByLabel("Last name or initial").fill("R");
  await phone.getByLabel("Gender").selectOption("female");
  await phone.getByLabel("Date of birth").fill("1992-04-11");
  await phone.getByLabel("Mobile number").fill("9840011223");
  await phone.locator("input[type=email]").fill("kavitha.r@example.com");
  await phone.evaluate(() => window.scrollTo(0, 0));
  await shot(phone, "signup-1", [phone.getByLabel("First name"), phone.getByLabel("Mobile number"), phone.locator("input[type=email]")]);
  await phone.getByLabel("Village or town").fill("Kalguddapatti");
  await phone.getByLabel("Choose a password").fill("Lotus-Garden-22");
  await phone.getByRole("checkbox").check();
  await button(phone, "Continue").scrollIntoViewIfNeeded();
  await shot(phone, "signup-2", [phone.getByLabel("Choose a password"), phone.getByRole("checkbox"), button(phone, "Continue")]);
  let sent = mails().length;
  await button(phone, "Continue").click();
  const code = await newestCode(sent);
  await phone.getByLabel("6-digit code").fill(code);
  await phone.evaluate(() => window.scrollTo(0, 0));
  await shot(phone, "signup-3", [phone.getByLabel("6-digit code"), button(phone, /create/i)]);
  await button(phone, /create/i).click();
  await phone.getByRole("heading", { name: /Hello, Kavitha/ }).waitFor({ timeout: 25000 });
  await wait(6500);
  await shot(phone, "first-home-phone");

  // She books a visit
  await go(phone, "/my-appointments");
  await shot(phone, "book-1", [button(phone, /Book a visit/)]);
  await button(phone, /Book a visit/).first().click();
  let dialog = phone.getByRole("dialog");
  await dialog.getByLabel("Doctor").selectOption({ label: await dialog.getByLabel("Doctor").locator("option", { hasText: "Priya" }).innerText() });
  const days = dialog.getByRole("group", { name: /day/i }).getByRole("button", { disabled: false });
  await days.nth(1).click();
  const time = dialog.getByRole("button", { name: /^\d+:\d+ [ap]m$/i });
  await time.nth(2).click();
  await dialog.getByLabel("Doctor").scrollIntoViewIfNeeded();
  await shot(phone, "book-2", [dialog.getByLabel("Doctor"), days.nth(1), time.nth(2)]);
  await dialog.getByLabel("Why are you coming?").fill("Fever for two days");
  await button(dialog, "Book this time").scrollIntoViewIfNeeded();
  await shot(phone, "book-3", [dialog.getByLabel("Why are you coming?"), button(dialog, "Book this time")]);
  await button(dialog, "Book this time").click();
  await dialog.waitFor({ state: "hidden" });
  await wait(6000);
  await shot(phone, "book-4", [phone.getByText("Fever for two days"), button(phone, /^cancel/i)]);
});

// The front desk
await part("desk", async () => {
  const desk = await open("receptionist");
  const doctorsToday = await call("receptionist", "GET", "/queue/doctors-today");
  await go(desk, "/check-in");
  await desk.getByLabel("Card code, patient ID or phone").fill("RPHC-PAT-2026-000020");
  await shot(desk, "checkin-1", [desk.getByLabel("Card code, patient ID or phone"), button(desk, "Find"), button(desk, "Scan card")]);
  await button(desk, "Find").click();
  await desk.getByLabel("Reason for the visit").fill("Cough and cold");
  const priya = await desk.getByLabel("Doctor").locator("option", { hasText: "Priya" }).getAttribute("value");
  await desk.getByLabel("Doctor").selectOption(priya);
  await shot(desk, "checkin-2", [desk.getByLabel("Doctor"), desk.getByLabel("Reason for the visit"), button(desk, "Give token")]);
  await button(desk, "Give token").click();
  await button(desk, "Next patient").waitFor();
  await shot(desk, "checkin-3", [button(desk, "Print"), button(desk, "Next patient")]);
  const karthik = doctorsToday.find((doctor) => /Karthik/.test(doctor.name || doctor.doctorName));
  for (const [number, reason, doctor, priority] of [["000021", "Knee pain", "p"], ["000027", "BP check", "p", "senior_citizen"], ["000030", "Skin rash", "p"], ["000033", "Headache", "p"], ["000012", "Fever", "k", "child"], ["000016", "Stomach pain", "k", "child"]]) {
    const target = doctor === "k" ? karthik : doctorsToday.find((item) => /Priya/.test(item.name || item.doctorName));
    await call("receptionist", "POST", "/queue/walk-in", { patientId: `RPHC-PAT-2026-${number}`, doctorId: target.id || target.doctorId, reason, ...(priority ? { priority } : {}) }).catch((error) => console.log("  walk-in", number, error.message));
  }
});

// The doctor
await part("doctor", async () => {
  let dialog;
  const doctor = await open("doctor");
  await go(doctor, "/");
  await shot(doctor, "doctor-home", [doctor.getByText("Still to see today"), doctor.getByText("Follow-ups this week"), doctor.getByText("Missed visits").first()]);
  await go(doctor, "/doctors");
  const first = doctor.getByRole("button", { name: /^Start with/ }).first();
  await shot(doctor, "consult-1", [first]);
  await first.click();
  await doctor.getByLabel("Main complaint").fill("Cough and cold for three days");
  await doctor.getByLabel("Symptoms").fill("Runny nose, mild fever");
  for (const [label, value] of [["BP upper", "124"], ["BP lower", "80"], ["Pulse", "78"], ["Temp. °C", "37.6"], ["SpO₂ %", "98"], ["Weight kg", "58"]]) await doctor.getByLabel(label).fill(value);
  await doctor.getByLabel("Diagnosis").fill("Common cold");
  await doctor.getByLabel("Advice for the patient").fill("Rest well and drink warm water.");
  await shot(doctor, "consult-2", [doctor.getByLabel("Main complaint"), doctor.getByLabel("BP upper"), doctor.getByLabel("Diagnosis")], { top: doctor.getByLabel("Main complaint") });
  await button(doctor, "Add medicine").click();
  await doctor.getByLabel("Medicine name").fill("Paracetamol");
  await doctor.getByLabel("Days").fill("3");
  await shot(doctor, "consult-3", [doctor.getByLabel("Medicine name"), doctor.getByLabel("Days"), doctor.getByRole("button", { name: "Morning", exact: true })], { top: doctor.getByLabel("Medicine name") });
  await doctor.getByLabel("Add a lab test").selectOption({ index: 1 });
  await button(doctor, "Finish visit").scrollIntoViewIfNeeded();
  await shot(doctor, "consult-4", [doctor.getByText("Send the patient reminders"), button(doctor, "Finish visit")]);
  await button(doctor, "Finish visit").click();
  await doctor.getByText(/visit is finished/).waitFor();
  await wait(5000);
  await doctor.evaluate(() => window.scrollTo(0, 0));
  await shot(doctor, "consult-5", [button(doctor, "Set next visit"), button(doctor, "Download prescription")]);
  await button(doctor, "Set next visit").click();
  dialog = doctor.getByRole("dialog");
  await dialog.getByLabel("Reason").first().fill("Check if the cough is gone");
  await shot(doctor, "next-visit", [dialog.locator("input[type=datetime-local]"), button(dialog, "Schedule visit")]);
  await button(dialog, "Schedule visit").click();
  await dialog.waitFor({ state: "hidden" });
  await doctor.getByRole("button", { name: /^Start with/ }).first().click();
  await wait(800);
  await go(doctor, "/patients/RPHC-PAT-2026-000001");
  await shot(doctor, "record-overview");
  await go(doctor, "/patients/RPHC-PAT-2026-000001?tab=reminders");
  await shot(doctor, "care-plan");
  await go(doctor, "/patients/RPHC-PAT-2026-000001?tab=timeline");
  await shot(doctor, "record-timeline");
  await go(doctor, "/pharmacy");
  await shot(doctor, "pharmacy");
  await go(doctor, "/laboratory");
  await shot(doctor, "laboratory");
  await go(doctor, "/analytics");
  await doctor.getByRole("tab", { name: "Appointments" }).or(button(doctor, "Appointments")).first().click();
  await wait(1500);
  await shot(doctor, "analytics", [], { top: doctor.getByRole("tab", { name: "Appointments" }).or(button(doctor, "Appointments")).first() });
  await go(doctor, "/feedback");
  await shot(doctor, "feedback");
});

// Back at the front desk
await part("billing", async () => {
  const desk = await open("receptionist");
  let dialog;
  await go(desk, "/");
  await shot(desk, "desk-home", [button(desk, "Check in a patient").or(desk.getByRole("link", { name: "Check in a patient" })), desk.getByText("Waiting now")]);
  await go(desk, "/appointments/queue");
  await shot(desk, "queue", [desk.getByText("Waiting", { exact: true })]);
  await go(desk, "/appointments/calendar");
  await shot(desk, "calendar");
  await go(desk, "/appointments");
  await shot(desk, "appointments");
  await go(desk, "/patients/register");
  await shot(desk, "register", [desk.getByLabel("First name"), desk.getByLabel("Phone")]);
  await go(desk, "/patients");
  await shot(desk, "patients");
  await go(desk, "/billing");
  await shot(desk, "billing-1", [button(desk, "New bill"), button(desk, "Take payment")]);
  await button(desk, "New bill").click();
  dialog = desk.getByRole("dialog");
  await dialog.getByLabel("Patient").fill("RPHC-PAT-2026-000020");
  await dialog.getByRole("button", { name: /RPHC-PAT-2026-000020|\w+ \w+/ }).or(dialog.getByRole("option")).filter({ hasText: "000020" }).first().click();
  await dialog.getByLabel("Add from price list").selectOption({ label: await dialog.getByLabel("Add from price list").locator("option", { hasText: "General consultation" }).innerText() });
  await dialog.getByLabel("Add from price list").selectOption({ label: await dialog.getByLabel("Add from price list").locator("option", { hasText: "Medicines" }).innerText() });
  await shot(desk, "billing-2", [dialog.getByLabel("Add from price list"), button(dialog, "Make bill")]);
  await button(dialog, "Make bill").click();
  const record = desk.getByRole("button", { name: /^Record ₹/ });
  await record.waitFor();
  await wait(5500);
  await shot(desk, "billing-3", [desk.getByRole("dialog").getByLabel("Paid by"), record]);
  await record.click();
  await desk.getByRole("dialog").getByText("Paid", { exact: true }).first().waitFor();
  await wait(5500);
  await shot(desk, "billing-4", []);
  await go(desk, "/reports");
  await shot(desk, "reports", [button(desk, "Use template")]);
  await call("receptionist", "POST", "/queue/call-next", {}).catch((error) => console.log("  call next:", error.message));
  const screen = await open(null);
  await go(screen, "/display");
  await shot(screen, "waiting-room");
});

// Reminders go out
await part("reminders", async () => {
  const reader = await open("doctor");
  await go(reader, "/reminders");
  await shot(reader, "reminder-log");
  const today = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  while ((await call("admin", "POST", "/reminders/run", { asOf: `${today}T18:01` })).busy) await wait(300);
  await wait(6000);
});

// The patient's screens
await part("patient", async () => {
  let dialog;
  for (const [size, suffix] of [["phone", "-phone"], ["desktop", ""], ["tablet", "-tablet"]]) {
    const patient = await open("patient", size);
    await go(patient, "/");
    await shot(patient, `home${suffix}`, size === "phone" ? [patient.getByText("Book Appointment")] : []);
    if (size !== "phone") continue;
    await shot(patient, "medicines-phone", [], { top: patient.getByRole("heading", { name: "Today's medicines" }) });
    await shot(patient, "card-phone", [button(patient, "Show large")], { top: patient.getByRole("heading", { name: "My clinic card" }) });
    await go(patient, "/notifications");
    await shot(patient, "notifications-phone");
    await go(patient, "/my-record?tab=prescriptions");
    await button(patient, "Download prescription").first().evaluate((node) => node.scrollIntoView({ block: "center" }));
    await shot(patient, "prescriptions-phone", [button(patient, "Download prescription")]);
    await go(patient, "/my-record?tab=timeline");
    await shot(patient, "timeline-phone");
    await go(patient, "/my-record?tab=reports");
    await shot(patient, "reports-phone");
    await go(patient, "/my-bills");
    await shot(patient, "bills-phone");
    await go(patient, "/my-feedback");
    await shot(patient, "feedback-phone");
    await go(patient, "/family");
    await shot(patient, "family-1", [button(patient, "Add family member"), button(patient, "View record")]);
    await button(patient, "Add family member").click();
    dialog = patient.getByRole("dialog");
    await dialog.getByLabel("First name").fill("Meena");
    await dialog.getByLabel("Last name or initial").fill("S");
    await shot(patient, "family-2", [dialog.getByText("New person"), dialog.getByLabel("First name")]);
    await go(patient, "/family");
    await button(patient, /Whose record/).click();
    await wait(400);
    await shot(patient, "family-3", [patient.getByText("Amma").first()]);
    await go(patient, "/my-health");
    await shot(patient, "health-1", [button(patient, "Add a reading")]);
    await shot(patient, "health-chart", [], { top: patient.getByRole("heading", { name: /over time/ }) });
    await go(patient, "/my-health");
    await button(patient, "Add a reading").click();
    await wait(500);
    await shot(patient, "health-2");
    await go(patient, "/settings");
    await shot(patient, "language-1", [patient.getByText("தமிழ்").last()]);
    await shot(patient, "reminder-settings", [], { top: patient.getByRole("heading", { name: /Which reminders/ }) });
  }
  const context = await browser.newContext({ ...SIZES.phone, locale: "en-IN", timezoneId: "Asia/Kolkata" });
  const away = await context.newPage();
  await signInAs(away, "patient");
  await go(away, "/");
  await away.evaluate(() => navigator.serviceWorker.ready);
  await wait(5000);
  await context.setOffline(true);
  await away.getByText(/You are offline/).first().waitFor();
  await wait(1500);
  await shot(away, "offline-phone");
  const tamil = await open("patient", "phone", { language: "ta" });
  await go(tamil, "/");
  await shot(tamil, "home-tamil");
  const dark = await open("patient", "phone", { theme: "dark" });
  await go(dark, "/");
  await shot(dark, "home-dark");
  for (const [size, suffix] of [["phone", "-phone"], ["tablet", "-tablet"]]) {
    const small = await open("receptionist", size);
    await go(small, "/");
    await shot(small, `desk-home${suffix}`);
    const boss = await open("admin", size);
    await go(boss, "/insights");
    await shot(boss, `insights${suffix}`);
  }
});

// The administrator
await part("admin", async () => {
  let dialog;
  const admin = await open("admin");
  await go(admin, "/");
  await shot(admin, "admin-home");
  await go(admin, "/messages");
  await shot(admin, "messages-1", [admin.getByRole("tab", { name: "Sent messages" }), admin.getByText("Delivery rate"), admin.getByText("Connections", { exact: true })]);
  await shot(admin, "messages-log", [], { top: admin.getByRole("heading", { name: "Messages", exact: true }) });
  await go(admin, "/messages?tab=templates");
  await shot(admin, "templates-1", [button(admin, "Edit")]);
  await button(admin, "Edit").nth(1).click();
  await wait(600);
  await shot(admin, "templates-2", [admin.getByRole("dialog").getByText("Preview").first()]);
  await go(admin, "/messages?tab=announcements");
  await button(admin, "New announcement").click();
  dialog = admin.getByRole("dialog");
  await dialog.getByLabel(/^Title\W*$/).fill("Free eye camp");
  await dialog.getByLabel(/^Message\W*$/).fill("Free eye check-up this Sunday, 9 am to 1 pm, at PHC Kalguddapatti.");
  await shot(admin, "announcement", [dialog.getByLabel(/^Title\W*$/), dialog.getByLabel(/^Message\W*$/)]);
  await go(admin, "/insights");
  await shot(admin, "insights", [admin.getByText("30 days"), admin.getByText("Visits per day")]);
  await go(admin, "/staff");
  await shot(admin, "staff", [button(admin, "Add staff member"), button(admin, "Edit"), button(admin, "New password")]);
  await button(admin, "Add staff member").click();
  await wait(500);
  await shot(admin, "staff-add");
  await go(admin, "/settings");
  await shot(admin, "clinic-settings");
});

// The emails the app wrote
await part("mail", async () => {
  const seen = new Set();
  const mailPage = await (await browser.newContext({ viewport: { width: 640, height: 200 }, deviceScaleFactor: 2 })).newPage();
  for (const mail of mails()) {
    const kind = mail.subject.replace(/\b(\d.*|for .*|on .*|at .*)$/i, "").trim();
    console.log("mail:", mail.to, "|", mail.subject);
    if (seen.has(kind)) continue;
    seen.add(kind);
    await mailPage.setContent(mail.html);
    await mailPage.waitForTimeout(300);
    const name = `mail-${kind.toLowerCase().replace(/\W+/g, "-").replace(/^-|-$/g, "")}`;
    const file = await sharp(await mailPage.screenshot({ fullPage: true })).jpeg({ quality: 88 }).toFile(join(SHOTS, `${name}.jpg`));
    positions[name] = { width: file.width, height: file.height, marks: [], subject: mail.subject, from: mail.from };
  }
});

writeFileSync(POSITIONS, JSON.stringify(positions, null, 1));
console.log(`${Object.keys(positions).length} pictures, ${problems} problems`);
await browser.close();
await db.client.close();
