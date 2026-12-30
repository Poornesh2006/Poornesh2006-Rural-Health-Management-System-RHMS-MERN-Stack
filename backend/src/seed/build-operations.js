/*
 * Seed part 3: reminder and notification history, uploaded reports, and the
 * community / operations records (households, follow-up tasks, referrals,
 * alerts, shift handovers, outreach camps, audit trail).
 */
import PDFDocument from "pdfkit";
import zlib from "node:zlib";
import { REMINDER_TYPES } from "../constants/reminders.js";
import { Alert } from "../models/alert.model.js";
import { AuditLog } from "../models/audit-log.model.js";
import { FollowUpTask } from "../models/follow-up-task.model.js";
import { Household } from "../models/household.model.js";
import { LabResult } from "../models/lab-result.model.js";
import { MedicationDose } from "../models/medication-dose.model.js";
import { MedicineBatch } from "../models/medicine-batch.model.js";
import { NextVisit } from "../models/next-visit.model.js";
import { Notification } from "../models/notification.model.js";
import { OutreachCamp } from "../models/outreach-camp.model.js";
import { Referral } from "../models/referral.model.js";
import { Reminder } from "../models/reminder.model.js";
import { ShiftHandover } from "../models/shift-handover.model.js";
import { patientReportService } from "../services/patient-report.service.js";
import { buildReminderMessage, reminderCategory } from "../services/reminder-messages.js";
import { translate } from "../utils/i18n.js";
import { generateAuditId } from "../utils/id-generator.js";

/* ---------- uploaded reports (a lab PDF and a scan image) --------------- */

function labReportPdf(patient, facilityName, isoDate, rows) {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.fontSize(18).text(`${facilityName} — Laboratory`, { align: "center" });
    doc.moveDown(0.3).fontSize(10).fillColor("#555").text("Blood sugar profile", { align: "center" }).fillColor("#000");
    doc.moveDown(1.5).fontSize(12).text(`Patient: ${patient.fullName}    ID: ${patient.patientId}    Age/Sex: ${patient.age}/${patient.gender === "female" ? "F" : "M"}`);
    doc.text(`Collected: ${isoDate}    Reported: ${isoDate}`);
    doc.moveDown();
    rows.forEach(([name, value, range, flag]) => doc.font("Courier").text(`${name.padEnd(26)} ${value.padEnd(12)} ${range.padEnd(14)} ${flag}`));
    doc.moveDown().font("Helvetica").text("Comment: Sugar levels above target. Please review with the doctor.");
    doc.moveDown(2).fontSize(10).text("Meena Rajendran, Lab Technician");
    doc.end();
  });
}

