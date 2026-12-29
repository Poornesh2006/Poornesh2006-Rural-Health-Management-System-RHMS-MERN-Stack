import { z } from "zod";
import { DOSE_SLOT_KEYS, FOOD_TIMING, MEDICINE_FORMS } from "../constants/care-plan.js";

/*
 * Shape checks only. Rules that depend on "today" or on the existing record
 * (date in the future, end after start, course length) live in
 * care-plan.service.js so the messages can be specific.
 */

const dateOnly = (label) =>
  z.string({ required_error: `${label} is required` }).trim().regex(/^\d{4}-\d{2}-\d{2}$/, `${label} must be a date (YYYY-MM-DD)`);

// "2026-12-10T10:30" (from <input type="datetime-local">), read as clinic-local time.
const localDateTime = z
  .string({ required_error: "Visit date and time are required" })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/, "Visit date and time are required");

export const nextVisitSchema = z.object({
  scheduledAt: localDateTime,
  reason: z.string().trim().max(200, "Reason must be 200 characters or fewer").optional().default(""),
  notes: z.string().trim().max(500, "Notes must be 500 characters or fewer").optional().default(""),
});

export const cancelSchema = z.object({
  reason: z.string().trim().max(200, "Reason must be 200 characters or fewer").optional().default(""),
});

export const medicationSchema = z.object({
  name: z.string().trim().min(2, "Medicine name is required").max(120),
  strength: z.string().trim().max(40).optional().default(""),
  form: z.enum(MEDICINE_FORMS).optional().default("tablet"),
  dose: z.string().trim().min(1, "Dose is required (for example: 1 tablet)").max(60),
  slots: z
    .array(z.enum(DOSE_SLOT_KEYS))
    .min(1, "Choose at least one time of day")
    .transform((slots) => DOSE_SLOT_KEYS.filter((slot) => slots.includes(slot))), // de-duplicate, keep order
  foodTiming: z.enum(FOOD_TIMING, { errorMap: () => ({ message: "Choose before / after food" }) }),
  startDate: dateOnly("Start date"),
  endDate: dateOnly("End date"),
  expiryDate: dateOnly("Expiry date").optional().or(z.literal("")).default(""),
  instructions: z.string().trim().max(300, "Instructions must be 300 characters or fewer").optional().default(""),
});
