/*
 * Demo data for the doctor dashboard (Part 2A).   npm run seed:dashboard
 *
 * For the first doctor account it adds, using existing patients:
 *   - 6 appointments today (done, in consultation, waiting, booked)
 *   - 2 follow-up visits in the next 7 days
 *   - 1 appointment two days ago that the patient missed
 * and gives every active doctor without one a booking schedule, so the
 * appointment slot picker has doctors to choose from.
 * Run `npm run seed:reminders` too for a missed follow-up visit (Kannan Raj)
 * and missed medicine doses (Selvi Rajan).
 *
 * Safe to run again: it removes only rows it created before (tagged notes).
 * Refuses to run in production.
 */
import { DateTime } from "luxon";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { ROLES } from "../constants/roles.js";
import { Appointment } from "../models/appointment.model.js";
import { DoctorSchedule } from "../models/doctor-schedule.model.js";
import { NextVisit } from "../models/next-visit.model.js";
import { Patient } from "../models/patient.model.js";
import { User } from "../models/user.model.js";

const DEMO_TAG = "[demo: doctor dashboard]";
const DEMO_PHONES = ["9876500003", "9876500004"]; // the reminder demo patients

const now = DateTime.now().setZone(CLINIC_TIMEZONE);
const day = (offset) => now.plus({ days: offset }).toISODate();
const utcDay = (isoDate) => new Date(`${isoDate}T00:00:00.000Z`);

const TODAY = [
  { start: "09:00", status: "completed", reason: "Fever and body pain" },
  { start: "09:30", status: "completed", reason: "Diabetes review" },
  { start: "10:15", status: "in_consultation", reason: "Cough for 5 days" },
  { start: "11:00", status: "waiting", reason: "Antenatal check-up", priority: "pregnant" },
  { start: "14:00", status: "confirmed", reason: "BP follow-up" },
  { start: "15:30", status: "scheduled", reason: "Skin rash" },
];

const plusMinutes = (time, minutes) => DateTime.fromFormat(time, "HH:mm").plus({ minutes }).toFormat("HH:mm");

async function main() {
  if (env.nodeEnv === "production" && !process.argv.includes("--force")) {
    throw new Error("Refusing to add demo data in production.");
  }
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 15000 });

  const doctor = await User.findOne({ role: ROLES.DOCTOR, isActive: true }).sort({ createdAt: 1 }).lean();
  if (!doctor) throw new Error("Create a doctor account first.");

  await Promise.all([Appointment.deleteMany({ notes: DEMO_TAG }), NextVisit.deleteMany({ notes: DEMO_TAG })]);

  // Booking schedules for doctors who don't have one yet (existing ones are left alone).
  const DEPARTMENTS = ["General OP", "Maternal & Child Health", "Non-communicable Diseases", "Dental", "General OP", "Eye clinic"];
  const doctors = await User.find({ role: ROLES.DOCTOR, isActive: true }, "fullName").sort({ createdAt: 1 }).lean();
  const withSchedule = new Set((await DoctorSchedule.distinct("doctorRef")).map(String));
  let schedulesAdded = 0;
  for (const [index, item] of doctors.entries()) {
    if (withSchedule.has(String(item._id))) continue;
    await DoctorSchedule.create({
      doctorRef: item._id,
      workingDays: index % 2 ? ["Monday", "Wednesday", "Friday", "Saturday"] : ["Monday", "Tuesday", "Thursday", "Friday"],
      shiftStart: index % 2 ? "10:00" : "09:00",
      shiftEnd: index % 2 ? "16:00" : "14:00",
      breakPeriods: [{ start: "13:00", end: "13:30" }],
      slotDuration: index % 3 ? 15 : 20,
      maximumAppointments: 16,
      department: DEPARTMENTS[index % DEPARTMENTS.length],
      consultationRoom: `Room ${index + 1}`,
    });
    schedulesAdded += 1;
  }

  // Patients without a follow-up already planned (one scheduled visit per patient).
  const busy = await NextVisit.distinct("patientRef", { status: "scheduled" });
  const patients = await Patient.find({ deletedAt: null, phone: { $nin: DEMO_PHONES }, _id: { $nin: busy } })
    .sort({ createdAt: 1 })
    .limit(TODAY.length + 3)
    .lean();
  if (patients.length < TODAY.length + 3) throw new Error(`Need at least ${TODAY.length + 3} patients; found ${patients.length}.`);

  const base = (patient) => ({
    patientRef: patient._id,
    patientId: patient.patientId,
    facilityRef: patient.facilityRef || null,
    doctorRef: doctor._id,
    doctorName: doctor.fullName,
    notes: DEMO_TAG,
  });
  const appointment = (patient, date, item, index) => ({
    ...base(patient),
    appointmentNumber: `DEMO-DASH-${date}-${index}`,
    department: "General Medicine",
    appointmentDate: utcDay(date),
    startTime: item.start,
    endTime: plusMinutes(item.start, 15),
    reason: item.reason,
    priority: item.priority || "normal",
    status: item.status,
    bookingSource: "reception",
    createdBy: doctor._id,
  });

  await Appointment.insertMany(TODAY.map((item, index) => appointment(patients[index], day(0), item, index)));

  const [first, second, missed] = patients.slice(TODAY.length);
  await NextVisit.create([
    { ...base(first), scheduledAt: DateTime.fromISO(`${day(2)}T11:00`, { zone: CLINIC_TIMEZONE }).toJSDate(), reason: "Wound dressing review" },
    { ...base(second), scheduledAt: DateTime.fromISO(`${day(5)}T09:30`, { zone: CLINIC_TIMEZONE }).toJSDate(), reason: "Thyroid test results" },
  ]);
  await Appointment.create({
    ...appointment(missed, day(-2), { start: "10:00", status: "missed", reason: "Asthma review" }, "missed"),
    missedAt: DateTime.fromISO(`${day(-2)}T20:00`, { zone: CLINIC_TIMEZONE }).toJSDate(),
  });

  console.log(`
Doctor dashboard demo data ready for ${doctor.fullName} (${doctor.email}).
  Today (${day(0)}): ${TODAY.length} appointments
  Follow-ups: ${first.fullName} on ${day(2)}, ${second.fullName} on ${day(5)}
  Missed appointment: ${missed.fullName} (${missed.patientId}) on ${day(-2)}
  Booking schedules added for ${schedulesAdded} doctor(s)
Sign in as that doctor and open the home page ("My day").
`);
}

main()
  .catch((error) => {
    console.error(`Seeding failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
