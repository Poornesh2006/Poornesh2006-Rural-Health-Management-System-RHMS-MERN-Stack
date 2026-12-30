import { DateTime } from "luxon";
import mongoose from "mongoose";
import { Patient } from "../models/patient.model.js";
import { NextVisit } from "../models/next-visit.model.js";
import { MedicationPlan } from "../models/medication-plan.model.js";
import { MedicationDose } from "../models/medication-dose.model.js";
import { getSlotTimes } from "../models/reminder-preference.model.js";
import { CLINIC_TIMEZONE, DOSE_SLOTS, MAX_COURSE_DAYS, MAX_NEXT_VISIT_DAYS } from "../constants/care-plan.js";
import { DOSE_MISSED_AFTER_MINUTES } from "../constants/reminders.js";
import { cancelSchema, medicationSchema, nextVisitSchema } from "../validators/care-plan.validator.js";
import { auditService } from "./audit.service.js";
import { formatClock, formatDay, patientMessageService } from "./patient-message.service.js";
import { messageAboutPrescription } from "./record-message.service.js";

/** Tells the patient about the visit the doctor set, moved or cancelled. */
const messageAboutNextVisit = (code, visit) =>
  patientMessageService.sendSafely({
    patientRef: visit.patientRef,
    code,
    category: "appointment",
    variables: (language) => ({ doctor_name: visit.doctorName, date: formatDay(visit.scheduledAt, language), time: formatClock(visit.scheduledAt, language) }),
    relatedEntityType: "next_visit",
    relatedEntityId: visit._id,
    dedupeKey: `${code}:${visit._id}:${visit.version}`,
  });

/*
 * Care plan = the patient's next visit + their medicine courses.
 * Doctors (and admins) write it from the patient's record; the patient reads
 * their own copy in the app; the reminder scheduler (Part 1B) reads the
 * generated doses and visit times.
 */

function httpError(statusCode, message, field) {
  const error = new Error(message);
  error.statusCode = statusCode;
  // Shown next to the field in forms, same shape as Zod validation errors.
  if (field) error.errors = [{ field, message }];
  return error;
}

/** "Now" in the clinic's time zone (tests can't rely on the server's zone). */
const now = () => DateTime.now().setZone(CLINIC_TIMEZONE);
const today = () => now().toISODate();
const parseDate = (value) => DateTime.fromISO(value, { zone: CLINIC_TIMEZONE });

async function loadPatient(patientId) {
  const patient = await Patient.findOne({ patientId, deletedAt: null }).lean();
  if (!patient) throw httpError(404, "Patient not found");
  return patient;
}

async function findPlan(patient, medicationId) {
  const plan = mongoose.isValidObjectId(medicationId)
    ? await MedicationPlan.findOne({ _id: medicationId, patientRef: patient._id })
    : null;
  if (!plan) throw httpError(404, "Medicine not found for this patient");
  return plan;
}

// ---------------------------------------------------------------------------
// Dose schedule
// ---------------------------------------------------------------------------

/**
 * Lists every dose moment of a plan from `fromMoment` onwards.
 * Exported for tests and for Part 1C (patient-chosen slot times).
 */
export function buildDoseMoments(plan, { fromMoment = now(), slotTimes = DOSE_SLOTS } = {}) {
  const doses = [];
  const last = parseDate(plan.endDate);
  for (let day = parseDate(plan.startDate); day <= last; day = day.plus({ days: 1 })) {
    for (const slot of plan.slots) {
      const [hour, minute] = (slotTimes[slot] || DOSE_SLOTS[slot]).split(":").map(Number);
      const moment = day.set({ hour, minute, second: 0, millisecond: 0 });
      if (moment > fromMoment) doses.push({ date: day.toISODate(), slot, scheduledFor: moment.toJSDate() });
    }
  }
  return doses;
}

