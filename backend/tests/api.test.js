/* The clinic's key flows, end to end through the API. Run: npm test -w backend */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import jwt from "jsonwebtoken";
import { DateTime } from "luxon";
import { api, closeAll, latestCode, PASSWORD, staff } from "./setup.js";

const { env } = await import("../src/config/env.js");
const { MessageLog } = await import("../src/models/message-log.model.js");
const { Reminder } = await import("../src/models/reminder.model.js");
const { Appointment } = await import("../src/models/appointment.model.js");
const { NextVisit } = await import("../src/models/next-visit.model.js");
const { NotificationTemplate } = await import("../src/models/notification-template.model.js");
const { ReminderPreference } = await import("../src/models/reminder-preference.model.js");
const { Notification } = await import("../src/models/notification.model.js");
const { reminderService } = await import("../src/services/reminder.service.js");
const { messageQueueService, quietUntil } = await import("../src/services/message-queue.service.js");
const { messageCenterService } = await import("../src/services/message-center.service.js");
const { renderEmail } = await import("../src/services/email-layout.js");
const { cleanNamePart, formatName, formatTamilName, splitName } = await import("../src/utils/person-name.js");
const { emailProviderService } = await import("../src/services/email-provider.service.js");

const ZONE = "Asia/Kolkata";
const PHONE = "9876512345";
const people = {};
let patient;
let doctorDay;

before(async () => {
  for (const [role, name] of [["admin", "Admin Person"], ["doctor", "Dr Asha Raman"], ["receptionist", "Front Desk"], ["pharmacist", "Pharmacy Person"]]) people[role] = await staff(role, name);
  const saved = await api("POST", "/doctor-schedules", {
    token: people.admin.token,
    body: { doctorId: people.doctor.id, workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], shiftStart: "09:00", shiftEnd: "17:00", slotDuration: 15, maximumAppointments: 40, department: "General Medicine", consultationRoom: "Room 1" },
  });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  doctorDay = DateTime.now().setZone(ZONE).plus({ days: 1 }).toISODate();
});
after(closeAll);

describe("accounts", () => {
  test("a new patient signs up with a code", async () => {
    const asked = await api("POST", "/auth/code", { body: { purpose: "signup", identifier: PHONE, language: "en" } });
    assert.equal(asked.status, 200, JSON.stringify(asked.body));
    const form = { firstName: "Mala", lastName: "Kannan", gender: "female", dateOfBirth: "1990-05-10", phone: PHONE, email: "mala@example.com", village: "Kalguddapatti", password: PASSWORD, acceptTerms: true };
    const wrong = await api("POST", "/auth/signup", { body: { ...form, code: "000000" === (await latestCode()) ? "111111" : "000000" } });
    assert.equal(wrong.status, 400);
    const done = await api("POST", "/auth/signup", { body: { ...form, code: await latestCode() } });
    assert.equal(done.status, 201, JSON.stringify(done.body));
    const profile = await api("GET", "/me/profile", { token: done.body.data.accessToken });
    patient = { token: done.body.data.accessToken, id: profile.body.data.patientId, qr: profile.body.data.qrCodeValue };
    assert.match(patient.id, /^RPHC-PAT-/);
    assert.equal(await MessageLog.countDocuments({ templateCode: "welcome" }), 1);
  });

  test("codes are never kept in the message log", async () => {
    const log = await MessageLog.findOne({ templateCode: "otp" }).lean();
    assert.doesNotMatch(JSON.stringify(log), new RegExp(await latestCode()));
  });

  test("wrong passwords are refused, right ones accepted", async () => {
    assert.equal((await api("POST", "/auth/login", { body: { email: PHONE, password: "Wrong-password-1" } })).status, 401);
    assert.equal((await api("POST", "/auth/login", { body: { email: PHONE, password: PASSWORD } })).status, 200);
  });

  test("sign in with a code, once only", async () => {
    await api("POST", "/auth/code", { body: { purpose: "login", identifier: PHONE } });
    const code = await latestCode();
    const body = { identifier: PHONE, code };
    assert.equal((await api("POST", "/auth/login-code", { body })).status, 200);
    assert.equal((await api("POST", "/auth/login-code", { body })).status, 400);
  });

  test("reset a password with a code", async () => {
    await api("POST", "/auth/code", { body: { purpose: "reset", identifier: PHONE } });
    const checked = await api("POST", "/auth/reset-code", { body: { identifier: PHONE, code: await latestCode() } });
    assert.equal(checked.status, 200);
    const saved = await api("POST", "/auth/reset-password", { body: { token: checked.body.data.token, password: "Another-Good-7" } });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const login = await api("POST", "/auth/login", { body: { email: PHONE, password: "Another-Good-7" } });
    assert.equal(login.status, 200);
    patient.token = login.body.data.accessToken;
  });

  test("asking for a code doesn't reveal who has an account", async () => {
    const known = await api("POST", "/auth/code", { body: { purpose: "login", identifier: "mala@example.com" } });
    const unknown = await api("POST", "/auth/code", { body: { purpose: "login", identifier: "nobody@example.com" } });
    assert.deepEqual(known.body, unknown.body);
  });

  test("too many tries on one code lock it", async () => {
    await api("POST", "/auth/code", { body: { purpose: "login", identifier: patient.id } });
    const code = await latestCode();
    const wrong = code === "123456" ? "654321" : "123456";
    for (let index = 0; index < 5; index += 1) await api("POST", "/auth/login-code", { body: { identifier: patient.id, code: wrong } });
    assert.equal((await api("POST", "/auth/login-code", { body: { identifier: patient.id, code } })).status, 400);
  });
});

