import { DateTime } from "luxon";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { ROLES } from "../constants/roles.js";
import {
  DOSE_MISSED_AFTER_MINUTES,
  DOSE_REMINDER_WINDOW_MINUTES,
  EXPIRY_DAYS_BEFORE,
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
import { getReminderChannels } from "../models/reminder-preference.model.js";
import { Visit } from "../models/visit.model.js";
import { notificationPreferenceService } from "./notification-preference.service.js";
import { notificationService } from "./notification.service.js";
import { buildFamilyReminderMessage, buildReminderMessage, reminderCategory } from "./reminder-messages.js";
import { familyService } from "./family.service.js";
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
      payload: { scheduledAt: visit.scheduledAt, reason: visit.reason, notes: visit.notes },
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
    const claimed = await NextVisit.findOneAndUpdate({ _id: visit._id, status: "scheduled" }, { $set: update }, { new: true }).lean();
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
      payload: { scheduledAt: visit.scheduledAt, reason: visit.reason },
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

async function resolveRecipient(reminder) {
  if (reminder.audience === "staff") {
    return User.findOne({ _id: reminder.recipientUser, isActive: true }, "_id role").lean();
  }
  return User.findOne({ role: ROLES.PATIENT, patientRef: reminder.patientRef, isActive: true }, "_id role").lean();
}

const PRIORITY = {
  [REMINDER_TYPES.VISIT_MORNING]: "high",
  [REMINDER_TYPES.EXPIRY]: "high",
  [REMINDER_TYPES.MISSED_VISIT_PATIENT]: "high",
  [REMINDER_TYPES.MISSED_VISIT_DOCTOR]: "high",
};

async function deliverOne(reminder) {
  const finish = (patch) => Reminder.updateOne({ _id: reminder._id }, { $set: { lockedUntil: null, ...patch } });

  try {
    const stale = await staleReason(reminder);
    if (stale) return (await finish({ status: "skipped", skipReason: stale }), "skipped");

    if (reminder.audience === "patient" && !(await patientReminderService.allows(reminder.patientRef, reminder.type))) {
      return (await finish({ status: "skipped", skipReason: "Patient turned this reminder off" }), "skipped");
    }

    const recipient = await resolveRecipient(reminder);
    // Family managers who look after this patient get it too (Family accounts).
    const managers = reminder.audience === "patient" ? await familyService.managersToNotify(reminder.patientRef) : [];
    if (!recipient && !managers.length) {
      const why = reminder.audience === "staff" ? "Staff account not found or disabled" : "Patient has no active app login or family manager";
      return (await finish({ status: "skipped", skipReason: why }), "skipped");
    }

    const base = {
      category: reminderCategory(reminder.type),
      priority: PRIORITY[reminder.type] || "normal",
      relatedEntityType: "reminder",
      relatedEntityId: String(reminder._id),
    };
    const notifications = [];
    const deliveries = [];
    const record = (notification, who) =>
      (notification.deliveries || []).forEach(({ channel, status, failureReason }) =>
        deliveries.push({ channel, status, failureReason: failureReason || "", recipient: who }),
      );

    // 1) The patient themself (or the staff member).
    let channels = [];
    if (recipient) {
      const preference = await notificationPreferenceService.getForUser(recipient._id);
      const { title, message } = buildReminderMessage(reminder, preference.preferredLanguage);
      // Patients: the channels they picked. Staff alerts: bell + push (if they turned it on).
      channels = reminder.audience === "patient" ? await getReminderChannels(reminder.patientRef) : ["in_app", "push"];
      const notification = await notificationService.create({
        ...base,
        recipientUser: recipient._id,
        recipientPatient: reminder.patientRef,
        title,
        message,
        channels,
        actionUrl: reminder.audience === "staff" ? `/patients/${reminder.patientId}` : reminder.type === REMINDER_TYPES.HEALTH_CHECK ? "/my-health" : "/",
        metadata: { reminderType: reminder.type, simulated: reminder.simulated, channelSource: "reminder-settings" },
      });
      notifications.push(notification);
      record(notification, "patient");
    }

    // 2) Each family manager, in their own language and on their own channels.
    for (const manager of managers) {
      const preference = await notificationPreferenceService.getForUser(manager.user._id);
      const { title, message } = buildFamilyReminderMessage(reminder, preference.preferredLanguage, manager.name);
      const managerChannels = manager.user.patientRef ? await getReminderChannels(manager.user.patientRef) : ["in_app"];
      const notification = await notificationService.create({
        ...base,
        recipientUser: manager.user._id,
        recipientPatient: manager.user.patientRef || null,
        title,
        message,
        channels: managerChannels,
        actionUrl: "/",
        metadata: {
          reminderType: reminder.type,
          simulated: reminder.simulated,
          channelSource: "reminder-settings",
          forFamilyMember: reminder.patientId,
        },
      });
      notifications.push(notification);
      record(notification, `family:${manager.name}`);
      channels = [...new Set([...channels, ...managerChannels])];
    }

    await finish({ status: "sent", sentAt: new Date(), notificationRef: notifications[0]._id, channels, deliveries, lastError: "" });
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
      { sort: { dueAt: 1 }, new: true },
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
        visits: await planVisitReminders(moment, simulated),
        doses: await planDoseReminders(moment, simulated),
        courses: await planCourseReminders(moment, simulated),
        healthChecks: await planHealthChecks(moment, simulated),
      };
      const visitChecks = await checkMissedVisits(moment, simulated);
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
      { new: true },
    ).lean();
  },
};
