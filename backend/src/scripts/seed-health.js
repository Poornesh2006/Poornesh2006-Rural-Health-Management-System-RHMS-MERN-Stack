/*
 * Demo health readings (Health tracking).   npm run seed:health
 *
 * For the demo patient Selvi Rajan (run `npm run seed:reminders` first):
 *   - one week of blood pressure (morning and night) and blood sugar
 *     (fasting and after lunch), mostly in range with a few high ones,
 *     plus one weight and one temperature reading;
 *   - a tracking plan "set by the doctor": BP daily at 08:00 and 20:00,
 *     fasting sugar daily at 07:30, and weight weekly on today's weekday a
 *     few minutes from now, so a "time to check" reminder arrives soon.
 * If the demo family exists (`npm run seed:family`), Amma gets 3 days of BP.
 *
 * Safe to run again: it replaces only readings it added before (source "seed").
 * Refuses to run in production. All data is made up.
 */
import { DateTime } from "luxon";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { UNITS } from "../constants/health.js";
import { ROLES } from "../constants/roles.js";
import { FamilyLink } from "../models/family-link.model.js";
import { HealthReading } from "../models/health-reading.model.js";
import { HealthTrackingPlan } from "../models/health-tracking-plan.model.js";
import { Patient } from "../models/patient.model.js";
import { User } from "../models/user.model.js";
import { classifyReading } from "../services/health-tracking.service.js";

const now = DateTime.now().setZone(CLINIC_TIMEZONE);
const at = (daysAgo, hhmm) => DateTime.fromISO(`${now.minus({ days: daysAgo }).toISODate()}T${hhmm}`, { zone: CLINIC_TIMEZONE });

// 7 days, oldest first. BP: [morning, night]; sugar: [fasting, after lunch].
const SELVI_BP = [
  [[128, 82], [132, 84]],
  [[136, 88], [142, 90]], // a high night reading
  [[130, 84], [128, 80]],
  [[146, 94], [138, 88]], // a high morning reading
  [[126, 80], [130, 82]],
  [[124, 78], [128, 82]],
  [[122, 78], [126, 80]],
];
const SELVI_SUGAR = [
  [112, 168],
  [118, 182],
  [108, 214], // high after a festival lunch
  [121, 176],
  [104, 158],
  [110, 162],
  [102, 150],
];
const AMMA_BP = [
  [[148, 92], [144, 90]],
  [[150, 94], [140, 88]],
  [[138, 86], [136, 84]],
];

function reading(patient, user, metric, numbers, takenAt, extra = {}) {
  const doc = {
    patientRef: patient._id,
    patientId: patient.patientId,
    metric,
    systolic: metric === "bp" ? numbers[0] : null,
    diastolic: metric === "bp" ? numbers[1] : null,
    value: metric === "bp" ? null : numbers,
    context: null,
    unit: UNITS[metric],
    takenAt: takenAt.toJSDate(),
    note: "",
    enteredBy: user._id,
    enteredByName: user.fullName || "",
    source: "seed",
    ...extra,
  };
  doc.status = classifyReading(doc);
  return doc;
}

/** Readings only for times already past (today's night reading waits until night). */
const pastOnly = (docs) => docs.filter((doc) => doc.takenAt <= now.toJSDate());