describe("access", () => {
  test("no token, no data", async () => {
    for (const url of ["/patients", "/messages", "/billing/invoices", "/me/profile", "/dashboard/summary", "/users"]) assert.equal((await api("GET", url)).status, 401, url);
  });
  test("patients can't open staff data", async () => {
    for (const url of ["/patients", "/messages", "/billing/invoices", "/dashboard/reception", "/queue", "/users", "/feedback"]) assert.equal((await api("GET", url, { token: patient.token })).status, 403, url);
  });
  test("staff only reach what their role needs", async () => {
    assert.equal((await api("GET", "/messages", { token: people.receptionist.token })).status, 403);
    assert.equal((await api("GET", "/users", { token: people.doctor.token })).status, 403);
    assert.equal((await api("GET", "/billing/invoices", { token: people.doctor.token })).status, 403);
    assert.equal((await api("POST", "/queue/call-next", { token: people.pharmacist.token, body: {} })).status, 403);
  });
  test("query operators in input are not run", async () => {
    assert.notEqual((await api("POST", "/auth/login", { body: { email: { $ne: null }, password: { $ne: null } } })).status, 200);
  });
});

describe("booking", () => {
  let first;
  test("a patient books and gets a message", async () => {
    const booked = await api("POST", "/me/appointments", { token: patient.token, body: { doctorId: people.doctor.id, date: doctorDay, appointmentDate: doctorDay, startTime: "10:00", reason: "Fever" } });
    assert.equal(booked.status, 201, JSON.stringify(booked.body));
    first = await Appointment.findOne({ startTime: "10:00" }).lean();
    const log = await MessageLog.findOne({ templateCode: "appointment_booked" }).lean();
    assert.equal(log.channel, "email");
    assert.match(log.body, /Dr Asha Raman/);
    assert.match(log.buttonUrl, /my-appointments/);
  });
  test("the same time can't be booked twice", async () => {
    const again = await api("POST", "/appointments", { token: people.receptionist.token, body: { patientId: patient.id, doctorId: people.doctor.id, department: "General Medicine", appointmentDate: doctorDay, startTime: "10:00", endTime: "10:15", appointmentType: "Consultation", reason: "Cough" } });
    assert.equal(again.status, 409);
  });
  test("moving and cancelling send one message each", async () => {
    const moved = await api("POST", `/appointments/${first._id}/reschedule`, { token: people.receptionist.token, body: { appointmentDate: doctorDay, startTime: "11:00", endTime: "11:15", reason: "Doctor busy" } });
    assert.equal(moved.status, 200, JSON.stringify(moved.body));
    assert.equal(await MessageLog.countDocuments({ templateCode: "appointment_rescheduled" }), 1);
    assert.equal(await MessageLog.countDocuments({ templateCode: "appointment_booked" }), 1);
    const next = moved.body.data.next._id;
    assert.equal((await api("POST", `/appointments/${next}/cancel`, { token: people.receptionist.token, body: { reason: "Asked by phone" } })).status, 200);
    assert.equal(await MessageLog.countDocuments({ templateCode: "appointment_cancelled" }), 1);
  });
});

