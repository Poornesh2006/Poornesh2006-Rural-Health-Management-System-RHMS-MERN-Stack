/*
 * Health tracking (BP, sugar, weight, temperature, pulse).
 *
 * LIMITS reject typing mistakes (a BP of 1200 is a typo, not a reading).
 * RANGES decide the gentle warning shown with a reading:
 *   normal  - nothing to do
 *   low / high - "a bit outside the usual range; check again / mention it at your visit"
 *   urgent  - "please contact the clinic today" (shown with the 108 number)
 * The values follow common adult guidance for home readings and are meant as
 * a nudge, not a diagnosis. Change them here; the app reads them from the API.
 */

export const HEALTH_METRICS = ["bp", "sugar", "weight", "temperature", "pulse"];

export const SUGAR_CONTEXTS = ["fasting", "after_meal", "random"];

export const READING_STATUSES = ["normal", "low", "high", "urgent"];

export const UNITS = { bp: "mmHg", sugar: "mg/dL", weight: "kg", temperature: "°F", pulse: "bpm" };

/** Plausible values; anything outside is almost surely a typo. */
export const LIMITS = {
  systolic: [60, 260],
  diastolic: [30, 160],
  sugar: [20, 600],
  weight: [2, 300],
  temperature: [90, 110],
  pulse: [30, 220],
};

/** Warning thresholds (inclusive). `urgentLow`/`urgentHigh` are the "contact the clinic" lines. */
export const RANGES = {
  bp: {
    systolic: { urgentLow: 80, low: 90, high: 140, urgentHigh: 180 },
    diastolic: { urgentLow: 50, low: 60, high: 90, urgentHigh: 120 },
  },
  sugar: {
    fasting: { urgentLow: 54, low: 70, high: 126, urgentHigh: 300 },
    after_meal: { urgentLow: 54, low: 70, high: 200, urgentHigh: 300 },
    random: { urgentLow: 54, low: 70, high: 200, urgentHigh: 300 },
  },
  temperature: { urgentLow: 95, low: 96.5, high: 100.4, urgentHigh: 103 },
  pulse: { urgentLow: 40, low: 50, high: 100, urgentHigh: 130 },
  // Weight has no single "normal" (it depends on height); the chart shows the trend.
  weight: null,
};

/** How often the doctor asks the patient to check. */
export const TRACKING_FREQUENCIES = ["daily", "weekly"];

/** At most this many check times a day per measurement (e.g. BP morning and night). */
export const MAX_TIMES_PER_DAY = 4;

/** A "time to check" reminder is skipped if the engine finds it later than this. */
export const HEALTH_CHECK_WINDOW_MINUTES = 120;

/** Chart periods the app offers, in days. */
export const RANGE_DAYS = { week: 7, month: 30, "3months": 90 };
