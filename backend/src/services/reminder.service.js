import { DateTime } from "luxon";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import {
  DOSE_MISSED_AFTER_MINUTES,
  DOSE_REMINDER_WINDOW_MINUTES,
  EXPIRY_DAYS_BEFORE,
  FEEDBACK_AFTER_HOURS,
  MAX_DELIVERY_ATTEMPTS,
  PROCESSING_LOCK_MINUTES,
  REFILL_DAYS_BEFORE_END,
  REMINDER_TIMES,
  REMINDER_TYPES,
  RETRY_DELAY_MINUTES,
} from "../constants/reminders.js";
import { HEALTH_CHECK_WINDOW_MINUTES } from "../constants/health.js";
import { HealthReading } from "../models/health-reading.model.js";
import { HealthTrackingPlan } from "../models/health-tracking-plan.model.js";
import { MedicationDose } from "../models/medication-dose.model.js";
import { MedicationPlan } from "../models/medication-plan.model.js";
import { NextVisit } from "../models/next-visit.model.js";
import { Patient } from "../models/patient.model.js";
import { Reminder } from "../models/reminder.model.js";
import { User } from "../models/user.model.js";
import { Visit } from "../models/visit.model.js";
import { notificationPreferenceService } from "./notification-preference.service.js";
import { notificationService } from "./notification.service.js";
import { buildFamilyReminderMessage, buildReminderMessage, buildTemplateVariables, reminderCategory, TEMPLATE_CODE } from "./reminder-messages.js";
import { Appointment } from "../models/appointment.model.js";
import { VisitFeedback } from "../models/visit-feedback.model.js";
import { namesService } from "./names.service.js";
import { patientMessageService } from "./patient-message.service.js";
import { patientReminderService } from "./patient-reminder.service.js";

/*
 * Reminder engine, run by the scheduler every tick (60 s; 15 s in test mode).
 *
 *   1. PLAN    — look at next visits, doses and medicine courses and write
 *                every reminder that is now due into the Reminder log. Each
 *                has a unique dedupeKey, so it is written once even if two
 *                servers run or a tick repeats.
 *   2. CHECK   — after 8 PM on a visit day, mark the visit attended or missed
 *                (and plan the "missed visit" alerts); mark old untaken doses missed.
 *   3. DELIVER — claim each due reminder atomically, re-check it is still
 *                valid (visit not moved, dose not taken), send it in-app,
 *                and retry up to 3 times if sending fails.
 *
 * `asOf` lets admins in test mode pretend it is a later time, so reminders
 * that would normally need a day of waiting can be triggered in seconds.
 */

const Z = { zone: CLINIC_TIMEZONE };
const at = (isoDate, hhmm) => DateTime.fromISO(`${isoDate}T${hhmm}`, Z);
const localDay = (date) => DateTime.fromJSDate(new Date(date)).setZone(CLINIC_TIMEZONE);

/** Writes a reminder once. Returns null when it already exists. */
async function createOnce(doc) {
  try {
    return await Reminder.create(doc);
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }
}

async function patientSummaries(patientRefs) {
  const patients = await Patient.find({ _id: { $in: patientRefs } }, "patientId fullName", { withDeleted: true }).lean();
  return new Map(patients.map((patient) => [String(patient._id), patient]));
}

// ---------------------------------------------------------------------------
// 1. PLAN
// ---------------------------------------------------------------------------