/** Replaces all future, still-pending doses of a plan. Taken/missed history is kept. */
async function regenerateDoses(plan) {
  const from = now();
  await MedicationDose.deleteMany({ medicationRef: plan._id, status: "pending", scheduledFor: { $gt: from.toJSDate() } });
  if (plan.status !== "active") return 0;

  const slotTimes = await getSlotTimes(plan.patientRef); // the patient's own dose times
  // Don't recreate a dose the patient already dealt with (e.g. took tonight's
  // dose early, then moved the night time later).
  const handled = await MedicationDose.find(
    { medicationRef: plan._id, date: { $gte: from.toISODate() }, status: { $in: ["taken", "skipped"] } },
    "date slot",
  ).lean();
  const done = new Set(handled.map((dose) => `${dose.date}:${dose.slot}`));
  const docs = buildDoseMoments(plan, { fromMoment: from, slotTimes })
    .filter((dose) => !done.has(`${dose.date}:${dose.slot}`))
    .map((dose) => ({
      ...dose,
      medicationRef: plan._id,
      patientRef: plan.patientRef,
    }));
  if (!docs.length) return 0;
  try {
    await MedicationDose.insertMany(docs, { ordered: false });
  } catch (error) {
    // A dose at the same moment may already exist (e.g. already taken) — that one is kept.
    if (error.code !== 11000 && !error.writeErrors) throw error;
  }
  return docs.length;
}

/** Rebuilds future doses of every active course (after the patient changes dose times). */
export async function regenerateActiveDosesForPatient(patientRef) {
  const plans = await MedicationPlan.find({ patientRef, status: "active", endDate: { $gte: today() } });
  let total = 0;
  for (const plan of plans) total += await regenerateDoses(plan);
  return total;
}

// ---------------------------------------------------------------------------
// Taking doses + adherence
// ---------------------------------------------------------------------------

/** A dose can be marked taken from 1 hour before its time until 36 hours after. */
const TAKE_EARLY_MINUTES = 60;
const TAKE_LATE_HOURS = 36;
/** "Undo" is allowed for 12 hours after marking a dose taken. */
const UNDO_HOURS = 12;

function doseActions(dose, at = new Date()) {
  const time = new Date(dose.scheduledFor).getTime();
  const canTake =
    (dose.status === "pending" || dose.status === "missed") &&
    time <= at.getTime() + TAKE_EARLY_MINUTES * 60000 &&
    time >= at.getTime() - TAKE_LATE_HOURS * 3600000;
  const canUndo = dose.status === "taken" && dose.takenAt && new Date(dose.takenAt).getTime() >= at.getTime() - UNDO_HOURS * 3600000;
  return { canTake, canUndo: Boolean(canUndo) };
}

function toDoseView(dose) {
  return {
    id: String(dose._id),
    date: dose.date,
    slot: dose.slot,
    scheduledFor: dose.scheduledFor,
    status: dose.status,
    takenAt: dose.takenAt,
    ...doseActions(dose),
    medicine: dose.medicationRef
      ? {
          name: dose.medicationRef.name,
          strength: dose.medicationRef.strength,
          dose: dose.medicationRef.dose,
          form: dose.medicationRef.form,
          foodTiming: dose.medicationRef.foodTiming,
        }
      : null,
  };
}

/**
 * Doses taken vs. due over the last `days` days (today included).
 * Only doses whose time has passed count; future doses today are ignored.
 */
export async function computeAdherence(patientRef, days = 7) {
  const span = Math.min(Math.max(Number(days) || 7, 1), 30);
  const end = now();
  const startDate = end.minus({ days: span - 1 }).toISODate();
  const doses = await MedicationDose.find(
    { patientRef, date: { $gte: startDate, $lte: end.toISODate() }, status: { $in: ["pending", "taken", "missed"] }, scheduledFor: { $lte: end.toJSDate() } },
    "date status",
  ).lean();

  const byDay = new Map();
  for (let index = 0; index < span; index += 1) {
    byDay.set(end.minus({ days: span - 1 - index }).toISODate(), { taken: 0, missed: 0, due: 0 });
  }
  for (const dose of doses) {
    const day = byDay.get(dose.date);
    if (!day) continue;
    day.due += 1;
    if (dose.status === "taken") day.taken += 1;
    else day.missed += 1; // pending past its time counts as not taken (yet)
  }
  const totals = [...byDay.values()].reduce((sum, day) => ({ taken: sum.taken + day.taken, due: sum.due + day.due }), { taken: 0, due: 0 });
  return {
    days: span,
    taken: totals.taken,
    due: totals.due,
    percent: totals.due ? Math.round((totals.taken / totals.due) * 100) : null,
    daily: [...byDay.entries()].map(([date, day]) => ({ date, ...day })),
  };
}

// ---------------------------------------------------------------------------
// Validation that depends on today / the existing record
// ---------------------------------------------------------------------------

