/*
 * Demo family (Family accounts).   npm run seed:family
 *
 * Makes the demo patient Selvi Rajan (run `npm run seed:reminders` first) a
 * family manager of three members she "added" in the app:
 *   - Amma  (Kamala, 69)  — BP tablet every morning, plus a dose ~2 min from now
 *   - Appa  (Rajan, 73)   — two diabetes tablets, clinic visit in 3 days
 *   - Kavya (daughter, 9) — a short syrup course
 * and a PENDING request to link an existing clinic patient (Murugan Kumar),
 * for clinic staff to approve on his profile -> Care plan & reminders.
 *
 * Safe to run again: it removes only the demo family it added before.
 * Refuses to run in production. All names and data are made up.
 */
import { DateTime } from "luxon";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { ROLES } from "../constants/roles.js";
import { FamilyLink } from "../models/family-link.model.js";
import { MedicationDose } from "../models/medication-dose.model.js";
import { MedicationPlan } from "../models/medication-plan.model.js";
import { NextVisit } from "../models/next-visit.model.js";
import { Notification } from "../models/notification.model.js";
import { Patient } from "../models/patient.model.js";
import { Reminder } from "../models/reminder.model.js";
import { User } from "../models/user.model.js";
import { buildDoseMoments } from "../services/care-plan.service.js";
import { familyService } from "../services/family.service.js";

const now = DateTime.now().setZone(CLINIC_TIMEZONE);
const day = (offset) => now.plus({ days: offset }).toISODate();

const MEMBERS = [
  {
    key: "amma",
    body: { firstName: "Kamala", lastName: "Rajan", gender: "female", dateOfBirth: "1957-06-10", relation: "mother", nickname: "Amma", chronicDiseases: ["High blood pressure"] },
    courses: [
      {
        course: { name: "Amlodipine", strength: "5 mg", form: "tablet", dose: "1 tablet", slots: ["morning"], foodTiming: "after_food", startDate: day(-7), endDate: day(23), instructions: "For BP. Don't stop without asking the doctor." },
        extraDoseMinutes: [2], // a reminder arrives soon after seeding
      },
    ],
  },
  {
    key: "appa",
    body: { firstName: "Rajan", lastName: "Murugesan", gender: "male", dateOfBirth: "1953-01-20", relation: "father", nickname: "Appa", phone: "9876500031", chronicDiseases: ["Type 2 diabetes"] },
    courses: [
      { course: { name: "Metformin", strength: "500 mg", form: "tablet", dose: "1 tablet", slots: ["night"], foodTiming: "after_food", startDate: day(-7), endDate: day(23) } },
      { course: { name: "Glimepiride", strength: "1 mg", form: "tablet", dose: "1 tablet", slots: ["morning"], foodTiming: "before_food", startDate: day(-7), endDate: day(23) } },
    ],
    nextVisitInDays: 3,
  },
  {
    key: "kavya",
    body: { firstName: "Kavya", lastName: "S", gender: "female", dateOfBirth: "2017-08-14", relation: "daughter", nickname: "Kavya" },
    courses: [
      { course: { name: "Paracetamol syrup", strength: "250 mg/5 ml", form: "syrup", dose: "5 ml", slots: ["afternoon", "night"], foodTiming: "after_food", startDate: day(-1), endDate: day(2) } },
    ],
  },
];

async function removePatientData(patientRef) {
  const plans = await MedicationPlan.find({ patientRef }, "_id").lean();
  await Promise.all([
    MedicationDose.deleteMany({ medicationRef: { $in: plans.map((plan) => plan._id) } }),
    MedicationPlan.deleteMany({ patientRef }),
    NextVisit.deleteMany({ patientRef }),
    Reminder.deleteMany({ patientRef }),
    Notification.deleteMany({ recipientPatient: patientRef }),
  ]);
}