describe("front desk, consultation and prescription", () => {
  let entry;
  test("scan the QR card and give a token", async () => {
    const found = await api("GET", `/queue/lookup?code=${encodeURIComponent(patient.qr)}`, { token: people.receptionist.token });
    assert.equal(found.body.data[0].patient.patientId, patient.id);
    const token = await api("POST", "/queue/walk-in", { token: people.receptionist.token, body: { patientId: patient.id, doctorId: people.doctor.id, reason: "Fever since two days" } });
    assert.equal(token.status, 201, JSON.stringify(token.body));
    entry = token.body.data.queueEntry;
    const mine = await api("GET", "/me/queue", { token: patient.token });
    assert.equal(mine.body.data.token, entry.displayToken);
  });
  test("the public screen shows tokens, not names", async () => {
    const screen = await api("GET", "/queue/public");
    assert.equal(screen.status, 200);
    assert.doesNotMatch(JSON.stringify(screen.body), /Mala/);
  });
  test("the doctor sees the patient and prescribes", async () => {
    const called = await api("POST", `/queue/${entry._id}/status`, { token: people.doctor.token, body: { status: "called" } });
    assert.equal(called.status, 200, JSON.stringify(called.body));
    const started = await api("POST", "/consultations/start", { token: people.doctor.token, body: { queueEntryId: entry._id } });
    assert.equal(started.status, 200, JSON.stringify(started.body));
    const done = await api("POST", "/consultations/complete", {
      token: people.doctor.token,
      body: { queueEntryId: entry._id, complaint: "Fever", diagnosis: "Viral fever", advice: "Rest and fluids. நிறைய தண்ணீர் குடிக்கவும்.", prescription: [{ name: "Paracetamol", strength: "500 mg", dose: "1 tablet", frequency: "Three times a day", duration: "3 days", quantity: 9 }] },
    });
    assert.ok([200, 201].includes(done.status), JSON.stringify(done.body));
    assert.equal(await MessageLog.countDocuments({ templateCode: "prescription_added" }), 1);
  });
  test("the patient downloads the prescription, others can't", async () => {
    const record = await api("GET", "/me/health-record", { token: patient.token });
    const number = record.body.data.prescriptions[0].prescriptionNumber;
    const pdf = await api("GET", `/me/prescriptions/${number}/pdf`, { token: patient.token });
    assert.equal(pdf.body.subarray(0, 5).toString(), "%PDF-");
    assert.equal((await api("GET", `/me/prescriptions/${number}/pdf`)).status, 401);
    const timeline = await api("GET", "/me/timeline", { token: patient.token });
    assert.ok(timeline.body.data.some((event) => event.type === "prescription"));
  });
  test("feedback is accepted once", async () => {
    const waiting = await api("GET", "/me/feedback", { token: patient.token });
    const body = { visitRef: waiting.body.data.waiting[0].visitRef, rating: 5, topics: ["staff"], comment: "Kind doctor" };
    assert.equal((await api("POST", "/me/feedback", { token: patient.token, body })).status, 201);
    assert.equal((await api("POST", "/me/feedback", { token: patient.token, body })).status, 409);
    const list = await api("GET", "/feedback", { token: people.admin.token });
    assert.equal(list.body.data.average, 5);
  });
});