async function planVisitReminders(asOf, simulated) {
  // Only visits still ahead of `asOf` and within 2 days can need a pre-visit reminder.
  const visits = await NextVisit.find({
    status: "scheduled",
    scheduledAt: { $gt: asOf.toJSDate(), $lte: asOf.plus({ days: 2 }).toJSDate() },
  }).lean();
  const patients = await patientSummaries(visits.map((visit) => visit.patientRef));
  let created = 0;

  for (const visit of visits) {
    const day = localDay(visit.scheduledAt).toISODate();
    const startOfVisitDay = at(day, "00:00");
    const dayBeforeAt = at(day, REMINDER_TIMES.visitDayBefore).minus({ days: 1 });
    const morningAt = at(day, REMINDER_TIMES.visitMorning);
    const patient = patients.get(String(visit.patientRef));
    const base = {
      patientRef: visit.patientRef,
      patientId: visit.patientId,
      patientName: patient?.fullName || "",
      sourceType: "next_visit",
      sourceRef: visit._id,
      sourceVersion: visit.version,
      payload: { scheduledAt: visit.scheduledAt, reason: visit.reason, notes: visit.notes, doctorName: visit.doctorName },
      simulated,
    };
    const stamp = new Date(visit.scheduledAt).getTime(); // a moved visit gets fresh reminders

    // "Visit tomorrow": from 6 PM the day before until midnight before the visit.
    if (asOf >= dayBeforeAt && asOf < startOfVisitDay) {
      if (await createOnce({ ...base, type: REMINDER_TYPES.VISIT_DAY_BEFORE, dedupeKey: `visit_day_before:${visit._id}:${stamp}`, dueAt: dayBeforeAt.toJSDate() })) created += 1;
    }
    // "Visit today": from 7 AM on the day, only if the visit is after 7 AM.
    if (asOf >= morningAt && morningAt < localDay(visit.scheduledAt)) {
      if (await createOnce({ ...base, type: REMINDER_TYPES.VISIT_MORNING, dedupeKey: `visit_morning:${visit._id}:${stamp}`, dueAt: morningAt.toJSDate() })) created += 1;
    }
  }
  return created;
}

/** "2027-01-04" + "10:30" of a booked appointment as a clinic-local moment. */
const appointmentMoment = (appointment) => at(new Date(appointment.appointmentDate).toISOString().slice(0, 10), appointment.startTime);

/**
 * Booked appointments get the same two reminders as a doctor's "next visit".
 * Skipped when the patient also has a next visit that day (one reminder is enough).
 */
async function planAppointmentReminders(asOf, simulated) {
  const today = new Date(`${asOf.toISODate()}T00:00:00.000Z`);
  const appointments = await Appointment.find({
    status: { $in: ["scheduled", "confirmed"] },
    isArchived: { $ne: true },
    appointmentDate: { $gte: today, $lte: new Date(today.getTime() + 86400000) },
  }).lean();
  if (!appointments.length) return 0;
  const [patients, nextVisits] = await Promise.all([
    patientSummaries(appointments.map((item) => item.patientRef)),
    NextVisit.find({ patientRef: { $in: appointments.map((item) => item.patientRef) }, status: "scheduled" }, "patientRef scheduledAt").lean(),
  ]);
  const planned = new Set(nextVisits.map((visit) => `${visit.patientRef}|${localDay(visit.scheduledAt).toISODate()}`));
  let created = 0;

  for (const appointment of appointments) {
    const moment = appointmentMoment(appointment);
    const day = moment.toISODate();
    if (planned.has(`${appointment.patientRef}|${day}`)) continue;
    const base = {
      patientRef: appointment.patientRef,
      patientId: appointment.patientId,
      patientName: patients.get(String(appointment.patientRef))?.fullName || "",
      sourceType: "appointment",
      sourceRef: appointment._id,
      payload: { scheduledAt: moment.toJSDate(), reason: appointment.reason, notes: "", doctorName: appointment.doctorName },
      simulated,
    };
    const dayBeforeAt = at(day, REMINDER_TIMES.visitDayBefore).minus({ days: 1 });
    const morningAt = at(day, REMINDER_TIMES.visitMorning);
    if (asOf >= dayBeforeAt && asOf < at(day, "00:00")) {
      if (await createOnce({ ...base, type: REMINDER_TYPES.VISIT_DAY_BEFORE, dedupeKey: `appointment_day_before:${appointment._id}`, dueAt: dayBeforeAt.toJSDate() })) created += 1;
    }
    if (asOf >= morningAt && morningAt < moment && asOf < moment) {
      if (await createOnce({ ...base, type: REMINDER_TYPES.VISIT_MORNING, dedupeKey: `appointment_morning:${appointment._id}`, dueAt: morningAt.toJSDate() })) created += 1;
    }
  }
  return created;
}