/** A small grey ultrasound-style PNG, built without an image library. */
function scanPng(width = 320, height = 240) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 3 + 1);
    for (let x = 0; x < width; x += 1) {
      const dx = (x - width / 2) / (width * 0.32);
      const dy = (y - height / 2) / (height * 0.4);
      const inside = dx * dx + dy * dy < 1;
      raw.fill(inside ? 170 + Math.round(40 * (1 - dx * dx - dy * dy)) : 30 + ((x * 7 + y * 3) % 12), row + 1 + x * 3, row + 4 + x * 3);
    }
  }
  const table = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buffer) => {
    let c = 0xffffffff;
    for (const byte of buffer) c = table[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([length, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", header), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

export async function buildOperations(ctx, { organization, facilities, staff, patients, logins }) {
  const rnd = ctx.rnd;
  const all = Object.values(patients);
  const summary = {};

  // ---- Reports uploaded to Selvi's record ---------------------------------
  const labActor = { sub: String(staff.meena._id), role: "lab_technician", fullName: staff.meena.fullName };
  const doctorActor = { sub: String(staff.priya._id), role: "doctor", fullName: staff.priya.fullName };
  await patientReportService.upload(
    patients.selvi.patientId,
    labActor,
    { title: "Blood sugar profile", category: "lab_result", reportDate: ctx.day(-7), notes: "Fasting and post-meal sugar with HbA1c." },
    { buffer: await labReportPdf(patients.selvi, facilities.kallur.name, ctx.day(-7), [["Fasting blood sugar", "142 mg/dL", "70 – 100", "HIGH"], ["Post-meal blood sugar", "198 mg/dL", "Below 140", "HIGH"], ["HbA1c", "7.4 %", "Below 5.7", "HIGH"]]), originalname: "blood-sugar-profile.pdf" },
    { silent: true },
  );
  await patientReportService.upload(
    patients.selvi.patientId,
    doctorActor,
    { title: "Abdomen ultrasound", category: "scan", reportDate: ctx.day(-20), notes: "Done at the district hospital. No gall stones." },
    { buffer: scanPng(), originalname: "abdomen-ultrasound.png" },
    { silent: true },
  );
  summary.reports = 2;

  // ---- Reminder history for app users (last three days of doses) ---------
  let reminders = 0;
  const recent = await MedicationDose.find({ patientRef: { $in: [patients.selvi._id, patients.amma._id, patients.appa._id] }, scheduledFor: { $gte: ctx.at(-3, "00:00"), $lt: new Date(ctx.now.toMillis() - 3 * 3600000) } })
    .populate("medicationRef", "name strength dose foodTiming patientId version")
    .lean();
  for (const dose of recent) {
    const plan = dose.medicationRef;
    const patient = all.find((item) => String(item._id) === String(dose.patientRef));
    const manager = patient.spec.key === "selvi" ? null : "selvi";
    const reminder = {
      type: REMINDER_TYPES.DOSE,
      dedupeKey: `dose:${dose._id}`,
      patientRef: patient._id,
      patientId: patient.patientId,
      patientName: patient.fullName,
      audience: "patient",
      recipientUser: manager ? null : logins.selvi._id,
      sourceType: "dose",
      sourceRef: dose._id,
      sourceVersion: plan.version || 1,
      payload: { name: plan.name, strength: plan.strength, dose: plan.dose, foodTiming: plan.foodTiming, slot: dose.slot, scheduledFor: dose.scheduledFor, medicationId: String(plan._id) },
      dueAt: dose.scheduledFor,
      status: "sent",
      attempts: 1,
      channels: ["in_app"],
      sentAt: dose.scheduledFor,
      simulated: false,
      createdAt: dose.scheduledFor,
      updatedAt: dose.scheduledFor,
    };
    const { title, message } = buildReminderMessage(reminder, "en");
    const familyName = patient.spec.family?.nickname;
    const notification = await Notification.create({
      notificationNumber: await generateAuditId("NTF", dose.scheduledFor),
      recipientUser: logins.selvi._id,
      recipientPatient: patients.selvi._id,
      category: reminderCategory(REMINDER_TYPES.DOSE),
      title: familyName ? `${familyName}: ${title}` : title,
      message,
      priority: "normal",
      channels: ["in_app"],
      status: dose.status === "taken" ? "read" : "delivered",
      deliveries: [{ channel: "in_app", status: "delivered", deliveredAt: dose.scheduledFor }],
      relatedEntityType: "reminder",
      actionUrl: "/",
      sentAt: dose.scheduledFor,
      deliveredAt: dose.scheduledFor,
      readAt: dose.status === "taken" ? dose.takenAt : null,
      metadata: { reminderType: REMINDER_TYPES.DOSE, channelSource: "reminder-settings", ...(familyName ? { forFamilyMember: patient.patientId } : {}) },
      createdAt: dose.scheduledFor,
      updatedAt: dose.scheduledFor,
    });
    await Reminder.create({ ...reminder, notificationRef: notification._id, deliveries: [{ channel: "in_app", status: "delivered", recipient: familyName ? `family:${familyName}` : "patient" }] });
    reminders += 1;
  }
  summary.reminders = reminders;

  // ---- Staff alerts in the bell (each shows in the reader's language) ----
  const staffAlert = async (recipient, titleKey, messageKey, vars, category, priority, at, actionUrl = "", read = true) =>
    Notification.create({
      notificationNumber: await generateAuditId("NTF", at),
      recipientUser: recipient._id,
      category,
      title: translate("en", titleKey, vars),
      message: translate("en", messageKey, vars),
      titleKey,
      messageKey,
      vars,
      priority,
      channels: ["in_app"],
      status: read ? "read" : "delivered",
      deliveries: [{ channel: "in_app", status: "delivered", deliveredAt: at }],
      actionUrl,
      sentAt: at,
      deliveredAt: at,
      readAt: read ? new Date(at.getTime() + 30 * 60000) : null,
      createdAt: at,
      updatedAt: at,
    });
  let staffAlerts = 0;
  const results = await LabResult.find({ createdAt: { $gte: ctx.at(-6, "00:00") } }).sort({ createdAt: -1 }).limit(10).populate("labRequestRef", "requestNumber doctorRef").lean();
  for (const [index, result] of results.entries()) {
    const doctor = Object.values(staff).find((user) => String(user._id) === String(result.labRequestRef.doctorRef)) || staff.priya;
    const critical = result.criticalFlag;
    await staffAlert(doctor, critical ? "staffAlert.criticalResult.title" : "staffAlert.resultReady.title", critical ? "staffAlert.criticalResult.message" : "staffAlert.resultReady.message", { number: result.labRequestRef.requestNumber }, "laboratory", critical ? "critical" : "normal", result.createdAt, `/patients/${result.patientId}`, index > 2);
    staffAlerts += 1;
  }
  await staffAlert(staff.priya, "staffAlert.patientBooked.title", "staffAlert.patientBooked.message", { patient: patients.divya.fullName, time: "10:00", date: ctx.dayLabel(2), reason: "Antenatal check-up" }, "appointment", "normal", ctx.at(-1, "19:45"), "/appointments", false);
  staffAlerts += 1;
  summary.staffAlerts = staffAlerts;

  // ---- Households (families living together) ------------------------------
  const families = new Map();
  for (const patient of all) {
    const key = `${patient.lastName}|${patient.address.village}`;
    if (!families.has(key)) families.set(key, []);
    families.get(key).push(patient);
  }
  families.set("Rajan|Kallur", [patients.selvi, patients.amma, patients.kavya, patients.appa]);
  const households = [];
  for (const [key, members] of families) {
    if (members.length < 2 && rnd.chance(0.6)) continue;
    const [familyName, village] = key.split("|");
    const head = [...members].sort((a, b) => b.age - a.age)[0];
    households.push({
      householdId: await generateAuditId("HH", ctx.now.toJSDate()),
      familyName: `${familyName} family`,
      village,
      address: `${rnd.int(2, 140)}, ${rnd.pick(["Pillaiyar Koil Street", "Main Road", "Mettu Street", "Kamarajar Street", "Bajanai Koil Street"])}, ${village}`,
      headOfHousehold: head.fullName,
      contactNumber: head.phone,
      assignedHealthWorkerRef: village === "Melaur" ? staff.anitha._id : staff.saravanan._id,
      assignedHealthWorkerName: village === "Melaur" ? staff.anitha.fullName : staff.saravanan.fullName,
      notes: "",
      members: members.map((member) => ({
        patientRef: member._id,
        patientId: member.patientId,
        name: member.fullName,
        relationship: member === head ? "other" : member.age < 18 ? (member.gender === "female" ? "daughter" : "son") : member.age > head.age - 15 ? "spouse" : "other",
        vaccinationStatus: member.age < 6 ? "up_to_date" : "not_applicable",
        followUpStatus: member.conditions.length ? "on_treatment" : "clear",
        chronicConditionsSummary: member.conditions,
      })),
      organizationRef: organization._id,
      facilityRef: village === "Melaur" ? facilities.melaur._id : facilities.kallur._id,
      createdBy: staff.saravanan._id,
      createdAt: ctx.at(-rnd.int(90, 300), "11:00"),
      updatedAt: ctx.at(-rnd.int(1, 30), "11:00"),
    });
  }
  const savedHouseholds = await Household.insertMany(households);
  summary.households = savedHouseholds.length;
  const householdOf = new Map();
  for (const household of savedHouseholds) for (const member of household.members) householdOf.set(member.patientId, household);

  // ---- Follow-up tasks for health workers ---------------------------------
  const missed = await NextVisit.find({ status: "missed" }).lean();
  const dueSoon = await NextVisit.find({ status: "scheduled", scheduledAt: { $gte: ctx.at(0, "00:00"), $lte: ctx.at(6, "23:59") } }).limit(8).lean();
  const tasks = [];
  const task = (patient, category, reason, dueOffset, status = "open", contact = "") => {
    const worker = patient.address.village === "Melaur" ? staff.anitha : staff.saravanan;
    tasks.push({
      patientRef: patient._id,
      patientId: patient.patientId,
      patientName: patient.fullName,
      householdRef: householdOf.get(patient.patientId)?._id || null,
      village: patient.address.village,
      category,
      reason,
      dueDate: ctx.at(dueOffset, "10:00"),
      assignedUserRef: worker._id,
      assignedToName: worker.fullName,
      assignedRole: "health_worker",
      status,
      lastContactAt: contact ? ctx.at(dueOffset - 1, "16:00") : null,
      lastContact: contact,
      organizationRef: organization._id,
      facilityRef: facilities.kallur._id,
      createdBy: staff.priya._id,
      createdAt: ctx.at(dueOffset - 3, "12:00"),
      updatedAt: ctx.at(Math.min(dueOffset, 0), "12:00"),
    });
  };
  for (const visit of missed) {
    const patient = all.find((item) => String(item._id) === String(visit.patientRef));
    task(patient, "missed_once", `Missed ${visit.reason.toLowerCase()}. Call and rebook.`, -1, rnd.chance(0.5) ? "in_progress" : "open", rnd.chance(0.5) ? "Phoned; will come on Monday." : "");
  }
  for (const visit of dueSoon) {
    const patient = all.find((item) => String(item._id) === String(visit.patientRef));
    task(patient, "due_this_week", `Remind about ${visit.reason.toLowerCase()}.`, 0);
  }
  for (const child of all.filter((patient) => patient.age < 2).slice(0, 3)) task(child, "vaccination_due", "Next vaccine due as per the immunisation card.", rnd.int(1, 6));
  for (const patient of all.filter((item) => item.conditions.includes("diabetes")).slice(0, 3)) task(patient, "lab_review_pending", "HbA1c result to be explained at home visit.", rnd.int(-6, -2), "completed", "Visited; explained the result and diet.");
  for (const item of tasks) item.taskNumber = await generateAuditId("FUP", new Date(Math.min(item.createdAt, ctx.now.toJSDate())));
  await FollowUpTask.insertMany(tasks);
  summary.followUpTasks = tasks.length;

  // ---- Referrals to the district hospital --------------------------------
  const referralReasons = [
    ["Uncontrolled blood pressure despite two medicines", "Cardiology", "priority"],
    ["Diabetic foot ulcer not healing for 3 weeks", "General Surgery", "urgent"],
    ["Knee pain — X-ray and orthopaedic opinion", "Orthopaedics", "routine"],
    ["High-risk pregnancy: low haemoglobin", "Obstetrics & Gynaecology", "priority"],
    ["Chest pain on exertion — ECG and cardiology review", "Cardiology", "urgent"],
  ];
  const statuses = ["completed", "accepted", "sent", "scheduled", "completed"];
  const older = all.filter((item) => item.age > 50 && item !== patients.kannan && item !== patients.murugan);
  const expecting = all.find((item) => item.pregnant && item !== patients.divya) || patients.divya;
  const referred = [patients.kannan, patients.murugan, older[0], expecting, older[1]].filter(Boolean); // same order as the reasons
  const referrals = referred.map((patient, index) => {
    const [reason, department, urgency] = referralReasons[index];
    const sentOffset = -rnd.int(3, 25);
    const status = statuses[index];
    return {
      patient: patient._id,
      sourceFacility: facilities.kallur._id,
      sourceDoctor: staff.priya._id,
      destinationFacility: facilities.district._id,
      destinationDepartment: department,
      reason,
      urgency,
      clinicalSummary: `${patient.fullName}, ${patient.age} years. ${patient.conditions.length ? `Known ${patient.conditions.join(" and ")}.` : ""} ${reason}.`.trim(),
      status,
      sentAt: ctx.at(sentOffset, "12:30"),
      acceptedAt: ["accepted", "scheduled", "completed"].includes(status) ? ctx.at(sentOffset + 1, "10:00") : null,
      scheduledAt: ["scheduled", "completed"].includes(status) ? ctx.at(sentOffset + 4, "09:30") : null,
      completedAt: status === "completed" ? ctx.at(sentOffset + 4, "13:00") : null,
      outcomeSummary: status === "completed" ? "Seen by specialist. Medicines changed; continue follow-up at the PHC." : "",
      createdBy: staff.priya._id,
      createdAt: ctx.at(sentOffset, "12:30"),
      updatedAt: ctx.at(sentOffset + 1, "10:00"),
    };
  });
  for (const item of referrals) item.referralNumber = await generateAuditId("REF", item.createdAt);
  await Referral.insertMany(referrals);
  summary.referrals = referrals.length;

  // ---- Operational alerts ------------------------------------------------
  const lowStock = await MedicineBatch.find({ status: "low_stock" }).populate("medicineRef", "genericName strength").lean();
  const expiring = await MedicineBatch.find({ expiryDate: { $lte: new Date(`${ctx.day(45)}T00:00:00Z`) } }).populate("medicineRef", "genericName strength").lean();
  const alerts = [];
  const alert = (category, severity, title, description, sourceModule, status, offset) =>
    alerts.push({
      category,
      severity,
      title,
      description,
      sourceModule,
      assignedToName: sourceModule === "pharmacy" ? staff.kannan.fullName : staff.priya.fullName,
      status,
      acknowledgedAt: status !== "open" ? ctx.at(offset, "11:00") : null,
      resolvedAt: status === "resolved" ? ctx.at(offset + 1, "11:00") : null,
      organizationRef: organization._id,
      facilityRef: facilities.kallur._id,
      createdAt: ctx.at(offset, "09:30"),
      updatedAt: ctx.at(offset, "11:00"),
    });
  for (const batch of lowStock) alert("low_medicine_stock", "high", `Low stock: ${batch.medicineRef.genericName} ${batch.medicineRef.strength}`, `${batch.availableQuantity} left in batch ${batch.batchNumber}. Raise an indent.`, "pharmacy", "open", -1);
  for (const batch of expiring) alert("expiring_batch", "medium", `Batch expiring: ${batch.medicineRef.genericName} ${batch.medicineRef.strength}`, `Batch ${batch.batchNumber} expires on ${batch.expiryDate.toISOString().slice(0, 10)}. Use first or return to the supplier.`, "pharmacy", "acknowledged", -4);
  alert("vaccine_stock", "medium", "Measles–rubella vaccine running low", "18 doses left. Next session needs about 25.", "vaccination", "open", -2);
  alert("overdue_follow_up", "medium", `${missed.length} missed follow-up visits`, "Health workers have been asked to call these patients.", "follow_up", "acknowledged", -1);
  alert("lab_critical", "critical", "Critical lab result reviewed", "Very high fasting sugar — patient called back and treatment changed.", "laboratory", "resolved", -9);
  for (const item of alerts) item.alertNumber = await generateAuditId("ALT", item.createdAt);
  await Alert.insertMany(alerts);
  summary.alerts = alerts.length;

  // ---- Shift handovers ---------------------------------------------------
  const handovers = [
    { title: "Pending lab results for review", note: "Three sugar results came after 4 PM. Please review in the morning.", priority: "medium", from: "priya", to: "priya", module: "laboratory", status: "acknowledged", offset: -1 },
    { title: "Inhaler stock low", note: "Only a few Salbutamol inhalers left. Indent raised with TNMSC.", priority: "high", from: "kannan", to: "kannan", module: "pharmacy", status: "open", offset: 0 },
    { title: "Antenatal camp at Melaur", note: "Carry Hb strips and IFA tablets for Saturday's camp.", priority: "medium", from: "anitha", to: "saravanan", module: "outreach", status: "open", offset: 0 },
    { title: "Patient advised admission", note: "Referred patient to DHQH for chest pain; family informed.", priority: "high", from: "priya", to: "lakshmi", module: "referrals", status: "resolved", offset: -5 },
    { title: "Token display restarted", note: "Waiting-hall screen froze at 11 AM; restarted, working now.", priority: "low", from: "lakshmi", to: "gopal", module: "queue", status: "resolved", offset: -3 },
  ];
  const handoverNumbers = [];
  for (const item of handovers) handoverNumbers.push(await generateAuditId("HND", ctx.at(item.offset, "17:30")));
  await ShiftHandover.insertMany(
    handovers.map((item, index) => ({
      handoverNumber: handoverNumbers[index],
      title: item.title,
      handoverNote: item.note,
      priority: item.priority,
      assignedPerson: staff[item.to].fullName,
      expectedAction: "",
      dueTime: ctx.at(item.offset + 1, "09:00"),
      outgoingStaffRef: staff[item.from]._id,
      outgoingStaffName: staff[item.from].fullName,
      incomingStaffRef: staff[item.to]._id,
      incomingStaffName: staff[item.to].fullName,
      status: item.status,
      module: item.module,
      comments: item.status === "resolved" ? [{ authorRef: staff[item.to]._id, authorName: staff[item.to].fullName, message: "Done.", createdAt: ctx.at(item.offset + 1, "10:00") }] : [],
      acknowledgedAt: item.status !== "open" ? ctx.at(item.offset + 1, "09:15") : null,
      resolvedAt: item.status === "resolved" ? ctx.at(item.offset + 1, "10:00") : null,
      organizationRef: organization._id,
      facilityRef: facilities.kallur._id,
      createdBy: staff[item.from]._id,
      createdAt: ctx.at(item.offset, "17:30"),
      updatedAt: ctx.at(item.offset, "17:30"),
    })),
  );
  summary.handovers = handovers.length;

  // ---- Outreach camps ----------------------------------------------------
  const camps = [
    { village: "Odugathur", offset: -26, status: "completed", services: ["BP and sugar screening", "Eye check"], numbers: [80, 74, 0, 74, 6, 52] },
    { village: "Melaur", offset: -12, status: "completed", services: ["Immunisation", "Antenatal check-up"], numbers: [45, 41, 28, 13, 2, 30] },
    { village: "Ammundi", offset: -5, status: "completed", services: ["NCD screening", "Anaemia check"], numbers: [60, 57, 0, 57, 4, 38] },
    { village: "Melaur", offset: 4, status: "planned", services: ["Antenatal check-up", "Immunisation"], numbers: [40, 0, 0, 0, 0, 0] },
    { village: "Pallikonda", offset: 11, status: "planned", services: ["BP and sugar screening"], numbers: [70, 0, 0, 0, 0, 0] },
  ];
  const campNumbers = [];
  for (const camp of camps) campNumbers.push(await generateAuditId("CMP", ctx.at(Math.min(camp.offset - 10, 0), "10:00")));
  await OutreachCamp.insertMany(
    camps.map((camp, index) => ({
      campNumber: campNumbers[index],
      organization: organization._id,
      facility: camp.village === "Melaur" ? facilities.melaur._id : facilities.kallur._id,
      village: camp.village,
      date: ctx.at(camp.offset, "09:00"),
      team: [staff.priya.fullName, staff.anitha.fullName, staff.saravanan.fullName],
      servicesOffered: camp.services,
      expectedPatients: camp.numbers[0],
      registeredPatients: camp.numbers[1],
      vaccinations: camp.numbers[2],
      screeningsRecorded: camp.numbers[3],
      referrals: camp.numbers[4],
      medicinesIssued: camp.numbers[5],
      summary: camp.status === "completed" ? `${camp.numbers[1]} people seen; ${camp.numbers[4]} referred to the PHC for follow-up.` : "",
      status: camp.status,
      createdBy: staff.anitha._id,
      createdAt: ctx.at(camp.offset - 10, "10:00"),
      updatedAt: ctx.at(Math.min(camp.offset, 0), "16:00"),
    })),
  );
  summary.outreachCamps = camps.length;

  // ---- A short audit trail of sign-ins -----------------------------------
  const audit = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    for (const key of ["lakshmi", "priya", "kannan", "meena"]) {
      audit.push({ actorId: String(staff[key]._id), actorRole: staff[key].role, action: "login", resourceType: "auth", resourceId: String(staff[key]._id), metadata: {}, ipAddress: "10.0.0.12", createdAt: ctx.at(offset, "08:55"), updatedAt: ctx.at(offset, "08:55") });
    }
  }
  await AuditLog.insertMany(audit.filter((item) => item.createdAt <= ctx.now.toJSDate()));

  return summary;
}