describe("billing", () => {
  let bill;
  const receptionist = () => people.receptionist.token;
  test("totals are exact and overpaying is refused", async () => {
    const made = await api("POST", "/billing/invoices", { token: receptionist(), body: { patientId: patient.id, items: [{ description: "Consultation", quantity: 1, price: 50.1 }, { description: "Tablets", quantity: 3, price: 0.2 }], discount: 0.7 } });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    bill = made.body.data;
    assert.equal(bill.total, 50);
    assert.equal((await api("POST", `/billing/invoices/${bill.id}/payments`, { token: receptionist(), body: { amount: 60, method: "cash" } })).status, 400);
  });
  test("two people recording the same payment count once", async () => {
    const pay = () => api("POST", `/billing/invoices/${bill.id}/payments`, { token: receptionist(), body: { amount: 50, method: "upi" } });
    const results = (await Promise.all([pay(), pay()])).map((result) => result.status).sort();
    assert.deepEqual(results, [201, 409]);
    const mine = await api("GET", "/me/bills", { token: patient.token });
    assert.equal(mine.body.data[0].status, "paid");
    const pdf = await api("GET", `/me/bills/${bill.id}/pdf`, { token: patient.token });
    assert.equal(pdf.body.subarray(0, 5).toString(), "%PDF-");
  });
});

describe("messages and reminders", () => {
  test("quiet hours are 9 PM to 7 AM", () => {
    const at = (text) => DateTime.fromISO(`2027-01-05T${text}`, { zone: ZONE });
    assert.equal(quietUntil(at("20:59")), null);
    assert.equal(quietUntil(at("21:00")).toFormat("dd HH:mm"), "06 07:00");
    assert.equal(quietUntil(at("06:59")).toFormat("dd HH:mm"), "05 07:00");
    assert.equal(quietUntil(at("07:00")), null);
  });

  test("the day-before reminder goes out once, on every chosen channel", async () => {
    const visitAt = DateTime.fromISO(`${doctorDay}T15:00`, { zone: ZONE }).plus({ days: 3 });
    const set = await api("PUT", `/patients/${patient.id}/care-plan/next-visit`, { token: people.doctor.token, body: { scheduledAt: visitAt.toFormat("yyyy-LL-dd'T'HH:mm"), reason: "Review" } });
    assert.equal(set.status, 200, JSON.stringify(set.body));
    const tick = () => reminderService.runTick({ asOf: visitAt.minus({ days: 1 }).set({ hour: 18, minute: 5 }).toFormat("yyyy-LL-dd'T'HH:mm") });
    await tick();
    await tick();
    assert.equal(await Reminder.countDocuments({ type: "visit_day_before", status: "sent" }), 1);
    assert.equal(await MessageLog.countDocuments({ templateCode: "visit_day_before" }), 1);
    assert.equal(await NextVisit.countDocuments({ status: "scheduled" }), 1);
  });

  test("a failing email is retried, then goes by SMS", async (t) => {
    t.mock.method(emailProviderService, "getStatus", () => ({ channel: "email", provider: "brevo", configured: true, live: true }));
    t.mock.method(emailProviderService, "send", async () => {
      throw new Error("Provider error: mailbox full");
    });
    const log = await messageQueueService.enqueue({ channel: "email", code: "welcome", variables: { patient_name: "Mala" }, address: "mala@example.com", recipientName: "Mala", fallbackPhone: `+91${PHONE}`, urgent: true, category: "system" });
    for (let index = 0; index < 3; index += 1) {
      await MessageLog.updateOne({ _id: log._id }, { $set: { nextAttemptAt: new Date(0) } });
      await messageQueueService.sendNow(log);
    }
    const failed = await MessageLog.findById(log._id).lean();
    assert.equal(failed.status, "failed");
    assert.equal(failed.attempts, 3);
    assert.match(failed.error, /mailbox full/);
    assert.equal(await MessageLog.countDocuments({ fallbackOf: log._id, channel: "sms" }), 1);
  });

  test("delivery reports need the secret", async () => {
    await MessageLog.create({ channel: "sms", status: "sent", providerMessageId: "SM123", address: `+91${PHONE}`, body: "x" });
    const body = { MessageSid: "SM123", MessageStatus: "delivered" };
    assert.equal((await api("POST", "/webhooks/messages/twilio/wrong", { body })).status, 404);
    assert.equal((await api("POST", "/webhooks/messages/twilio/webhook-secret-for-checks", { body })).status, 200);
    assert.equal((await MessageLog.findOne({ providerMessageId: "SM123" }).lean()).status, "delivered");
  });

  test("the opt-out link works without signing in", async () => {
    const { optOutToken } = await ReminderPreference.findOne({ optOutToken: { $exists: true } }).lean();
    const url = `/public/message-choices/${optOutToken}`;
    assert.equal((await api("GET", url)).body.data.channels.email, true);
    const saved = await api("PUT", url, { body: { email: false, sms: false, whatsapp: false } });
    assert.deepEqual(saved.body.data.channels, { email: false, sms: false, whatsapp: false });
    const before = await MessageLog.countDocuments({ channel: { $ne: "push" } });
    await api("PUT", `/patients/${patient.id}/care-plan/next-visit`, { token: people.doctor.token, body: { scheduledAt: DateTime.now().setZone(ZONE).plus({ days: 9 }).toFormat("yyyy-LL-dd'T'10:30"), reason: "Review" } });
    assert.equal(await MessageLog.countDocuments({ channel: { $ne: "push" } }), before);
    await api("PUT", url, { body: { email: true, sms: true, whatsapp: false } });
  });

  test("templates reject unknown variables", async () => {
    const template = await NotificationTemplate.findOne({ templateCode: "appointment_booked", channel: "sms", language: "en" }).lean();
    const url = `/messages/templates/${template._id}`;
    assert.equal((await api("PUT", url, { token: people.admin.token, body: { body: "Hello {pasword}" } })).status, 400);
    assert.equal((await api("PUT", url, { token: people.admin.token, body: { body: "Hello {patient_name}, see you {date}" } })).status, 200);
    assert.equal((await api("POST", `${url}/restore`, { token: people.admin.token })).status, 200);
  });

  test("an announcement reaches each person once", async () => {
    const made = await api("POST", "/messages/campaigns", { token: people.admin.token, body: { title: "Clinic closed on Friday", message: "Dear {patient_name}, we are closed this Friday.", channels: ["in_app", "email"], audience: { type: "everyone" } } });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    await messageCenterService.runDueCampaigns();
    await messageCenterService.runDueCampaigns();
    assert.equal(await MessageLog.countDocuments({ templateCode: "announcement" }), 1);
    assert.equal(await Notification.countDocuments({ "metadata.campaignId": made.body.data.id }), 1);
    assert.match((await MessageLog.findOne({ templateCode: "announcement" }).lean()).body, /Dear K\. Mala/);
  });

  test("email text is escaped", () => {
    const { html } = renderEmail({ subject: "Hi", greetingName: "<script>alert(1)</script>", body: "a & b", buttonLabel: "Open", buttonUrl: "javascript:alert(1)", clinic: { name: "Clinic" } });
    assert.doesNotMatch(html, /<script>|javascript:/);
  });
});