/** Birthday wishes, the yearly check-up nudge and "how was your visit?". */
async function planCareMessages(asOf, simulated) {
  let created = 0;
  const today = asOf.toISODate();
  const add = async (patient, type, dedupeKey, dueAt, extra = {}) => {
    const reminder = await createOnce({
      type,
      dedupeKey,
      patientRef: patient._id,
      patientId: patient.patientId,
      patientName: patient.fullName,
      sourceType: "patient",
      sourceRef: patient._id,
      payload: {},
      dueAt: dueAt.toJSDate(),
      simulated,
      ...extra,
    });
    if (reminder) created += 1;
  };

  const birthdayAt = at(today, REMINDER_TIMES.birthday);
  if (asOf >= birthdayAt && asOf < birthdayAt.plus({ hours: 10 })) {
    const people = await Patient.find(
      { status: "active", dateOfBirth: { $ne: null }, $expr: { $and: [{ $eq: [{ $month: "$dateOfBirth" }, asOf.month] }, { $eq: [{ $dayOfMonth: "$dateOfBirth" }, asOf.day] }] } },
      "patientId fullName",
    ).lean();
    for (const patient of people) await add(patient, REMINDER_TYPES.BIRTHDAY, `birthday:${patient._id}:${asOf.year}`, birthdayAt);
  }

  const checkupAt = at(today, REMINDER_TIMES.yearlyCheckup);
  if (asOf >= checkupAt && asOf < checkupAt.plus({ hours: 8 })) {
    // Last visit 365 to 372 days ago, and nothing booked since.
    const lastVisits = await Visit.aggregate([
      { $match: { visitStatus: { $ne: "cancelled" }, deletedAt: null } },
      { $group: { _id: "$patientRef", last: { $max: "$visitDate" } } },
      { $match: { last: { $lte: asOf.minus({ days: 365 }).toJSDate(), $gt: asOf.minus({ days: 372 }).toJSDate() } } },
      { $limit: 200 },
    ]);
    const people = await patientSummaries(lastVisits.map((row) => row._id));
    for (const row of lastVisits) {
      const patient = people.get(String(row._id));
      if (patient) await add(patient, REMINDER_TYPES.YEARLY_CHECKUP, `yearly_checkup:${row._id}:${localDay(row.last).toISODate()}`, checkupAt);
    }
  }

  const visits = await Visit.find({
    visitStatus: { $in: ["completed", "follow_up_due"] },
    visitDate: { $lte: asOf.minus({ hours: FEEDBACK_AFTER_HOURS }).toJSDate(), $gt: asOf.minus({ hours: 36 }).toJSDate() },
  }).lean();
  const people = await patientSummaries(visits.map((visit) => visit.patientRef));
  for (const visit of visits) {
    const patient = people.get(String(visit.patientRef));
    if (!patient) continue;
    await add(patient, REMINDER_TYPES.VISIT_FEEDBACK, `visit_feedback:${visit._id}`, DateTime.fromJSDate(visit.visitDate).plus({ hours: FEEDBACK_AFTER_HOURS }), {
      sourceType: "visit",
      sourceRef: visit._id,
      payload: { visitDate: visit.visitDate, doctorName: visit.doctorName },
    });
  }
  return created;
}

async function planDoseReminders(asOf, simulated) {
  const windowStart = asOf.minus({ minutes: DOSE_REMINDER_WINDOW_MINUTES }).toJSDate();
  const candidates = await MedicationDose.find({
    status: "pending",
    remindedAt: null,
    scheduledFor: { $lte: asOf.toJSDate(), $gt: windowStart },
  })
    .sort({ scheduledFor: 1 })
    .limit(500)
    .populate("medicationRef", "name strength dose foodTiming status version patientId")
    .lean();
  const patients = await patientSummaries(candidates.map((dose) => dose.patientRef));
  let created = 0;

  for (const dose of candidates) {
    const plan = dose.medicationRef;
    if (!plan || plan.status !== "active") continue;
    // Atomic claim: only one tick/server may queue this dose's reminder.
    const claim = await MedicationDose.updateOne({ _id: dose._id, remindedAt: null }, { $set: { remindedAt: new Date() } });
    if (claim.modifiedCount !== 1) continue;

    const patient = patients.get(String(dose.patientRef));
    const reminder = await createOnce({
      type: REMINDER_TYPES.DOSE,
      dedupeKey: `dose:${dose._id}`,
      patientRef: dose.patientRef,
      patientId: patient?.patientId || plan.patientId,
      patientName: patient?.fullName || "",
      sourceType: "dose",
      sourceRef: dose._id,
      sourceVersion: plan.version,
      payload: { name: plan.name, strength: plan.strength, dose: plan.dose, foodTiming: plan.foodTiming, slot: dose.slot, scheduledFor: dose.scheduledFor, medicationId: String(plan._id) },
      dueAt: dose.scheduledFor,
      simulated,
    });
    if (reminder) created += 1;
  }
  return created;
}