async function seed() {
  if (env.nodeEnv === "production" && !process.argv.includes("--force")) {
    throw new Error("Refusing to add demo data in production.");
  }
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 15000 });

  const selvi = await Patient.findOne({ phone: "9876500003", firstName: "Selvi", deletedAt: null }).lean();
  const login = selvi && (await User.findOne({ role: ROLES.PATIENT, patientRef: selvi._id, isActive: true }).lean());
  if (!selvi || !login) throw new Error("Run `npm run seed:reminders` first (it creates Selvi Rajan and her app login).");
  const doctor = await User.findOne({ role: ROLES.DOCTOR, isActive: true }).sort({ createdAt: 1 }).lean();

  // 1) Selvi's week of readings.
  await HealthReading.deleteMany({ patientRef: selvi._id, source: "seed" });
  const docs = [];
  SELVI_BP.forEach(([morning, night], index) => {
    const daysAgo = SELVI_BP.length - 1 - index;
    docs.push(reading(selvi, login, "bp", morning, at(daysAgo, "08:05")));
    docs.push(reading(selvi, login, "bp", night, at(daysAgo, "20:10")));
  });
  SELVI_SUGAR.forEach(([fasting, afterLunch], index) => {
    const daysAgo = SELVI_SUGAR.length - 1 - index;
    docs.push(reading(selvi, login, "sugar", fasting, at(daysAgo, "07:35"), { context: "fasting" }));
    docs.push(reading(selvi, login, "sugar", afterLunch, at(daysAgo, "14:30"), { context: "after_meal", note: index === 2 ? "Festival lunch" : "" }));
  });
  docs.push(reading(selvi, login, "weight", 64.5, at(6, "07:45")));
  docs.push(reading(selvi, login, "weight", 64.1, at(0, "07:40")));
  docs.push(reading(selvi, login, "temperature", 98.4, at(3, "09:00")));
  docs.push(reading(selvi, login, "pulse", 78, at(1, "08:06")));
  const saved = await HealthReading.insertMany(pastOnly(docs));

  // 2) The doctor's tracking plan, with a weekly weight check a few minutes from now.
  const soon = now.plus({ minutes: 3 });
  const soonTime = soon.toFormat("HH:mm");
  const plan = await HealthTrackingPlan.findOneAndUpdate(
    { patientRef: selvi._id },
    {
      $set: {
        patientId: selvi.patientId,
        items: [
          { metric: "bp", frequency: "daily", weekday: null, times: ["08:00", "20:00"], context: null },
          { metric: "sugar", frequency: "daily", weekday: null, times: ["07:30"], context: "fasting" },
          // Same day as `soon` (it may already be tomorrow if seeded just before midnight).
          { metric: "weight", frequency: "weekly", weekday: soon.weekday, times: [soonTime], context: null },
        ],
        note: "Check BP before your morning tablet. Sit and rest 5 minutes first.",
        status: "active",
        setBy: doctor?._id || null,
        setByName: doctor?.fullName || "Clinic doctor",
      },
      $inc: { version: 1 },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  ).lean();

  // 3) Amma's BP, if the demo family exists (Selvi enters it for her).
  let ammaCount = 0;
  const ammaLink = await FamilyLink.findOne({ managerUser: login._id, nickname: "Amma", status: "active" }).lean();
  const amma = ammaLink && (await Patient.findOne({ _id: ammaLink.memberPatient, deletedAt: null }).lean());
  if (amma) {
    await HealthReading.deleteMany({ patientRef: amma._id, source: "seed" });
    const ammaDocs = [];
    AMMA_BP.forEach(([morning, night], index) => {
      const daysAgo = AMMA_BP.length - 1 - index;
      ammaDocs.push(reading(amma, login, "bp", morning, at(daysAgo, "08:15")));
      ammaDocs.push(reading(amma, login, "bp", night, at(daysAgo, "20:20")));
    });
    ammaCount = (await HealthReading.insertMany(pastOnly(ammaDocs))).length;
  }

  const outOfRange = saved.filter((doc) => doc.status !== "normal").length;
  console.log(`Selvi Rajan (${selvi.patientId}): ${saved.length} readings (${outOfRange} outside the usual range).`);
  console.log(`Tracking plan v${plan.version}: BP 08:00 & 20:00 daily, fasting sugar 07:30 daily, weight weekly at ${soonTime} (reminder in ~3 minutes).`);
  console.log(amma ? `Amma (${amma.patientId}): ${ammaCount} BP readings.` : "Demo family not found; run `npm run seed:family` to add Amma's readings.");
  console.log("Sign in as Selvi (9876500003) and open My health.");
}

seed()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