describe("downloads", () => {
  test("reports come as PDF, spreadsheet and CSV", async () => {
    for (const [format, start] of [["pdf", "%PDF"], ["xlsx", "PK"], ["csv", "\uFEFF\"Patient ID\""]]) {
      const response = await api("GET", `/reports/export?module=patients&fields=patientId&fields=fullName&preset=this_year&exportFormat=${format}`, { token: people.admin.token });
      assert.equal(response.status, 200, format);
      assert.ok(response.body.toString("utf8").startsWith(start), format);
    }
  });
});

describe("installable app", () => {
  test("an admin adds a version and everyone sees the newest one", async () => {
    const body = { platform: "android", version: "1.0.0", versionCode: 10, downloadUrl: "/downloads/rhms-1.0.0.apk", fileSizeBytes: 500000, releasedAt: "2026-12-30" };
    assert.equal((await api("POST", "/app-releases", { token: people.doctor.token, body })).status, 403);
    assert.equal((await api("POST", "/app-releases", { token: people.admin.token, body: { ...body, downloadUrl: "javascript:alert(1)" } })).status, 400);
    assert.equal((await api("POST", "/app-releases", { token: people.admin.token, body })).status, 201);
    assert.equal((await api("POST", "/app-releases", { token: people.admin.token, body })).status, 409);
    const next = await api("POST", "/app-releases", { token: people.admin.token, body: { ...body, version: "1.1.0", versionCode: 11 } });
    assert.equal((await api("GET", "/public/app-releases")).body.data.android.version, "1.1.0");
    await api("PUT", `/app-releases/${next.body.data.id}`, { token: people.admin.token, body: { published: false } });
    assert.equal((await api("GET", "/public/app-releases")).body.data.android.version, "1.0.0");
  });

  test("a sign-in in use is renewed, and signing out ends it", async () => {
    const signedIn = await api("POST", "/auth/login", { body: { email: people.receptionist.email, password: PASSWORD } });
    assert.equal(signedIn.status, 200, JSON.stringify(signedIn.body));
    const { refreshToken } = signedIn.body.data;
    const fresh = await api("POST", "/auth/refresh", { body: { refreshToken } });
    assert.equal(fresh.body.data.refreshToken, undefined, "a new sign-in needs no renewal");
    // The same token as it would look two days later.
    const { iat, exp, ...rest } = jwt.decode(refreshToken);
    const older = jwt.sign({ ...rest, iat: iat - 2 * 86400, exp: exp - 2 * 86400 }, env.jwtRefreshSecret);
    const renewed = await api("POST", "/auth/refresh", { body: { refreshToken: older } });
    const next = renewed.body.data.refreshToken;
    assert.ok(jwt.decode(next).exp > exp - 2 * 86400);
    assert.equal((await api("POST", "/auth/refresh", { body: { refreshToken: next } })).status, 200);
    await api("POST", "/auth/logout", { body: { refreshToken: next } });
    assert.equal((await api("POST", "/auth/refresh", { body: { refreshToken: next } })).status, 401);
    assert.equal((await api("POST", "/auth/refresh", { body: { refreshToken: older } })).status, 401);
  });
});