async function planCourseReminders(asOf, simulated) {
  const today = asOf.toISODate();
  const plans = await MedicationPlan.find({ status: "active", endDate: { $gte: today } }).lean();
  const patients = await patientSummaries(plans.map((plan) => plan.patientRef));
  let created = 0;

  for (const plan of plans) {
    const patient = patients.get(String(plan.patientRef));
    const base = {
      patientRef: plan.patientRef,
      patientId: plan.patientId,
      patientName: patient?.fullName || "",
      sourceType: "medication",
      sourceRef: plan._id,
      sourceVersion: plan.version,
      payload: { name: plan.name, strength: plan.strength, endDate: plan.endDate, expiryDate: plan.expiryDate },
      simulated,
    };

    // Refill: 2 days before the last day — skipped for courses too short to need it.
    const refillDay = DateTime.fromISO(plan.endDate, Z).minus({ days: REFILL_DAYS_BEFORE_END }).toISODate();
    const refillAt = at(refillDay, REMINDER_TIMES.refill);
    if (refillDay > plan.startDate && asOf >= refillAt) {
      if (await createOnce({ ...base, type: REMINDER_TYPES.REFILL, dedupeKey: `refill:${plan._id}:${plan.endDate}`, dueAt: refillAt.toJSDate() })) created += 1;
    }

    // Expiry: only matters if the pack expires while the course is still running.
    if (plan.expiryDate && plan.expiryDate <= plan.endDate && today <= plan.expiryDate) {
      const warnDay = DateTime.fromISO(plan.expiryDate, Z).minus({ days: EXPIRY_DAYS_BEFORE }).toISODate();
      const warnAt = at(warnDay, REMINDER_TIMES.expiry);
      if (asOf >= warnAt) {
        if (await createOnce({ ...base, type: REMINDER_TYPES.EXPIRY, dedupeKey: `expiry:${plan._id}:${plan.expiryDate}`, dueAt: warnAt.toJSDate() })) created += 1;
      }
    }
  }
  return created;
}

/**
 * "Time to check your BP": one reminder at each time in the doctor's
 * tracking plan (daily, or weekly on the chosen day). Skipped when found
 * more than HEALTH_CHECK_WINDOW_MINUTES late (e.g. the server was down).
 */
async function planHealthChecks(asOf, simulated) {
  const plans = await HealthTrackingPlan.find({ status: "active" }).lean();
  if (!plans.length) return 0;
  const patients = await patientSummaries(plans.map((plan) => plan.patientRef));
  const today = asOf.toISODate();
  let created = 0;

  for (const plan of plans) {
    const patient = patients.get(String(plan.patientRef));
    for (const item of plan.items) {
      if (item.frequency === "weekly" && item.weekday !== asOf.weekday) continue;
      for (const time of item.times) {
        const dueAt = at(today, time);
        if (asOf < dueAt || asOf > dueAt.plus({ minutes: HEALTH_CHECK_WINDOW_MINUTES })) continue;
        const reminder = await createOnce({
          type: REMINDER_TYPES.HEALTH_CHECK,
          dedupeKey: `health_check:${plan._id}:${item.metric}:${item.context || ""}:${today}:${time}`,
          patientRef: plan.patientRef,
          patientId: plan.patientId,
          patientName: patient?.fullName || "",
          sourceType: "health_plan",
          sourceRef: plan._id,
          sourceVersion: plan.version,
          payload: { metric: item.metric, context: item.context || null, time },
          dueAt: dueAt.toJSDate(),
          simulated,
        });
        if (reminder) created += 1;
      }
    }
  }
  return created;
}

// ---------------------------------------------------------------------------
// 2. CHECK (missed visits / missed doses / finished courses)
// ---------------------------------------------------------------------------