function checkMedicationDates(input, existing) {
  const todayIso = today();
  const start = parseDate(input.startDate);
  const end = parseDate(input.endDate);
  if (!start.isValid) throw httpError(400, "Start date is not a real date", "startDate");
  if (!end.isValid) throw httpError(400, "End date is not a real date", "endDate");

  // A new course can't start in the past; an already-running course may keep its original start.
  const keepsOriginalStart = existing && input.startDate === existing.startDate;
  if (input.startDate < todayIso && !keepsOriginalStart) {
    throw httpError(400, "Start date can't be in the past", "startDate");
  }
  if (input.endDate < input.startDate) throw httpError(400, "End date must be on or after the start date", "endDate");
  if (input.endDate < todayIso) throw httpError(400, "End date can't be in the past", "endDate");

  const days = end.diff(start, "days").days + 1;
  if (days > MAX_COURSE_DAYS) {
    throw httpError(400, `A course can be at most ${MAX_COURSE_DAYS} days. Add a new course after this one ends.`, "endDate");
  }

  if (input.expiryDate) {
    const expiry = parseDate(input.expiryDate);
    if (!expiry.isValid) throw httpError(400, "Expiry date is not a real date", "expiryDate");
    if (input.expiryDate < todayIso) throw httpError(400, "This medicine has already expired — don't prescribe this pack", "expiryDate");
  }
}

function parseVisitTime(value) {
  const moment = DateTime.fromISO(value, { zone: CLINIC_TIMEZONE });
  if (!moment.isValid) throw httpError(400, "Visit date and time are not valid", "scheduledAt");
  if (moment <= now().plus({ minutes: 5 })) throw httpError(400, "Next visit must be in the future", "scheduledAt");
  if (moment > now().plus({ days: MAX_NEXT_VISIT_DAYS })) {
    throw httpError(400, "Next visit must be within one year", "scheduledAt");
  }
  return moment;
}

// ---------------------------------------------------------------------------
// Views (what the API returns)
// ---------------------------------------------------------------------------

function toVisitView(visit) {
  if (!visit) return null;
  const local = DateTime.fromJSDate(visit.scheduledAt).setZone(CLINIC_TIMEZONE);
  return {
    id: String(visit._id),
    scheduledAt: visit.scheduledAt,
    localDateTime: local.toFormat("yyyy-MM-dd'T'HH:mm"), // ready for <input type="datetime-local">
    reason: visit.reason,
    notes: visit.notes,
    status: visit.status,
    doctorName: visit.doctorName,
    cancelReason: visit.cancelReason,
    isOverdue: visit.status === "scheduled" && visit.scheduledAt < new Date(),
    rescheduleCount: visit.rescheduleHistory?.length || 0,
    updatedAt: visit.updatedAt,
  };
}

function toMedicationView(plan) {
  const todayIso = today();
  // A course whose last day has passed is "completed" even before the scheduler marks it.
  const status = plan.status === "active" && plan.endDate < todayIso ? "completed" : plan.status;
  const daysLeft = status === "active" ? Math.max(0, parseDate(plan.endDate).diff(parseDate(todayIso), "days").days + 1) : 0;
  return {
    id: String(plan._id),
    name: plan.name,
    strength: plan.strength,
    form: plan.form,
    dose: plan.dose,
    slots: plan.slots,
    foodTiming: plan.foodTiming,
    instructions: plan.instructions,
    startDate: plan.startDate,
    endDate: plan.endDate,
    expiryDate: plan.expiryDate,
    status,
    hasStarted: plan.startDate <= todayIso,
    daysLeft,
    expiresBeforeEnd: Boolean(plan.expiryDate && plan.expiryDate < plan.endDate),
    doctorName: plan.doctorName,
    stopReason: plan.stopReason,
    updatedAt: plan.updatedAt,
  };
}

async function buildCarePlan(patientRef) {
  const [nextVisit, lastVisit, medications, slotTimes, adherence] = await Promise.all([
    NextVisit.findOne({ patientRef, status: "scheduled" }).sort({ scheduledAt: 1 }).lean(),
    NextVisit.findOne({ patientRef, status: { $ne: "scheduled" } }).sort({ updatedAt: -1 }).lean(),
    MedicationPlan.find({ patientRef }).sort({ status: 1, endDate: -1 }).limit(50).lean(),
    getSlotTimes(patientRef),
    computeAdherence(patientRef, 7),
  ]);
  const views = medications.map(toMedicationView);
  return {
    timezone: CLINIC_TIMEZONE,
    slotTimes,
    adherence,
    nextVisit: toVisitView(nextVisit),
    lastVisitPlan: toVisitView(lastVisit),
    medications: {
      active: views.filter((item) => item.status === "active"),
      past: views.filter((item) => item.status !== "active").slice(0, 20),
    },
  };
}

