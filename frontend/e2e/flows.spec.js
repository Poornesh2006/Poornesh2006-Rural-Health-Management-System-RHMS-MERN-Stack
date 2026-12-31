import { copyFileSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import mongoose from "mongoose";
import { signInAs } from "./helpers.js";
import { DATABASE_URL } from "./settings.js";

/* The journeys that matter most, done the way a person would do them. */
let db;
test.beforeAll(async () => {
  db = (await mongoose.createConnection(DATABASE_URL).asPromise()).db;
});
test.afterAll(() => db.client.close());

const newPhone = () => `9${String(Date.now()).slice(-9)}`;
/** The newest one-time code written to the message preview (no real SMS is sent here). */
async function latestCode(since) {
  let row;
  await expect.poll(async () => (row = await db.collection("message_outbox").findOne({ createdAt: { $gte: since }, body: /\b\d{6}\b/ }, { sort: { createdAt: -1 } })), { timeout: 10000 }).toBeTruthy();
  return row.body.match(/\b\d{6}\b/)[0];
}

test("a new patient signs up, books a visit, cancels it and signs in with a code", async ({ page }) => {
  const phone = newPhone();
  await page.goto("/signup");
  await page.getByLabel("First name").fill("Kavitha");
  await page.getByLabel("Last name or initial").fill("Raman");
  await page.getByLabel("Gender").selectOption("female");
  await page.getByLabel("Date of birth").fill("1992-04-11");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByLabel("Village or town").fill("Kalguddapatti");
  await page.getByLabel("Choose a password").fill("Lotus-Garden-22");
  await page.getByRole("checkbox").check();
  let since = new Date();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("6-digit code").fill(await latestCode(since));
  await page.getByRole("button", { name: /create/i }).click();
  await expect(page.getByRole("heading", { name: /Hello, Kavitha/ })).toBeVisible({ timeout: 20000 });

  await page.goto("/my-appointments?book=1");
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Doctor").selectOption({ index: 1 });
  const days = dialog.getByRole("group", { name: /day/i }).getByRole("button", { disabled: false });
  await days.nth(1).click();
  await dialog.getByRole("button", { name: /^\d+:\d+ [ap]m$/i }).first().click();
  await dialog.getByLabel("Why are you coming?").fill("Fever for two days");
  await dialog.getByRole("button", { name: "Book this time" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Fever for two days")).toBeVisible();
  await expect.poll(() => db.collection("message_logs").countDocuments({ templateCode: "appointment_booked", createdAt: { $gte: since } })).toBeGreaterThan(0);

  // The booking is on the home page, and the welcome message names the clinic.
  await page.goto("/");
  await expect(page.getByText("Fever for two days")).toBeVisible();
  await page.goto("/notifications");
  await expect(page.getByText(/^Welcome to \S+/).first()).toBeVisible();
  await page.goto("/my-appointments");

  await page.getByRole("button", { name: /^cancel/i }).first().click();
  await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: /cancel/i }).last().click();
  await expect(page.getByText("Cancelled").first()).toBeVisible();

  await page.evaluate(() => localStorage.clear());
  await page.goto("/login");
  await page.getByRole("tab", { name: "One-time code" }).or(page.getByRole("button", { name: "One-time code" })).first().click();
  await page.locator("form input").first().fill(phone);
  since = new Date();
  await page.locator("form button[type=submit]").click();
  await page.getByLabel("6-digit code").fill(await latestCode(since));
  await page.locator("form button[type=submit]").click();
  await expect(page.getByRole("heading", { name: /Hello, Kavitha/ })).toBeVisible({ timeout: 20000 });
});

test("front desk gives a token, the doctor prescribes, the pharmacy sees it, the bill is paid", async ({ browser }, info) => {
  const patient = await db.collection("patients").findOne({ patientId: info.project.name === "flows" ? "RPHC-PAT-2026-000020" : "RPHC-PAT-2026-000021" });
  const newPage = async (role) => {
    const page = await (await browser.newContext(info.project.use)).newPage();
    await signInAs(page, role);
    return page;
  };

  const desk = await newPage("receptionist");
  await desk.goto("/check-in");
  await desk.getByLabel("Card code, patient ID or phone").fill(patient.patientId);
  await desk.getByRole("button", { name: "Find" }).click();
  await expect(desk.getByText(patient.firstName).first()).toBeVisible();
  const priya = await desk.getByLabel("Doctor").locator("option", { hasText: "Priya" }).count();
  test.skip(!priya, "The doctor has no clinic today");
  await desk.getByLabel("Doctor").selectOption({ value: await desk.getByLabel("Doctor").locator("option", { hasText: "Priya" }).getAttribute("value") });
  await desk.getByLabel("Reason for the visit").fill("Cough and cold");
  await desk.getByRole("button", { name: "Give token" }).click();
  await expect(desk.getByRole("button", { name: "Next patient" })).toBeVisible();

  const doctor = await newPage("doctor");
  await doctor.goto("/doctors");
  await doctor.getByRole("button", { name: `Start with ${patient.fullName}` }).click();
  await doctor.getByLabel("Main complaint").fill("Cough and cold");
  await doctor.getByRole("button", { name: "Finish visit" }).click();
  await expect(doctor.getByText("Write a diagnosis")).toBeVisible();
  await doctor.getByLabel("Diagnosis").fill("Common cold");
  await doctor.getByRole("button", { name: "Add medicine" }).click();
  await doctor.getByLabel("Medicine name").fill("Paracetamol");
  await doctor.getByLabel("Days").fill("3");
  await doctor.getByLabel("Add a lab test").selectOption({ index: 1 });
  if (process.env.E2E_SCREENSHOTS) await doctor.screenshot({ path: `../docs/screenshots/${info.project.name === "flows" ? "laptop-chrome" : "iphone-15-pro"}/doctor-consultation.jpg`, type: "jpeg", quality: 80 });
  await doctor.getByRole("button", { name: "Finish visit" }).click();
  await expect(doctor.getByText(/visit is finished/)).toBeVisible();
  const download = doctor.waitForEvent("download");
  await doctor.getByRole("button", { name: "Download prescription" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);

  // The patient's own dose reminders were created too.
  expect(await db.collection("medicationdoses").countDocuments({ patientRef: patient._id })).toBeGreaterThan(0);
  const pharmacist = await newPage("pharmacist");
  await pharmacist.goto("/pharmacy");
  await expect(pharmacist.getByText(patient.fullName).or(pharmacist.getByText(patient.patientId)).first()).toBeVisible();

  await desk.goto("/billing");
  await desk.getByRole("button", { name: "New bill" }).click();
  const dialog = desk.getByRole("dialog");
  await dialog.getByLabel("Patient").fill(patient.patientId);
  await dialog.getByRole("button", { name: new RegExp(patient.firstName) }).or(dialog.getByRole("option", { name: new RegExp(patient.firstName) })).first().click();
  await dialog.getByLabel("Add from price list").selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Make bill" }).click();
  await desk.getByRole("button", { name: /^Record ₹/ }).click();
  await expect(desk.getByRole("dialog").getByText("Paid", { exact: true }).first()).toBeVisible();
});

test("an admin changes a message, writes an announcement and blocks a number", async ({ page }) => {
  await signInAs(page, "admin");
  await page.goto("/messages?tab=templates");
  await page.getByRole("button", { name: "Edit" }).first().click();
  await expect(page.getByRole("dialog").getByText("Preview")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Announcements" }).click();
  await page.getByRole("button", { name: "New announcement" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/^Title\W*$/).fill("Eye camp");
  await dialog.getByLabel(/^Message\W*$/).fill("Free eye check-up this Sunday, 9 am to 1 pm.");
  await dialog.getByRole("button", { name: "Send now" }).click();
  await page.getByRole("button", { name: "Send now" }).last().click();
  await expect(page.getByText("Eye camp").first()).toBeVisible();
  await page.getByRole("tab", { name: "Do not contact" }).click();
  await page.getByLabel("Mobile number or email").fill("9333300000");
  await page.getByRole("button", { name: "Block" }).click();
  await expect(page.getByText("+919333300000").filter({ visible: true }).first()).toBeVisible();
});

test("a patient can't open staff screens, and a visitor is sent to sign in", async ({ page, browser }) => {
  await page.goto("/billing");
  await expect(page).toHaveURL(/login/);
  const patient = await (await browser.newContext()).newPage();
  await signInAs(patient, "patient");
  for (const path of ["/billing", "/staff", "/messages", "/patients"]) {
    await patient.goto(path);
    await expect(patient.getByRole("heading", { level: 1 })).toContainText(/access|allowed|can't/i);
  }
});

test("an administrator makes a backup and downloads the locked file", async ({ page }) => {
  await signInAs(page, "admin");
  await page.goto("/settings");
  const card = page.locator("section, div").filter({ has: page.getByRole("button", { name: "Create backup" }) }).last();
  const before = await db.collection("backupjobs").countDocuments({ status: "completed" });
  await card.getByRole("button", { name: "Create backup" }).click();
  await expect.poll(() => db.collection("backupjobs").countDocuments({ status: "completed" }), { timeout: 40000 }).toBeGreaterThan(before);
  await expect(card.getByRole("button", { name: "Create backup" })).toBeEnabled();
  const waiting = page.waitForEvent("download");
  await card.getByRole("button", { name: "Download", exact: true }).first().click();
  const download = await waiting;
  expect(download.suggestedFilename()).toMatch(/^BKP-\d+\.rhmsbackup$/);
  const file = await download.path();
  if (process.env.KEEP_BACKUP) copyFileSync(file, process.env.KEEP_BACKUP);
  expect(readFileSync(file).subarray(0, 8).toString()).toBe("RHMSBKP2");
});