/** After 8 PM on the visit day: attended (a Visit record that day) or missed. */
async function checkMissedVisits(asOf, simulated) {
  const overdue = await NextVisit.find({ status: "scheduled", scheduledAt: { $lt: asOf.toJSDate() } }).lean();
  const patients = await patientSummaries(overdue.map((visit) => visit.patientRef));
  const result = { attended: 0, missed: 0 };

  for (const visit of overdue) {
    const day = localDay(visit.scheduledAt);
    let checkAt = at(day.toISODate(), REMINDER_TIMES.missedVisitCheck);
    if (day.plus({ hours: 1 }) > checkAt) checkAt = day.plus({ hours: 1 }); // late-evening visits
    if (asOf < checkAt) continue;

    const attended = await Visit.exists({
      patientRef: visit.patientRef,
      visitStatus: { $ne: "cancelled" },
      visitDate: { $gte: day.startOf("day").toJSDate(), $lte: day.endOf("day").toJSDate() },
    });

    // Conditional update = claim: only one tick decides the outcome.
    const update = attended
      ? { status: "completed", completedAt: new Date() }
      : { status: "missed", missedAt: new Date() };
    const claimed = await NextVisit.findOneAndUpdate({ _id: visit._id, status: "scheduled" }, { $set: update }, { returnDocument: "after" }).lean();
    if (!claimed) continue;
    if (attended) {
      result.attended += 1;
      continue;
    }

    result.missed += 1;
    const patient = patients.get(String(visit.patientRef));
    const base = {
      patientRef: visit.patientRef,
      patientId: visit.patientId,
      patientName: patient?.fullName || "",
      sourceType: "next_visit",
      sourceRef: visit._id,
      sourceVersion: claimed.version,
      payload: { scheduledAt: visit.scheduledAt, reason: visit.reason, doctorName: visit.doctorName },
      dueAt: checkAt.toJSDate(),
      simulated,
    };
    await createOnce({ ...base, type: REMINDER_TYPES.MISSED_VISIT_PATIENT, dedupeKey: `missed_visit_patient:${visit._id}` });
    if (visit.doctorRef) {
      await createOnce({
        ...base,
        type: REMINDER_TYPES.MISSED_VISIT_DOCTOR,
        dedupeKey: `missed_visit_doctor:${visit._id}`,
        audience: "staff",
        recipientUser: visit.doctorRef,
      });
    }
  }
  return result;
}

/** Booked appointments nobody checked in for by the evening count as missed. */
async function checkMissedAppointments(asOf, simulated) {
  const day = new Date(`${asOf.toISODate()}T00:00:00.000Z`);
  const overdue = await Appointment.find({
    status: { $in: ["scheduled", "confirmed"] },
    isArchived: { $ne: true },
    appointmentDate: { $lte: day, $gte: new Date(day.getTime() - 3 * 86400000) },
  }).lean();
  const patients = await patientSummaries(overdue.map((item) => item.patientRef));
  let missed = 0;
  for (const appointment of overdue) {
    const moment = appointmentMoment(appointment);
    const checkAt = DateTime.max(at(moment.toISODate(), REMINDER_TIMES.missedVisitCheck), moment.plus({ hours: 1 }));
    if (asOf < checkAt) continue;
    const claimed = await Appointment.updateOne({ _id: appointment._id, status: appointment.status }, { $set: { status: "missed", missedAt: new Date() }, $unset: { slotKey: 1 } });
    if (claimed.modifiedCount !== 1) continue;
    missed += 1;
    // A doctor's "next visit" on the same day already sends these messages.
    const nextVisit = await NextVisit.exists({ patientRef: appointment.patientRef, scheduledAt: { $gte: moment.startOf("day").toJSDate(), $lte: moment.endOf("day").toJSDate() } });
    if (nextVisit) continue;
    const base = {
      patientRef: appointment.patientRef,
      patientId: appointment.patientId,
      patientName: patients.get(String(appointment.patientRef))?.fullName || "",
      sourceType: "appointment",
      sourceRef: appointment._id,
      payload: { scheduledAt: moment.toJSDate(), reason: appointment.reason, doctorName: appointment.doctorName },
      dueAt: checkAt.toJSDate(),
      simulated,
    };
    await createOnce({ ...base, type: REMINDER_TYPES.MISSED_VISIT_PATIENT, dedupeKey: `missed_appointment_patient:${appointment._id}` });
    if (appointment.doctorRef) {
      await createOnce({ ...base, type: REMINDER_TYPES.MISSED_VISIT_DOCTOR, dedupeKey: `missed_appointment_doctor:${appointment._id}`, audience: "staff", recipientUser: appointment.doctorRef });
    }
  }
  return missed;
}

async function housekeeping(asOf) {
  const [doses, courses] = await Promise.all([
    MedicationDose.updateMany(
      { status: "pending", scheduledFor: { $lt: asOf.minus({ minutes: DOSE_MISSED_AFTER_MINUTES }).toJSDate() } },
      { $set: { status: "missed" } },
    ),
    MedicationPlan.updateMany({ status: "active", endDate: { $lt: asOf.toISODate() } }, { $set: { status: "completed" } }),
  ]);
  return { dosesMarkedMissed: doses.modifiedCount, coursesCompleted: courses.modifiedCount };
}

