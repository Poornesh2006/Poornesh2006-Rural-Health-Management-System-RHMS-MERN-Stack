import mongoose from "mongoose";
import { DateTime } from "luxon";
import { z } from "zod";
import { CARE_PLAN_EDITORS, CLINIC_TIMEZONE } from "../constants/care-plan.js";
import {
  HEALTH_METRICS,
  LIMITS,
  MAX_TIMES_PER_DAY,
  RANGE_DAYS,
  RANGES,
  SUGAR_CONTEXTS,
  TRACKING_FREQUENCIES,
  UNITS,
} from "../constants/health.js";
import { ROLES } from "../constants/roles.js";
import { HealthReading } from "../models/health-reading.model.js";
import { HealthTrackingPlan } from "../models/health-tracking-plan.model.js";
import { Patient } from "../models/patient.model.js";
import { auditService } from "./audit.service.js";

/*
 * Health tracking: readings the patient (or family, or clinic staff) enters,
 * the gentle in/out-of-range status of each reading, and the doctor's
 * tracking plan ("check BP every morning"). Reminders for the plan are sent
 * by the reminder engine (reminder.service.js -> planHealthChecks).
 */

const Z = { zone: CLINIC_TIMEZONE };

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// ---------------------------------------------------------------------------
// Status of a reading
// ---------------------------------------------------------------------------

/** "normal" | "low" | "high" | "urgent" for one number against its thresholds. */
function rate(number, range) {
  if (!range || number == null) return "normal";
  if (number <= range.urgentLow || number >= range.urgentHigh) return "urgent";
  if (number < range.low) return "low";
  if (number >= range.high) return "high";
  return "normal";
}

const SEVERITY = { normal: 0, low: 1, high: 1, urgent: 2 };

/** Worst status of a reading (for BP: the worse of the two numbers). */
export function classifyReading(reading) {
  if (reading.metric === "bp") {
    const top = rate(reading.systolic, RANGES.bp.systolic);
    const bottom = rate(reading.diastolic, RANGES.bp.diastolic);
    if (top === "urgent" || bottom === "urgent") return "urgent";
    // High wins over low when the two numbers disagree (e.g. 150/58).
    if (top === "high" || bottom === "high") return "high";
    if (top === "low" || bottom === "low") return "low";
    return "normal";
  }
  if (reading.metric === "sugar") return rate(reading.value, RANGES.sugar[reading.context || "random"]);
  return rate(reading.value, RANGES[reading.metric]);
}

// ---------------------------------------------------------------------------
// Input checks
// ---------------------------------------------------------------------------

const within = (label, [min, max]) =>
  z.coerce
    .number({ error: `Enter the ${label}` })
    .refine((value) => Number.isFinite(value) && value >= min && value <= max, `${label[0].toUpperCase()}${label.slice(1)} should be between ${min} and ${max}`);

const takenAtSchema = z
  .string()
  .optional()
  .transform((value, context) => {
    if (!value) return DateTime.now().setZone(CLINIC_TIMEZONE);
    const moment = DateTime.fromISO(value, Z);
    if (!moment.isValid) {
      context.addIssue({ code: "custom", message: "Pick a valid date and time" });
      return z.NEVER;
    }
    if (moment > DateTime.now().plus({ minutes: 5 })) {
      context.addIssue({ code: "custom", message: "The time can't be in the future" });
      return z.NEVER;
    }
    if (moment < DateTime.now().minus({ days: 365 })) {
      context.addIssue({ code: "custom", message: "That date is more than a year ago" });
      return z.NEVER;
    }
    return moment;
  });

const common = { takenAt: takenAtSchema, note: z.string().trim().max(300, "Note is too long (300 characters max)").optional().default("") };

const readingSchema = z.discriminatedUnion("metric", [
  z.object({ metric: z.literal("bp"), systolic: within("upper (systolic) number", LIMITS.systolic), diastolic: within("lower (diastolic) number", LIMITS.diastolic), ...common }),
  z.object({ metric: z.literal("sugar"), value: within("sugar value", LIMITS.sugar), context: z.enum(SUGAR_CONTEXTS).default("random"), ...common }),
  z.object({ metric: z.literal("weight"), value: within("weight", LIMITS.weight), ...common }),
  z.object({ metric: z.literal("temperature"), value: within("temperature", LIMITS.temperature), ...common }),
  z.object({ metric: z.literal("pulse"), value: within("pulse", LIMITS.pulse), ...common }),
]).refine((input) => input.metric !== "bp" || input.diastolic < input.systolic, {
  message: "The upper number should be bigger than the lower number",
  path: ["diastolic"],
});

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Times must look like 08:00");