describe("archiving", () => {
  test("an archived patient can't sign in, and can be restored", async () => {
    assert.equal((await api("POST", `/patients/${patient.id}/archive`, { token: people.admin.token })).status, 200);
    assert.equal((await api("GET", "/me/profile", { token: patient.token })).status, 401);
    assert.equal((await api("GET", "/patients/archived", { token: people.admin.token })).body.data[0].patientId, patient.id);
    assert.equal((await api("POST", `/patients/${patient.id}/restore`, { token: people.admin.token })).status, 200);
    assert.equal((await api("GET", `/patients/${patient.id}`, { token: people.receptionist.token })).status, 200);
  });
});

describe("small edits keep the rest of the record", () => {
  const admin = () => people.admin.token;
  test("a follow-up marked done keeps its patient and notes", async () => {
    const made = await api("POST", "/operations/follow-up-tasks", { token: admin(), body: { patientId: "RPHC-PAT-1", patientName: "K. Mala", village: "Bargur", category: "due_today", reason: "Check wound", notes: "Call first", dueDate: "2027-01-05" } });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    const { taskNumber } = made.body.data;
    const done = (await api("PATCH", `/operations/follow-up-tasks/${taskNumber}`, { token: admin(), body: { status: "completed" } })).body.data;
    assert.deepEqual([done.status, done.patientName, done.village, done.notes], ["completed", "K. Mala", "Bargur", "Call first"]);
  });
  test("removing a medicine, supplier, lab test or vaccine keeps its details", async () => {
    for (const [url, body, field] of [
      ["/pharmacy/medicines", { genericName: "Cetirizine", strength: "10 mg", reorderLevel: 25 }, "reorderLevel"],
      ["/pharmacy/suppliers", { name: "Kaveri Medicals", phone: "9443022222" }, "phone"],
      ["/laboratory/tests", { testCode: "UC1", testName: "Urine culture", defaultPrice: 120 }, "defaultPrice"],
      ["/vaccination/vaccines", { vaccineName: "Typhoid", dosage: "0.5 ml" }, "dosage"],
    ]) {
      const made = await api("POST", url, { token: admin(), body });
      const removed = await api("POST", `${url}/${made.body.data._id}/deactivate`, { token: admin() });
      assert.equal(removed.body.data[field], body[field], url);
      assert.equal(removed.body.data.activeStatus, false, url);
    }
  });
  test("a missing value or unknown ID gets a clear answer", async () => {
    assert.equal((await api("POST", "/platform/devices", { token: admin(), body: {} })).status, 400);
    assert.equal((await api("PATCH", "/pharmacy/medicines/not-an-id", { token: admin(), body: { strength: "5 mg" } })).status, 404);
  });
});