async function addCourse(patient, doctor, course, extraDoseMinutes = []) {
  const plan = await MedicationPlan.create({
    patientRef: patient._id,
    patientId: patient.patientId,
    facilityRef: patient.facilityRef || null,
    doctorRef: doctor._id,
    doctorName: doctor.fullName,
    ...course,
  });
  const fromStart = DateTime.fromISO(course.startDate, { zone: CLINIC_TIMEZONE }).minus({ minutes: 1 });
  const doses = buildDoseMoments(plan, { fromMoment: fromStart }).map((dose, index) => {
    const past = dose.scheduledFor < now.toJSDate();
    const missed = past && index % 5 === 4;
    return {
      ...dose,
      medicationRef: plan._id,
      patientRef: patient._id,
      ...(past ? { status: missed ? "missed" : "taken", takenAt: missed ? null : new Date(dose.scheduledFor.getTime() + 15 * 60000), remindedAt: dose.scheduledFor } : {}),
    };
  });
  for (const minutes of extraDoseMinutes) {
    const moment = now.plus({ minutes }).set({ second: 0, millisecond: 0 });
    const slot = moment.hour >= 5 && moment.hour < 12 ? "morning" : moment.hour >= 12 && moment.hour < 17 ? "afternoon" : "night";
    doses.push({ date: moment.toISODate(), slot, scheduledFor: moment.toJSDate(), medicationRef: plan._id, patientRef: patient._id });
  }
  await MedicationDose.insertMany(doses, { ordered: false }).catch(() => {});
}

async function main() {
  if (env.nodeEnv === "production" && !process.argv.includes("--force")) {
    throw new Error("Refusing to add demo data in production.");
  }
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 15000 });

  const selvi = await Patient.findOne({ phone: "9876500003", firstName: "Selvi", deletedAt: null }).lean();
  const login = selvi && (await User.findOne({ role: ROLES.PATIENT, patientRef: selvi._id, isActive: true }).lean());
  if (!selvi || !login) throw new Error("Run `npm run seed:reminders` first (it creates Selvi Rajan and her app login).");
  const doctor = await User.findOne({ role: ROLES.DOCTOR, isActive: true }).sort({ createdAt: 1 }).lean();
  if (!doctor) throw new Error("Create a doctor account first.");
  const actor = { sub: String(login._id), role: ROLES.PATIENT, fullName: selvi.fullName };

  // Clean out the previous demo family (only people Selvi registered herself).
  const oldLinks = await FamilyLink.find({ managerUser: login._id }).lean();
  const oldMembers = await Patient.find({
    _id: { $in: oldLinks.map((link) => link.memberPatient) },
    registeredBy: "family",
    createdBy: login._id,
  }).lean();
  for (const member of oldMembers) {
    await removePatientData(member._id);
    await Patient.deleteOne({ _id: member._id });
  }
  await FamilyLink.deleteMany({ managerUser: login._id });

  const added = [];
  for (const spec of MEMBERS) {
    const view = await familyService.addNewMember(actor, selvi, spec.body);
    const member = await Patient.findOne({ patientId: view.patient.patientId }).lean();
    for (const { course, extraDoseMinutes } of spec.courses) await addCourse(member, doctor, course, extraDoseMinutes);
    if (spec.nextVisitInDays) {
      await NextVisit.create({
        patientRef: member._id,
        patientId: member.patientId,
        facilityRef: member.facilityRef || null,
        doctorRef: doctor._id,
        doctorName: doctor.fullName,
        scheduledAt: DateTime.fromISO(`${day(spec.nextVisitInDays)}T10:00`, { zone: CLINIC_TIMEZONE }).toJSDate(),
        reason: "Sugar review",
        notes: "Come fasting. Bring the sugar readings.",
      });
    }
    added.push(`${view.displayName.padEnd(6)} ${member.fullName} (${member.patientId})`);
  }

  // A pending link to an existing clinic patient, for staff to approve.
  let pendingNote = "  (no existing patient with phone 9876500002 — pending-link demo skipped)";
  const murugan = await Patient.findOne({ phone: "9876500002", deletedAt: null }).lean();
  if (murugan) {
    await familyService.requestLink(actor, selvi, { patientId: murugan.patientId, phone: murugan.phone, relation: "other", nickname: "Murugan uncle" });
    pendingNote = `  Pending link:  ${murugan.fullName} (${murugan.patientId}) — approve as staff on his profile`;
  }

  console.log(`
Demo family ready for ${selvi.fullName} (login 98765 00003):
  ${added.join("\n  ")}
${pendingNote}

In the patient app, use the switcher at the top ("Viewing: …") to change member.
Amma's BP tablet reminder arrives ~2 minutes from now (keep the backend running);
it goes to Selvi as "Amma's Amlodipine 5 mg – <time>".
`);
}

main()
  .catch((error) => {
    console.error(`Seeding failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
