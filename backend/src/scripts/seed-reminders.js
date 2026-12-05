/*
 * Demo data for patient reminders (Feature 1).   npm run seed:reminders
 *
 * Creates (or resets) two demo patients whose data makes every kind of
 * reminder fire within a minute or two of starting the backend:
 *
 *   Selvi Rajan  (phone 98765 00003, has an app login)
 *     - Metformin course ending tomorrow        -> refill reminder now
 *     - Amoxicillin pack expiring in 2 days      -> expiry warning now
 *     - two extra demo doses in ~1 and ~3 min    -> dose reminders (tap "Taken")
 *     - 5 days of dose history                   -> weekly "doses taken" chart
 *     - next visit tomorrow 10:30                -> "visit tomorrow" after 6 PM today,
 *                                                   "visit today" at 7 AM tomorrow
 *   Kannan Raj   (phone 98765 00004, NO app login)
 *     - visit planned yesterday, never attended  -> marked missed at the next tick;
 *                                                   the doctor is alerted, and the
 *                                                   patient reminder is logged as
 *                                                   "skipped: no app login"
 *
 * Safe to run again: it only resets these two demo patients.
 * Refuses to run in production.
 */
import bcrypt from "bcryptjs";
import { DateTime } from "luxon";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { ROLES } from "../constants/roles.js";
import { MedicationDose } from "../models/medication-dose.model.js";
import { MedicationPlan } from "../models/medication-plan.model.js";
import { NextVisit } from "../models/next-visit.model.js";
import { Notification } from "../models/notification.model.js";
import { Patient } from "../models/patient.model.js";
import { Reminder } from "../models/reminder.model.js";
import { User } from "../models/user.model.js";
import { buildDoseMoments } from "../services/care-plan.service.js";
import { patientService } from "../services/patient.service.js";

// Demo-only credentials for the seeded patient's app login (development data).
const DEMO_PATIENT_PASSWORD = process.env.SEED_PATIENT_PASSWORD || "Demo@2026";

const DEMO_PATIENTS = [
  { firstName: "Selvi", lastName: "Rajan", gender: "female", dateOfBirth: "1968-03-02", phone: "9876500003", village: "Kallur", withLogin: true },
  { firstName: "Kannan", lastName: "Raj", gender: "male", dateOfBirth: "1959-11-15", phone: "9876500004", village: "Arcot", withLogin: false },
];

const now = DateTime.now().setZone(CLINIC_TIMEZONE);
const today = now.toISODate();
const day = (offset) => now.plus({ days: offset }).toISODate();

async function resetPatient(spec, doctor) {
  let patient = await Patient.findOne({ phone: spec.phone, firstName: spec.firstName, deletedAt: null });
  if (patient) {
    // Wipe only this demo patient's reminder data so each run starts clean.
    const plans = await MedicationPlan.find({ patientRef: patient._id }, "_id").lean();
    await Promise.all([
      MedicationDose.deleteMany({ medicationRef: { $in: plans.map((plan) => plan._id) } }),
      MedicationPlan.deleteMany({ patientRef: patient._id }),
      NextVisit.deleteMany({ patientRef: patient._id }),
      Reminder.deleteMany({ patientRef: patient._id }),
      Notification.deleteMany({ recipientPatient: patient._id }),
    ]);
  } else {
    patient = await patientService.createPatient(
      {
        firstName: spec.firstName,
        lastName: spec.lastName,
        gender: spec.gender,
        dateOfBirth: spec.dateOfBirth,
        phone: spec.phone,
        address: { village: spec.village, district: "Vellore", state: "Tamil Nadu" },
        medicalFlags: { chronicDiseases: ["Type 2 diabetes"] },
      },
      { sub: doctor._id, role: doctor.role },
      { organizationId: doctor.organizationRef || null, facilityId: doctor.primaryFacilityRef || null },
    );
  }

  if (spec.withLogin) {
    const passwordHash = await bcrypt.hash(DEMO_PATIENT_PASSWORD, 12);
    await User.findOneAndUpdate(
      { role: ROLES.PATIENT, patientRef: patient._id },
      {
        $set: { passwordHash, mustChangePassword: false, isActive: true, phone: spec.phone, fullName: patient.fullName },
        $setOnInsert: { email: `${patient.patientId.toLowerCase()}@patient.rhms.local`, role: ROLES.PATIENT, patientRef: patient._id },
      },
      { upsert: true },
    );
  }
  return patient;
}