describe("names, address and project details", () => {
  test("names are written one way, whatever was typed", () => {
    const written = (title, firstName, lastName) => formatName({ title, firstName: cleanNamePart(firstName), lastName: cleanNamePart(lastName) });
    assert.equal(written("Dr.", "senthil kumar", "k"), "Dr. K. Senthil Kumar");
    assert.equal(written("", "SELVI", "R."), "R. Selvi");
    assert.equal(written("", "Mala", "Kannan"), "K. Mala");
    assert.equal(written("", "Nithya", "K C"), "K. C. Nithya");
    assert.equal(written("", "Divya", ""), "Divya");
    assert.equal(formatTamilName({ title: "Dr.", firstNameTa: "செந்தில் குமார்", lastNameTa: "க" }), "டாக்டர் க. செந்தில் குமார்");
    assert.deepEqual(splitName("Dr. Priya Natarajan"), { title: "Dr.", firstName: "Priya", lastName: "Natarajan" });
    assert.deepEqual(splitName("R. Senthil Kumar"), { title: "", firstName: "Senthil Kumar", lastName: "R" });
    assert.deepEqual(splitName("Mythili K C"), { title: "", firstName: "Mythili", lastName: "K C" });
  });

  test("an admin adds a doctor, and Tamil readers get the Tamil name", async () => {
    const body = { firstName: "senthil kumar", lastName: "K", firstNameTa: "செந்தில் குமார்", lastNameTa: "க", email: "senthil@clinic.example", role: "doctor", password: PASSWORD };
    const made = await api("POST", "/users", { token: people.admin.token, body });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    assert.equal(made.body.data.fullName, "Dr. K. Senthil Kumar");
    const { accessToken: token } = (await api("POST", "/auth/login", { body: { identifier: PHONE, email: PHONE, password: PASSWORD } })).body.data || {};
    for (const reader of [people.admin.token, token].filter(Boolean)) {
      const names = await api("POST", "/names", { token: reader, body: { names: ["Dr. K. Senthil Kumar", "Nobody"] } });
      assert.deepEqual(names.body.data, { "Dr. K. Senthil Kumar": "டாக்டர் க. செந்தில் குமார்" });
    }
    assert.equal((await api("POST", "/names", { body: { names: ["Dr. K. Senthil Kumar"] } })).status, 401);
  });

  test("the address an admin saves is used on the website", async () => {
    const address = { line1: "Sri Vinayaga Vidyalaya Matric School", village: "Kalguddapatti", district: "Krishnagiri", state: "Tamil Nadu", pinCode: "635106", country: "India" };
    const saved = await api("PUT", "/system/clinic", { token: people.admin.token, body: { address } });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const { clinic, project } = (await api("GET", "/public/clinic")).body.data;
    assert.equal(clinic.address, "Sri Vinayaga Vidyalaya Matric School, Kalguddapatti, Krishnagiri District, Tamil Nadu 635106, India");
    assert.deepEqual(project.team.map((person) => `${person.registerNumber} ${person.name}`), ["7376232AD209 POORNESH S", "7376232AD204 NITHISH KUMAR K C", "7376232AD199 MYTHISH"]);
    assert.equal((await api("PUT", "/system/clinic", { token: people.receptionist.token, body: { address } })).status, 403);
    assert.equal((await api("PUT", "/system/clinic", { token: people.admin.token, body: { address: { pinCode: "63" } } })).status, 400);
  });
});