const planSchema = z.object({
  items: z
    .array(
      z
        .object({
          metric: z.enum(HEALTH_METRICS),
          frequency: z.enum(TRACKING_FREQUENCIES).default("daily"),
          weekday: z.coerce.number().int().min(1).max(7).nullable().optional(),
          times: z.array(hhmm).min(1, "Add at least one time").max(MAX_TIMES_PER_DAY, `At most ${MAX_TIMES_PER_DAY} times a day`),
          context: z.enum(SUGAR_CONTEXTS).nullable().optional(),
        })
        .refine((item) => item.frequency !== "weekly" || item.weekday, { message: "Pick the day of the week", path: ["weekday"] }),
    )
    .min(1, "Choose at least one thing to track")
    .max(HEALTH_METRICS.length * 2),
  note: z.string().trim().max(300, "Note is too long (300 characters max)").optional().default(""),
});

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

function toReadingView(reading, user) {
  const isStaff = user && user.role !== ROLES.PATIENT;
  return {
    id: String(reading._id),
    metric: reading.metric,
    systolic: reading.systolic,
    diastolic: reading.diastolic,
    value: reading.value,
    context: reading.context,
    unit: reading.unit,
    takenAt: reading.takenAt,
    note: reading.note,
    status: reading.status,
    source: reading.source,
    enteredByName: reading.enteredByName,
    // Patients can remove what they typed (mistakes); doctors/admins any reading.
    canDelete: Boolean(user && (String(reading.enteredBy) === user.sub || (isStaff && CARE_PLAN_EDITORS.includes(user.role)))),
  };
}

function toPlanView(plan) {
  if (!plan || plan.status !== "active") return null;
  return {
    id: String(plan._id),
    items: plan.items.map((item) => ({
      metric: item.metric,
      frequency: item.frequency,
      weekday: item.weekday ?? null,
      times: [...item.times].sort(),
      context: item.context ?? null,
    })),
    note: plan.note,
    setByName: plan.setByName,
    updatedAt: plan.updatedAt,
    version: plan.version,
  };
}

/** Latest, average and how many readings were outside the usual range, per measurement. */
function summarise(items) {
  const summary = {};
  for (const metric of HEALTH_METRICS) {
    const rows = items.filter((item) => item.metric === metric);
    if (!rows.length) continue;
    const average = (key) => {
      const numbers = rows.map((row) => row[key]).filter((value) => value != null);
      return numbers.length ? Math.round((numbers.reduce((sum, value) => sum + value, 0) / numbers.length) * 10) / 10 : null;
    };
    summary[metric] = {
      count: rows.length,
      outOfRange: rows.filter((row) => row.status !== "normal").length,
      urgent: rows.filter((row) => row.status === "urgent").length,
      latest: rows[0], // items are newest first
      average: metric === "bp" ? { systolic: average("systolic"), diastolic: average("diastolic") } : { value: average("value") },
    };
  }
  return summary;
}