async function addCourse(patient, doctor, course, extraDoseMinutes = []) {
  const plan = await MedicationPlan.create({
    patientRef: patient._id,
    patientId: patient.patientId,
    facilityRef: patient.facilityRef || null,
    doctorRef: doctor?._id || null,
    doctorName: doctor?.fullName || "",
    ...course,
  });
  // Every dose from the start date: past ones get a history (mostly taken,
  // every 4th missed) so the weekly "doses taken" chart has data.
  const fromStart = DateTime.fromISO(course.startDate, { zone: CLINIC_TIMEZONE }).minus({ minutes: 1 });
  const doses = buildDoseMoments(plan, { fromMoment: fromStart }).map((dose, index) => {
    const past = dose.scheduledFor < now.toJSDate();
    const missed = past && index % 4 === 3;
    return {
      ...dose,
      medicationRef: plan._id,
      patientRef: patient._id,
      ...(past
        ? { status: missed ? "missed" : "taken", takenAt: missed ? null : new Date(dose.scheduledFor.getTime() + 10 * 60000), remindedAt: dose.scheduledFor }
        : {}),
    };
  });
  // Extra demo doses a few minutes from now so a dose reminder arrives quickly.
  for (const minutes of extraDoseMinutes) {
    const moment = now.plus({ minutes }).set({ second: 0, millisecond: 0 });
    const slot = moment.hour >= 5 && moment.hour < 12 ? "morning" : moment.hour >= 12 && moment.hour < 17 ? "afternoon" : "night";
    doses.push({ date: moment.toISODate(), slot, scheduledFor: moment.toJSDate(), medicationRef: plan._id, patientRef: patient._id });
  }
  await MedicationDose.insertMany(doses, { ordered: false }).catch(() => {});
  return plan;
}

async function main() {
  if (env.nodeEnv === "production" && !process.argv.includes("--force")) {
    throw new Error("Refusing to add demo data in production.");
  }
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 15000 });

  const doctor = await User.findOne({ role: ROLES.DOCTOR, isActive: true }).sort({ createdAt: 1 }).lean();
  if (!doctor) throw new Error("Create a doctor account first (the demo visits need one).");
  const selvi = await resetPatient(DEMO_PATIENTS[0], doctor);
  const kannan = await resetPatient(DEMO_PATIENTS[1], doctor);

  // Selvi — refill, expiry and quick dose reminders, plus a visit tomorrow.
  await addCourse(selvi, doctor, {
    name: "Metformin", strength: "500 mg", form: "tablet", dose: "1 tablet", slots: ["morning", "night"],
    foodTiming: "after_food", startDate: day(-5), endDate: day(1), instructions: "Take with a full glass of water.",
  }, [1, 3]);
  await addCourse(selvi, doctor, {
    name: "Amoxicillin", strength: "250 mg", form: "capsule", dose: "1 capsule", slots: ["morning", "afternoon", "night"],
    foodTiming: "after_food", startDate: today, endDate: day(9), expiryDate: day(2),
  });
  await NextVisit.create({
    patientRef: selvi._id, patientId: selvi.patientId, facilityRef: selvi.facilityRef || null,
    doctorRef: doctor?._id || null, doctorName: doctor?.fullName || "",
    scheduledAt: DateTime.fromISO(`${day(1)}T10:30`, { zone: CLINIC_TIMEZONE }).toJSDate(),
    reason: "Sugar review", notes: "Come fasting. Bring your sugar readings.",
  });

  // Kannan — a visit yesterday that he did not attend.
  await NextVisit.create({
    patientRef: kannan._id, patientId: kannan.patientId, facilityRef: kannan.facilityRef || null,
    doctorRef: doctor?._id || null, doctorName: doctor?.fullName || "",
    scheduledAt: DateTime.fromISO(`${day(-1)}T11:00`, { zone: CLINIC_TIMEZONE }).toJSDate(),
    reason: "BP check",
  });

  console.log(`
Reminder demo data ready (clinic time ${now.toFormat("dd LLL yyyy, HH:mm")} ${CLINIC_TIMEZONE}).

  Patient app login:  phone 98765 00003 or Patient ID ${selvi.patientId}
                      password ${DEMO_PATIENT_PASSWORD}  (demo data only)
  Missed-visit demo:  ${kannan.patientId} (Kannan Raj) — alert goes to ${doctor?.email || "the visit's doctor"}

Start (or keep running) the backend. Within about a minute Selvi gets refill
and expiry reminders, then dose reminders ~1 and ~3 minutes from now, and the
doctor gets a "missed visit" alert for Kannan.
Admins can see everything under Administration -> Reminders.
`);
}

main()
  .catch((error) => {
    console.error(`Seeding failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