// ---------------------------------------------------------------------------
// Public service
// ---------------------------------------------------------------------------

export const carePlanService = {
  /** Staff view of a patient's next visit and medicines. */
  async getForPatient(patientId) {
    const patient = await loadPatient(patientId);
    return buildCarePlan(patient._id);
  },

  /** Sets the next visit, or moves the existing one (keeps a history of moves). */
  async setNextVisit(patientId, body, actor) {
    const patient = await loadPatient(patientId);
    const input = nextVisitSchema.parse(body);
    const moment = parseVisitTime(input.scheduledAt);

    let visit = await NextVisit.findOne({ patientRef: patient._id, status: "scheduled" });
    const messageCode = !visit ? "appointment_booked" : +visit.scheduledAt !== +moment.toJSDate() ? "appointment_rescheduled" : "";
    if (visit) {
      if (+visit.scheduledAt !== +moment.toJSDate()) {
        visit.rescheduleHistory.push({ from: visit.scheduledAt, to: moment.toJSDate(), changedAt: new Date(), changedByName: actor.fullName });
      }
      Object.assign(visit, { scheduledAt: moment.toJSDate(), reason: input.reason, notes: input.notes, updatedBy: actor.sub });
      visit.version += 1;
      await visit.save();
    } else {
      visit = await NextVisit.create({
        patientRef: patient._id,
        patientId: patient.patientId,
        facilityRef: patient.facilityRef || null,
        doctorRef: actor.sub,
        doctorName: actor.fullName,
        scheduledAt: moment.toJSDate(),
        reason: input.reason,
        notes: input.notes,
        createdBy: actor.sub,
        updatedBy: actor.sub,
      });
    }

    await auditService.record({
      actor,
      action: "next_visit_set",
      resourceType: "patient",
      resourceId: patient.patientId,
      metadata: { scheduledAt: visit.scheduledAt, version: visit.version },
    });
    if (messageCode) await messageAboutNextVisit(messageCode, visit);
    return buildCarePlan(patient._id);
  },

  async cancelNextVisit(patientId, body, actor) {
    const patient = await loadPatient(patientId);
    const input = cancelSchema.parse(body || {});
    const visit = await NextVisit.findOne({ patientRef: patient._id, status: "scheduled" });
    if (!visit) throw httpError(404, "There is no scheduled next visit to cancel");

    Object.assign(visit, { status: "cancelled", cancelReason: input.reason, cancelledAt: new Date(), updatedBy: actor.sub });
    visit.version += 1;
    await visit.save();
    await auditService.record({ actor, action: "next_visit_cancelled", resourceType: "patient", resourceId: patient.patientId });
    await messageAboutNextVisit("appointment_cancelled", visit);
    return buildCarePlan(patient._id);
  },

  async addMedication(patientId, body, actor) {
    const patient = await loadPatient(patientId);
    const input = medicationSchema.parse(body);
    checkMedicationDates(input);

    const plan = await MedicationPlan.create({
      ...input,
      patientRef: patient._id,
      patientId: patient.patientId,
      facilityRef: patient.facilityRef || null,
      doctorRef: actor.sub,
      doctorName: actor.fullName,
      createdBy: actor.sub,
      updatedBy: actor.sub,
    });
    const doses = await regenerateDoses(plan);

    await auditService.record({
      actor,
      action: "medication_added",
      resourceType: "patient",
      resourceId: patient.patientId,
      metadata: { medication: plan.name, startDate: plan.startDate, endDate: plan.endDate, doses },
    });
    await messageAboutPrescription(patient._id, actor.fullName);
    return buildCarePlan(patient._id);
  },

  /** Edits a running/upcoming course; future untaken doses are rebuilt to match. */
  async updateMedication(patientId, medicationId, body, actor) {
    const patient = await loadPatient(patientId);
    const plan = await findPlan(patient, medicationId);
    if (plan.status !== "active" || plan.endDate < today()) {
      throw httpError(409, "This course has already ended. Add a new medicine instead.");
    }

    const input = medicationSchema.parse(body);
    checkMedicationDates(input, plan);
    Object.assign(plan, input, { updatedBy: actor.sub });
    plan.version += 1;
    await plan.save();
    const doses = await regenerateDoses(plan);

    await auditService.record({
      actor,
      action: "medication_updated",
      resourceType: "patient",
      resourceId: patient.patientId,
      metadata: { medication: plan.name, version: plan.version, doses },
    });
    return buildCarePlan(patient._id);
  },

  /** Stops a course early. History is kept; remaining doses are cancelled. */
  async stopMedication(patientId, medicationId, body, actor) {
    const patient = await loadPatient(patientId);
    const input = cancelSchema.parse(body || {});
    const plan = await findPlan(patient, medicationId);
    if (plan.status !== "active") throw httpError(409, "This medicine is not active");

    Object.assign(plan, { status: "stopped", stopReason: input.reason, stoppedAt: new Date(), updatedBy: actor.sub });
    plan.version += 1;
    await plan.save();
    await MedicationDose.updateMany(
      { medicationRef: plan._id, status: "pending", scheduledFor: { $gt: new Date() } },
      { $set: { status: "cancelled" } },
    );

    await auditService.record({ actor, action: "medication_stopped", resourceType: "patient", resourceId: patient.patientId, metadata: { medication: plan.name } });
    return buildCarePlan(patient._id);
  },

  /** The signed-in patient's own plan, plus today's doses in time order. */
  async getOwnCarePlan(patientRef) {
    const todayIso = today();
    const [plan, doses] = await Promise.all([
      buildCarePlan(patientRef),
      MedicationDose.find({ patientRef, date: todayIso, status: { $ne: "cancelled" } })
        .sort({ scheduledFor: 1 })
        .populate("medicationRef", "name strength dose foodTiming form status")
        .lean(),
    ]);
    return {
      ...plan,
      today: todayIso,
      todayDoses: doses.filter((dose) => dose.medicationRef).map(toDoseView),
    };
  },

  /** Patient taps "Taken". Only their own dose, and only around its time. */
  async markDoseTaken(patientRef, doseId) {
    const dose = mongoose.isValidObjectId(doseId) ? await MedicationDose.findOne({ _id: doseId, patientRef }).lean() : null;
    if (!dose) throw httpError(404, "Dose not found");
    if (dose.status === "taken") throw httpError(409, "Already marked as taken");
    if (!doseActions(dose).canTake) {
      throw httpError(400, new Date(dose.scheduledFor) > new Date() ? "It's too early to mark this dose — you can mark it from 1 hour before" : "This dose can no longer be changed");
    }
    // Conditional update so a double tap can't record twice.
    const updated = await MedicationDose.findOneAndUpdate(
      { _id: dose._id, status: { $in: ["pending", "missed"] } },
      { $set: { status: "taken", takenAt: new Date() } },
      { returnDocument: "after" },
    ).populate("medicationRef", "name strength dose foodTiming form").lean();
    if (!updated) throw httpError(409, "Already marked as taken");
    return toDoseView(updated);
  },

  /** Patient taps "Undo" (marked by mistake). */
  async undoDoseTaken(patientRef, doseId) {
    const dose = mongoose.isValidObjectId(doseId) ? await MedicationDose.findOne({ _id: doseId, patientRef }).lean() : null;
    if (!dose) throw httpError(404, "Dose not found");
    if (!doseActions(dose).canUndo) throw httpError(400, "This dose can no longer be changed");
    const overdue = new Date(dose.scheduledFor).getTime() < Date.now() - DOSE_MISSED_AFTER_MINUTES * 60000;
    const updated = await MedicationDose.findOneAndUpdate(
      { _id: dose._id, status: "taken" },
      { $set: { status: overdue ? "missed" : "pending", takenAt: null } },
      { returnDocument: "after" },
    ).populate("medicationRef", "name strength dose foodTiming form").lean();
    if (!updated) throw httpError(409, "This dose was already changed");
    return toDoseView(updated);
  },

  /** The patient's dose list for one past/current day (history view). */
  async getOwnDosesForDate(patientRef, isoDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate || "")) throw httpError(400, "Choose a valid date");
    if (isoDate > today()) throw httpError(400, "Choose today or an earlier date");
    const doses = await MedicationDose.find({ patientRef, date: isoDate, status: { $ne: "cancelled" } })
      .sort({ scheduledFor: 1 })
      .populate("medicationRef", "name strength dose foodTiming form")
      .lean();
    return doses.filter((dose) => dose.medicationRef).map(toDoseView);
  },
};