async function findPatientById(patientId) {
  const patient = await Patient.findOne({ patientId: String(patientId || "").trim().toUpperCase(), deletedAt: null }, "patientId fullName").lean();
  if (!patient) throw httpError(404, "Patient not found");
  return patient;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export const healthTrackingService = {
  findPatientById,

  /**
   * Readings for a period plus the tracking plan and the ranges used for
   * warnings, for the patient app and the doctor's view alike.
   * query: { range: "week" | "month" | "3months" }
   */
  async overview(patient, user, query = {}) {
    const range = RANGE_DAYS[query.range] ? query.range : "week";
    const from = DateTime.now().setZone(CLINIC_TIMEZONE).startOf("day").minus({ days: RANGE_DAYS[range] - 1 });
    const [readings, plan] = await Promise.all([
      HealthReading.find({ patientRef: patient._id, takenAt: { $gte: from.toJSDate() } })
        .sort({ takenAt: -1 })
        .limit(3000)
        .lean(),
      HealthTrackingPlan.findOne({ patientRef: patient._id }).lean(),
    ]);
    const items = readings.map((reading) => toReadingView(reading, user));
    return {
      patientId: patient.patientId,
      range,
      from: from.toISODate(),
      items,
      summary: summarise(items),
      plan: toPlanView(plan),
      ranges: RANGES,
      limits: LIMITS,
      units: UNITS,
    };
  },

  /** Saves a reading. `source`: "patient", "family" or "staff". */
  async addReading(patient, user, body, source) {
    const input = readingSchema.parse(body || {});
    const reading = {
      patientRef: patient._id,
      patientId: patient.patientId,
      metric: input.metric,
      systolic: input.metric === "bp" ? Math.round(input.systolic) : null,
      diastolic: input.metric === "bp" ? Math.round(input.diastolic) : null,
      value: input.metric === "bp" ? null : Math.round(input.value * 10) / 10,
      context: input.metric === "sugar" ? input.context : null,
      unit: UNITS[input.metric],
      takenAt: input.takenAt.toJSDate(),
      note: input.note,
      enteredBy: user.sub,
      enteredByName: user.fullName || "",
      source,
    };
    reading.status = classifyReading(reading);
    const saved = await HealthReading.create(reading);
    if (source !== "patient") {
      await auditService.record({
        actor: user,
        action: "health_reading_added",
        resourceType: "health_reading",
        resourceId: String(saved._id),
        metadata: { patientId: patient.patientId, metric: reading.metric, source },
      });
    }
    return toReadingView(saved.toObject(), user);
  },

  async removeReading(patient, readingId, user) {
    if (!mongoose.isValidObjectId(readingId)) throw httpError(404, "Reading not found");
    const reading = await HealthReading.findOne({ _id: readingId, patientRef: patient._id }).lean();
    if (!reading) throw httpError(404, "Reading not found");
    if (!toReadingView(reading, user).canDelete) throw httpError(403, "You can only remove readings you entered");
    // Soft delete: the reading is hidden but kept (medical record).
    await HealthReading.softDeleteOne({ _id: reading._id }, user.sub);
    await auditService.record({
      actor: user,
      action: "health_reading_removed",
      resourceType: "health_reading",
      resourceId: String(reading._id),
      metadata: { patientId: patient.patientId, metric: reading.metric },
    });
    return { id: String(reading._id) };
  },

  /** Doctor sets (or replaces) what the patient should check at home. */
  async setPlan(patient, user, body) {
    const input = planSchema.parse(body || {});
    // One entry per measurement (+ sugar context); times sorted and unique.
    const seen = new Set();
    const items = [];
    for (const item of input.items) {
      const key = `${item.metric}:${item.metric === "sugar" ? item.context || "random" : ""}`;
      if (seen.has(key)) throw httpError(400, "Each measurement can be added only once");
      seen.add(key);
      items.push({
        metric: item.metric,
        frequency: item.frequency,
        weekday: item.frequency === "weekly" ? item.weekday : null,
        times: [...new Set(item.times)].sort(),
        context: item.metric === "sugar" ? item.context || "random" : null,
      });
    }
    const plan = await HealthTrackingPlan.findOneAndUpdate(
      { patientRef: patient._id },
      {
        $set: { patientId: patient.patientId, items, note: input.note, status: "active", setBy: user.sub, setByName: user.fullName || "" },
        $inc: { version: 1 },
      },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
    ).lean();
    await auditService.record({
      actor: user,
      action: "health_plan_set",
      resourceType: "health_tracking_plan",
      resourceId: String(plan._id),
      metadata: { patientId: patient.patientId, metrics: items.map((item) => item.metric) },
    });
    return toPlanView(plan);
  },

  async stopPlan(patient, user) {
    const plan = await HealthTrackingPlan.findOneAndUpdate(
      { patientRef: patient._id, status: "active" },
      { $set: { status: "stopped", setBy: user.sub, setByName: user.fullName || "" }, $inc: { version: 1 } },
      { returnDocument: "after" },
    ).lean();
    if (!plan) throw httpError(404, "There is no active tracking plan");
    await auditService.record({
      actor: user,
      action: "health_plan_stopped",
      resourceType: "health_tracking_plan",
      resourceId: String(plan._id),
      metadata: { patientId: patient.patientId },
    });
    return { stopped: true };
  },
};
