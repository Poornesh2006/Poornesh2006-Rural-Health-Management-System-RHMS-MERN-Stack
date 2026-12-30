import { DateTime } from "luxon";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { REMINDER_TYPES } from "../constants/reminders.js";
import { localeOf, translate } from "../utils/i18n.js";

/*
 * Reminder wording in the recipient's language. The texts live in
 * src/locales/<code>.json (keys "reminder.*" and "familyReminder.*").
 * Kept short and plain: these are read on phones and by SMS by people of
 * all ages. Medicine names and doctor's notes are shown as written.
 */

const when = (value, language) =>
  DateTime.fromJSDate(new Date(value)).setZone(CLINIC_TIMEZONE).setLocale(localeOf(language)).toFormat("ccc d LLL, h:mm a");

const clockTime = (value, language) =>
  DateTime.fromJSDate(new Date(value)).setZone(CLINIC_TIMEZONE).setLocale(localeOf(language)).toFormat("h:mm a");

const date = (isoDate, language) => DateTime.fromISO(isoDate).setLocale(localeOf(language)).toFormat("d LLL yyyy");

const medicineLabel = (payload) => [payload.name, payload.strength].filter(Boolean).join(" ");

/** "morning", "after food" etc. in the patient's language. */
const slotLabel = (slot, language) => (slot ? translate(language, `slot.${slot}`) : "");
const foodSuffix = (timing, language) => {
  const text = timing ? translate(language, `food.${timing}`) : "";
  return text && !text.startsWith("food.") ? `, ${text}` : "";
};

/** Values shared by the patient and family dose messages. */
const doseVars = (p, language) => ({
  medicine: medicineLabel(p),
  dose: p.dose,
  slot: slotLabel(p.slot, language),
  food: foodSuffix(p.foodTiming, language),
});

const message = (language, key, vars) => ({
  title: translate(language, `${key}.title`, vars),
  message: translate(language, `${key}.message`, vars),
});

const builders = {
  [REMINDER_TYPES.VISIT_DAY_BEFORE]: (p, lang) =>
    message(lang, "reminder.visitDayBefore", {
      when: when(p.scheduledAt, lang),
      reason: p.reason ? translate(lang, "reminder.reasonSuffix", { reason: p.reason }) : "",
      notes: p.notes ? ` ${p.notes}` : "",
    }),

  [REMINDER_TYPES.VISIT_MORNING]: (p, lang) =>
    message(lang, "reminder.visitMorning", { time: clockTime(p.scheduledAt, lang), notes: p.notes ? ` ${p.notes}` : "" }),

  [REMINDER_TYPES.DOSE]: (p, lang) => message(lang, "reminder.dose", doseVars(p, lang)),

  [REMINDER_TYPES.REFILL]: (p, lang) => message(lang, "reminder.refill", { medicine: medicineLabel(p), date: date(p.endDate, lang) }),

  [REMINDER_TYPES.EXPIRY]: (p, lang) => message(lang, "reminder.expiry", { medicine: medicineLabel(p), date: date(p.expiryDate, lang) }),

  [REMINDER_TYPES.MISSED_VISIT_PATIENT]: (p, lang) => message(lang, "reminder.missedVisitPatient", { when: when(p.scheduledAt, lang) }),

  [REMINDER_TYPES.HEALTH_CHECK]: (p, lang) =>
    message(lang, "reminder.healthCheck", {
      metric: translate(lang, `metric.${p.metric}`),
      context: p.metric === "sugar" && p.context && p.context !== "random" ? ` (${translate(lang, `sugarContext.${p.context}`)})` : "",
    }),

  [REMINDER_TYPES.BIRTHDAY]: (p, lang) => message(lang, "reminder.birthday", { patientName: p.patientName }),

  [REMINDER_TYPES.YEARLY_CHECKUP]: (p, lang) => message(lang, "reminder.yearlyCheckup", {}),

  [REMINDER_TYPES.VISIT_FEEDBACK]: (p, lang) => message(lang, "reminder.visitFeedback", { doctor: p.doctorName || "", date: when(p.visitDate, lang) }),

  [REMINDER_TYPES.MISSED_VISIT_DOCTOR]: (p, lang) =>
    message(lang, "reminder.missedVisitDoctor", {
      patientName: p.patientName,
      patientId: p.patientId,
      when: when(p.scheduledAt, lang),
      reason: p.reason ? ` (${p.reason})` : "",
    }),
};

