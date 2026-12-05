import { ROLES } from "./roles.js";
import { env } from "../config/env.js";

/*
 * Shared settings for next-visit and medicine plans (Feature 1).
 * Dates the doctor picks ("2026-12-10") are clinic-local calendar dates;
 * every moment we store (dose times, visit time) is a real UTC Date computed
 * in the clinic's time zone, so reminders fire at the right local time.
 */

export const CLINIC_TIMEZONE = env.clinicTimezone;

/** Default local time for each dose slot. Patients can adjust these in Part 1C. */
export const DOSE_SLOTS = {
  morning: "08:00",
  afternoon: "13:00",
  night: "20:00",
};
export const DOSE_SLOT_KEYS = Object.keys(DOSE_SLOTS);

export const FOOD_TIMING = ["before_food", "after_food", "with_food", "any_time"];

export const MEDICINE_FORMS = ["tablet", "capsule", "syrup", "injection", "drops", "ointment", "inhaler", "other"];

/** Longest course a single medicine plan may cover (keeps dose lists bounded). */
export const MAX_COURSE_DAYS = 180;

/** How far ahead a next visit may be booked. */
export const MAX_NEXT_VISIT_DAYS = 365;

/** Who may set, change or cancel next visits and medicine plans. */
export const CARE_PLAN_EDITORS = [ROLES.ADMIN, ROLES.DOCTOR];