describe("backups", () => {
  test("a backup is locked, holds everything, and can be restored", async () => {
    const { mkdtemp, readFile, rm, writeFile } = await import("node:fs/promises");
    const { default: os } = await import("node:os");
    const { default: path } = await import("node:path");
    const { default: mongoose } = await import("mongoose");
    const { checkBackupFile, restoreBackupFile } = await import("../src/utils/backup-file.js");
    const temporary = await mkdtemp(path.join(os.tmpdir(), "rhms-backup-"));
    const before = env.backupStoragePath;
    const target = mongoose.connection.useDb(`${mongoose.connection.name}_restored`).db;
    const source = mongoose.connection.db;
    env.backupStoragePath = temporary;
    try {
      await target.dropDatabase();
      // An uploaded file and exact kinds of numbers must survive too.
      const upload = new mongoose.mongo.GridFSBucket(source, { bucketName: "backup_check" }).openUploadStream("scan.pdf");
      upload.end(Buffer.alloc(600000, 7));
      await new Promise((resolve, reject) => upload.on("finish", resolve).on("error", reject));
      await source.collection("backup_check_kinds").insertOne({ whole: new mongoose.mongo.Double(5), long: mongoose.mongo.Long.fromString("9007199254740993"), at: new Date(0) });

      assert.equal((await api("POST", "/system/backups", { token: people.receptionist.token })).status, 403);
      const made = await api("POST", "/system/backups", { token: people.admin.token });
      assert.equal(made.status, 200, JSON.stringify(made.body));
      const job = made.body.data;
      assert.equal(job.encrypted, true);
      assert.equal(job.storageLocation, undefined);

      assert.equal((await api("GET", `/system/backups/${job._id}/file`, { token: people.receptionist.token })).status, 403);
      const sent = await api("GET", `/system/backups/${job._id}/file`, { token: people.admin.token });
      assert.equal(sent.status, 200);
      const file = path.join(temporary, "downloaded");
      await writeFile(file, sent.body);

      // Neither the key nor a patient's details can be read in the file, in plain form or as base64.
      for (const text of [sent.body.toString("latin1"), Buffer.from(sent.body.toString("latin1"), "base64").toString("latin1")]) {
        for (const secret of [env.backupEncryptionKey, "Kalguddapatti", PHONE, "passwordHash"]) assert.ok(!text.includes(secret));
      }
      await assert.rejects(checkBackupFile(file, "another key"), /cannot be opened/);
      for (const spoil of [(data) => { data[data.length >> 1] ^= 1; return data; }, (data) => { data[10] ^= 1; return data; }, (data) => data.subarray(0, -40)]) {
        await writeFile(`${file}.bad`, spoil(Buffer.from(sent.body)));
        await assert.rejects(checkBackupFile(`${file}.bad`, env.backupEncryptionKey), /cannot be opened/);
        await assert.rejects(restoreBackupFile(`${file}.bad`, env.backupEncryptionKey, target), /cannot be opened/);
      }
      assert.equal((await target.listCollections().toArray()).length, 0, "a damaged file must not write anything");
      await assert.rejects(restoreBackupFile(file, env.backupEncryptionKey, source), /not empty/);

      const restored = await restoreBackupFile(file, env.backupEncryptionKey, target);
      assert.equal(restored.records, job.recordCount);
      const raw = async (db, name) => (await db.collection(name).find({}, { raw: true }).sort({ _id: 1 }).toArray()).map((row) => row.toString("base64"));
      for (const { name } of await source.listCollections({ type: "collection" }).toArray()) {
        if (name.startsWith("system.")) continue;
        // These differ on purpose: sign-ins and codes are left out, and making the backup writes a row itself.
        if (!["users", "backupjobs", "auditlogs", "otp_codes", "rate_limit_hits"].includes(name)) assert.deepEqual(await raw(target, name), await raw(source, name), name);
        const indexes = async (db) => (await db.collection(name).listIndexes().toArray()).map((index) => index.name).sort();
        assert.deepEqual(await indexes(target), await indexes(source), name);
      }
      const user = await target.collection("users").findOne({ role: "admin" });
      assert.ok(user.passwordHash);
      assert.equal(user.refreshTokens, undefined);
      assert.equal(user.activeSessions, undefined);
      assert.equal(await target.collection("otp_codes").countDocuments(), 0);

      await rm(path.join(temporary, `${job.backupNumber}.rhmsbackup`));
      assert.equal((await api("GET", `/system/backups/${job._id}/file`, { token: people.admin.token })).status, 410);
      assert.ok(await readFile(file));
    } finally {
      env.backupStoragePath = before;
      await target.dropDatabase();
      await rm(temporary, { recursive: true, force: true });
    }
  });
});