/** Returns { title, message } for a reminder in the recipient's language. */
export function buildReminderMessage(reminder, language = "en") {
  const build = builders[reminder.type];
  return build
    ? build({ ...reminder.payload, patientName: reminder.patientName, patientId: reminder.patientId }, language)
    : { title: translate(language, "reminder.fallbackTitle"), message: "" };
}

/** Template (Message Center) used for the email / SMS / WhatsApp copy of each reminder. */
export const TEMPLATE_CODE = {
  [REMINDER_TYPES.VISIT_DAY_BEFORE]: "visit_day_before",
  [REMINDER_TYPES.VISIT_MORNING]: "visit_morning",
  [REMINDER_TYPES.DOSE]: "dose",
  [REMINDER_TYPES.REFILL]: "refill",
  [REMINDER_TYPES.EXPIRY]: "expiry",
  [REMINDER_TYPES.MISSED_VISIT_PATIENT]: "missed_visit",
  [REMINDER_TYPES.HEALTH_CHECK]: "health_check",
  [REMINDER_TYPES.BIRTHDAY]: "birthday",
  [REMINDER_TYPES.YEARLY_CHECKUP]: "yearly_checkup",
  [REMINDER_TYPES.VISIT_FEEDBACK]: "visit_feedback",
};

/** Template values ({date}, {time}, {medicine} …) for a reminder, in one language. */
export function buildTemplateVariables(reminder, language = "en") {
  const p = reminder.payload || {};
  const moment = p.scheduledAt || p.scheduledFor || p.visitDate;
  return {
    doctor_name: p.doctorName || translate(language, "email.theDoctor"),
    date: moment ? DateTime.fromJSDate(new Date(moment)).setZone(CLINIC_TIMEZONE).setLocale(localeOf(language)).toFormat("ccc, d LLL yyyy") : p.endDate || p.expiryDate ? date(reminder.type === REMINDER_TYPES.EXPIRY ? p.expiryDate : p.endDate, language) : "",
    time: moment ? clockTime(moment, language) : p.time ? DateTime.fromFormat(p.time, "HH:mm").setLocale(localeOf(language)).toFormat("h:mm a") : "",
    medicine: medicineLabel(p),
    dose: p.dose || "",
    reading: p.metric ? translate(language, `metric.${p.metric}`) : "",
  };
}

/** Notification category, so existing preference switches apply. */
export function reminderCategory(type) {
  return type === REMINDER_TYPES.DOSE || type === REMINDER_TYPES.REFILL || type === REMINDER_TYPES.EXPIRY ? "pharmacy" : "follow_up";
}

/**
 * The same reminder for a family manager, with the member's name in front,
 * e.g. "Amma's Amlodipine 5 mg – 8:00 AM". `name` is what the manager calls
 * them (the short name on the family link), else their first name.
 */
export function buildFamilyReminderMessage(reminder, language = "en", name = "") {
  const p = reminder.payload || {};
  if (reminder.type === REMINDER_TYPES.DOSE) {
    const vars = { ...doseVars(p, language), name, at: p.scheduledFor ? ` – ${clockTime(p.scheduledFor, language)}` : "" };
    return { title: translate(language, "familyReminder.doseTitle", vars), message: translate(language, "familyReminder.doseMessage", vars) };
  }
  if (reminder.type === REMINDER_TYPES.HEALTH_CHECK) {
    const vars = { name, metric: translate(language, `metric.${p.metric}`) };
    return { title: translate(language, "familyReminder.healthCheckTitle", vars), message: translate(language, "familyReminder.healthCheckMessage", vars) };
  }
  const base = buildReminderMessage(reminder, language);
  return {
    title: translate(language, "familyReminder.title", { name, title: base.title }),
    message: translate(language, "familyReminder.message", { name, message: base.message }),
  };
}
