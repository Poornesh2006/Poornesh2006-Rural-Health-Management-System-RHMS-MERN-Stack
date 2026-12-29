/*
 * When each kind of reminder fires (clinic-local times) and how long it
 * stays worth sending. Change these to tune the reminder behaviour.
 */

export const REMINDER_TYPES = {
  VISIT_DAY_BEFORE: "visit_day_before", // the evening before the visit
  VISIT_MORNING: "visit_morning", // the morning of the visit
  DOSE: "dose", // each dose at its time
  REFILL: "refill", // 2 days before a course ends
  EXPIRY: "expiry", // a few days before the medicine pack expires
  MISSED_VISIT_PATIENT: "missed_visit_patient", // patient didn't come (to patient)
  MISSED_VISIT_DOCTOR: "missed_visit_doctor", // patient didn't come (to doctor)
  HEALTH_CHECK: "health_check", // "time to check your BP" (doctor's tracking plan)
  BIRTHDAY: "birthday", // greeting on the day
  YEARLY_CHECKUP: "yearly_checkup", // a year after the last visit
  VISIT_FEEDBACK: "visit_feedback", // "how was your visit?", a few hours later
};

export const REMINDER_TIMES = {
  visitDayBefore: "18:00", // 6 PM the day before
  visitMorning: "07:00", // 7 AM on the day (only if the visit is later that day)
  refill: "09:00",
  expiry: "09:00",
  missedVisitCheck: "20:00", // 8 PM on the visit day
  birthday: "09:00",
  yearlyCheckup: "10:00",
};

export const REFILL_DAYS_BEFORE_END = 2;
export const EXPIRY_DAYS_BEFORE = 3;
/** "How was your visit?" goes out this long after the consultation ends. */
export const FEEDBACK_AFTER_HOURS = 3;

/** A dose reminder is skipped if the scheduler finds it later than this (e.g. server was down). */
export const DOSE_REMINDER_WINDOW_MINUTES = 120;
/** A dose not marked taken this long after its time is recorded as missed. */
export const DOSE_MISSED_AFTER_MINUTES = 180;

/** Delivery retries: attempts and wait before the next try. */
export const MAX_DELIVERY_ATTEMPTS = 3;
export const RETRY_DELAY_MINUTES = [1, 5, 15];
/** A reminder stuck in "processing" longer than this is picked up again. */
export const PROCESSING_LOCK_MINUTES = 5;