// ---------------------------------------------------------------------------
// 3. DELIVER
// ---------------------------------------------------------------------------

/** Returns a reason string if the reminder no longer makes sense, else null. */
async function staleReason(reminder) {
  const { type, sourceRef, payload } = reminder;
  if (!(await Patient.exists({ _id: reminder.patientRef }))) return "Patient record was archived";
  if (reminder.sourceType === "next_visit") {
    const visit = await NextVisit.findById(sourceRef, "status scheduledAt").lean();
    const expected = type === REMINDER_TYPES.MISSED_VISIT_PATIENT || type === REMINDER_TYPES.MISSED_VISIT_DOCTOR ? "missed" : "scheduled";
    if (!visit || visit.status !== expected) return "Visit was cancelled or already handled";
    if (+new Date(visit.scheduledAt) !== +new Date(payload.scheduledAt)) return "Visit was moved to a new time";
    return null;
  }
  if (reminder.sourceType === "appointment") {
    const appointment = await Appointment.findById(sourceRef, "status appointmentDate startTime").lean();
    const missedType = type === REMINDER_TYPES.MISSED_VISIT_PATIENT || type === REMINDER_TYPES.MISSED_VISIT_DOCTOR;
    const expected = missedType ? ["missed"] : ["scheduled", "confirmed"];
    return appointment && expected.includes(appointment.status) ? null : "Appointment was cancelled, moved or already handled";
  }
  if (reminder.sourceType === "patient") return null;
  if (reminder.sourceType === "visit") return (await VisitFeedback.exists({ visitRef: sourceRef })) ? "Feedback was already given" : null;
  if (reminder.sourceType === "dose") {
    const dose = await MedicationDose.findById(sourceRef, "status").lean();
    if (!dose || dose.status !== "pending") return `Dose is already ${dose?.status || "removed"}`;
    const plan = await MedicationPlan.findById(payload.medicationId, "status").lean();
    return plan?.status === "active" ? null : "Medicine was stopped";
  }
  if (reminder.sourceType === "health_plan") {
    const tracking = await HealthTrackingPlan.findById(sourceRef, "status items").lean();
    const item = tracking?.status === "active" && tracking.items.find((entry) => entry.metric === payload.metric && (entry.context || null) === (payload.context || null));
    if (!item || !item.times.includes(payload.time)) return "Tracking plan was changed or stopped";
    // Already measured around this time (from 2 h before): no need to remind.
    const since = new Date(new Date(reminder.dueAt).getTime() - HEALTH_CHECK_WINDOW_MINUTES * 60000);
    if (await HealthReading.exists({ patientRef: reminder.patientRef, metric: payload.metric, takenAt: { $gte: since } })) return "Already measured";
    return null;
  }
  const plan = await MedicationPlan.findById(sourceRef, "status endDate expiryDate").lean();
  if (!plan || plan.status !== "active") return "Medicine was stopped or finished";
  if (type === REMINDER_TYPES.REFILL && plan.endDate !== payload.endDate) return "Course end date changed";
  if (type === REMINDER_TYPES.EXPIRY && plan.expiryDate !== payload.expiryDate) return "Expiry date changed";
  return null;
}

const PRIORITY = {
  [REMINDER_TYPES.VISIT_MORNING]: "high",
  [REMINDER_TYPES.EXPIRY]: "high",
  [REMINDER_TYPES.MISSED_VISIT_PATIENT]: "high",
  [REMINDER_TYPES.MISSED_VISIT_DOCTOR]: "high",
};

/** After this moment the email / SMS copy of a reminder is no longer useful. */
function expiryOf(reminder) {
  const p = reminder.payload || {};
  if (reminder.type === REMINDER_TYPES.VISIT_DAY_BEFORE || reminder.type === REMINDER_TYPES.VISIT_MORNING) return new Date(p.scheduledAt);
  if (reminder.type === REMINDER_TYPES.DOSE) return new Date(new Date(p.scheduledFor).getTime() + DOSE_REMINDER_WINDOW_MINUTES * 60000);
  if (reminder.type === REMINDER_TYPES.HEALTH_CHECK) return new Date(new Date(reminder.dueAt).getTime() + HEALTH_CHECK_WINDOW_MINUTES * 60000);
  return null;
}

/** The reminder with the people's names as readers of this language see them. */
async function withNames(reminder, language) {
  const [patientName, doctorName] = await Promise.all([namesService.inLanguage(language, reminder.patientName), namesService.inLanguage(language, reminder.payload?.doctorName)]);
  return { ...(reminder.toObject?.() || reminder), patientName, payload: { ...reminder.payload, doctorName } };
}

/** Staff alerts (missed visits): the bell, plus push if they turned it on. */
async function deliverToStaff(reminder) {
  const recipient = await User.findOne({ _id: reminder.recipientUser, isActive: true }, "_id").lean();
  if (!recipient) return { skipped: "Staff account not found or disabled" };
  const preference = await notificationPreferenceService.getForUser(recipient._id);
  const { title, message } = buildReminderMessage(await withNames(reminder, preference.preferredLanguage), preference.preferredLanguage);
  const channels = ["in_app", "push"];
  const notification = await notificationService.create({
    category: reminderCategory(reminder.type),
    priority: PRIORITY[reminder.type] || "normal",
    relatedEntityType: "reminder",
    relatedEntityId: String(reminder._id),
    recipientUser: recipient._id,
    recipientPatient: reminder.patientRef,
    title,
    message,
    channels,
    actionUrl: `/patients/${reminder.patientId}`,
    metadata: { reminderType: reminder.type, simulated: reminder.simulated, channelSource: "reminder-settings" },
  });
  const deliveries = (notification.deliveries || []).map(({ channel, status, failureReason }) => ({ channel, status, failureReason: failureReason || "", recipient: "staff" }));
  return { deliveries, channels, notificationRef: notification._id };
}

/** The patient and their family managers: app, push, email, SMS and WhatsApp as each one chose. */
async function deliverToPatient(reminder) {
  const tamil = await withNames(reminder, "ta");
  const worded = (language) => (language === "ta" ? tamil : reminder);
  return patientMessageService.send({
    patientRef: reminder.patientRef,
    code: TEMPLATE_CODE[reminder.type],
    variables: (language) => buildTemplateVariables(reminder, language),
    inApp: (language, familyName) => (familyName ? buildFamilyReminderMessage(worded(language), language, familyName) : buildReminderMessage(worded(language), language)),
    category: reminderCategory(reminder.type),
    priority: PRIORITY[reminder.type] || "normal",
    relatedEntityType: "reminder",
    relatedEntityId: String(reminder._id),
    actionUrl: reminder.sourceType === "visit" ? `/my-feedback?visit=${reminder.sourceRef}` : undefined,
    reminderRef: reminder._id,
    expiresAt: expiryOf(reminder),
    metadata: { reminderType: reminder.type, simulated: reminder.simulated },
    // A second try after an error must not send the same email or SMS twice.
    dedupeKey: `reminder:${reminder._id}`,
  });
}

async function deliverOne(reminder) {
  const finish = (patch) => Reminder.updateOne({ _id: reminder._id }, { $set: { lockedUntil: null, ...patch } });

  try {
    const stale = await staleReason(reminder);
    if (stale) return (await finish({ status: "skipped", skipReason: stale }), "skipped");

    if (reminder.audience === "patient" && !(await patientReminderService.allows(reminder.patientRef, reminder.type))) {
      return (await finish({ status: "skipped", skipReason: "Patient turned this reminder off" }), "skipped");
    }

    const result = reminder.audience === "staff" ? await deliverToStaff(reminder) : await deliverToPatient(reminder);
    if (result.skipped) return (await finish({ status: "skipped", skipReason: result.skipped }), "skipped");

    await finish({ status: "sent", sentAt: new Date(), notificationRef: result.notificationRef || null, channels: result.channels, deliveries: result.deliveries, lastError: "" });
    return "sent";
  } catch (error) {
    const giveUp = reminder.attempts >= MAX_DELIVERY_ATTEMPTS;
    const delay = RETRY_DELAY_MINUTES[Math.min(reminder.attempts - 1, RETRY_DELAY_MINUTES.length - 1)];
    await finish({
      status: giveUp ? "failed" : "pending",
      lastError: error.message,
      nextAttemptAt: giveUp ? null : new Date(Date.now() + delay * 60000),
    });
    logger.warn({ reminderId: String(reminder._id), attempts: reminder.attempts, error: error.message }, "Reminder delivery failed");
    return giveUp ? "failed" : "retrying";
  }
}

async function deliverDue(limit = 200) {
  const counts = { sent: 0, skipped: 0, failed: 0, retrying: 0 };
  for (let index = 0; index < limit; index += 1) {
    const now = new Date();
    // Atomic claim of one due reminder (or one abandoned mid-delivery).
    const reminder = await Reminder.findOneAndUpdate(
      {
        $or: [
          { status: "pending", $or: [{ nextAttemptAt: null }, { nextAttemptAt: { $lte: now } }] },
          { status: "processing", lockedUntil: { $lt: now } },
        ],
      },
      { $set: { status: "processing", lockedUntil: new Date(now.getTime() + PROCESSING_LOCK_MINUTES * 60000) }, $inc: { attempts: 1 } },
      { sort: { dueAt: 1 }, returnDocument: "after" },
    ).lean();
    if (!reminder) break;
    counts[await deliverOne(reminder)] += 1;
  }
  return counts;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

let running = false;

function parseAsOf(asOf) {
  if (!asOf) return { moment: DateTime.now().setZone(CLINIC_TIMEZONE), simulated: false };
  if (!env.reminderTestMode) {
    const error = new Error("Time simulation is only available on development servers");
    error.statusCode = 403;
    throw error;
  }
  const moment = DateTime.fromISO(asOf, Z);
  if (!moment.isValid) {
    const error = new Error("Choose a valid date and time");
    error.statusCode = 400;
    throw error;
  }
  return { moment, simulated: moment > DateTime.now().plus({ minutes: 1 }) };
}

export const reminderService = {
  /** One scheduler tick. `asOf` (test mode only) pretends it is a later time. */
  async runTick({ asOf } = {}) {
    const { moment, simulated } = parseAsOf(asOf);
    if (running) return { busy: true };
    running = true;
    try {
      const planned = {
        visits: (await planVisitReminders(moment, simulated)) + (await planAppointmentReminders(moment, simulated)),
        doses: await planDoseReminders(moment, simulated),
        courses: await planCourseReminders(moment, simulated),
        healthChecks: await planHealthChecks(moment, simulated),
        careMessages: await planCareMessages(moment, simulated),
      };
      const visitChecks = await checkMissedVisits(moment, simulated);
      visitChecks.missed += await checkMissedAppointments(moment, simulated);
      // Don't mark real doses missed / courses finished because of a pretend time.
      const cleanup = simulated ? { dosesMarkedMissed: 0, coursesCompleted: 0 } : await housekeeping(moment);
      const delivered = await deliverDue();
      return { asOf: moment.toISO(), simulated, planned, visitChecks, cleanup, delivered };
    } finally {
      running = false;
    }
  },

  async list(filters = {}) {
    const query = {};
    if (filters.status) query.status = filters.status;
    if (filters.type) query.type = filters.type;
    if (filters.patientId) query.patientId = String(filters.patientId).trim().toUpperCase();
    const limit = Math.min(Number(filters.limit) || 50, 200);
    const page = Math.max(Number(filters.page) || 1, 1);
    const [items, total] = await Promise.all([
      Reminder.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Reminder.countDocuments(query),
    ]);
    return {
      items: items.map((item) => ({ ...item, preview: buildReminderMessage(item, "en") })),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  },

  async stats() {
    const since = DateTime.now().setZone(CLINIC_TIMEZONE).startOf("day").toJSDate();
    const [byStatus, today, upcomingDoses, scheduledVisits] = await Promise.all([
      Reminder.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Reminder.countDocuments({ status: "sent", sentAt: { $gte: since } }),
      MedicationDose.countDocuments({ status: "pending", scheduledFor: { $gt: new Date() } }),
      NextVisit.countDocuments({ status: "scheduled" }),
    ]);
    return {
      statusCounts: Object.fromEntries(byStatus.map((row) => [row._id, row.count])),
      sentToday: today,
      upcomingDoses,
      scheduledVisits,
      testMode: env.reminderTestMode,
      tickSeconds: env.reminderTickSeconds,
      timezone: CLINIC_TIMEZONE,
    };
  },

  /** Puts a failed reminder back in the queue (admin "Retry"). */
  async retry(reminderId) {
    if (!mongoose.isValidObjectId(reminderId)) return null;
    return Reminder.findOneAndUpdate(
      { _id: reminderId, status: "failed" },
      { $set: { status: "pending", attempts: 0, nextAttemptAt: null, lastError: "" } },
      { returnDocument: "after" },
    ).lean();
  },
};
