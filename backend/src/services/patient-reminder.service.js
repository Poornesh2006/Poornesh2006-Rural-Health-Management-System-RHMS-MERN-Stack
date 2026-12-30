import { z } from "zod";
import { LANGUAGE_CODES } from "../constants/languages.js";
import { translate } from "../utils/i18n.js";
import { DEFAULT_REMINDER_PREFERENCE, ReminderPreference } from "../models/reminder-preference.model.js";
import { REMINDER_TYPES } from "../constants/reminders.js";
import { regenerateActiveDosesForPatient } from "./care-plan.service.js";
import { notificationPreferenceService } from "./notification-preference.service.js";
import { notificationService } from "./notification.service.js";
import { Patient } from "../models/patient.model.js";
import { User } from "../models/user.model.js";
import { PushSubscription } from "../models/push-subscription.model.js";
import { smsProviderService } from "./sms-provider.service.js";
import { whatsappProviderService } from "./whatsapp-provider.service.js";
import { emailProviderService } from "./email-provider.service.js";
import { pushProviderService } from "./push-provider.service.js";

/*
 * The patient's reminder settings: which reminders they want, the times of
 * day they take medicines, and their language. Changing dose times rebuilds
 * their upcoming doses so reminders move with them.
 */

const time = (label, from, to) =>
  z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, `${label} time must look like 08:00`)
    .refine((value) => value >= from && value <= to, `${label} time must be between ${from} and ${to}`);

// Ranges keep morning < afternoon < night, so doses stay in order.
const settingsSchema = z.object({
  visitReminders: z.boolean(),
  doseReminders: z.boolean(),
  refillReminders: z.boolean(),
  expiryReminders: z.boolean(),
  missedVisitReminders: z.boolean(),
  // Optional so older app versions that don't send it keep working.
  healthCheckReminders: z.boolean().optional(),
  appointmentMessages: z.boolean().optional(),
  recordUpdates: z.boolean().optional(),
  greetings: z.boolean().optional(),
  yearlyCheckup: z.boolean().optional(),
  announcements: z.boolean().optional(),
  smsFallback: z.boolean().optional(),
  slotTimes: z.object({
    morning: time("Morning", "04:00", "11:00"),
    afternoon: time("Afternoon", "11:30", "16:30"),
    night: time("Night", "17:00", "23:30"),
  }),
  // Optional: the app language now lives in Settings -> Language (per user, not per patient).
  preferredLanguage: z.enum(LANGUAGE_CODES).optional(),
  // Optional so older app versions that don't send it keep working.
  channels: z
    .object({ push: z.boolean(), sms: z.boolean(), whatsapp: z.boolean(), email: z.boolean() })
    .optional(),
});

/** Which preference switch controls each patient reminder type. */
const TYPE_TO_SWITCH = {
  [REMINDER_TYPES.VISIT_DAY_BEFORE]: "visitReminders",
  [REMINDER_TYPES.VISIT_MORNING]: "visitReminders",
  [REMINDER_TYPES.DOSE]: "doseReminders",
  [REMINDER_TYPES.REFILL]: "refillReminders",
  [REMINDER_TYPES.EXPIRY]: "expiryReminders",
  [REMINDER_TYPES.MISSED_VISIT_PATIENT]: "missedVisitReminders",
  [REMINDER_TYPES.HEALTH_CHECK]: "healthCheckReminders",
  [REMINDER_TYPES.BIRTHDAY]: "greetings",
  [REMINDER_TYPES.YEARLY_CHECKUP]: "yearlyCheckup",
  [REMINDER_TYPES.VISIT_FEEDBACK]: "recordUpdates",
};

async function load(patientRef) {
  const stored = await ReminderPreference.findOne({ patientRef }).lean();
  return {
    ...DEFAULT_REMINDER_PREFERENCE,
    ...(stored || {}),
    slotTimes: { ...DEFAULT_REMINDER_PREFERENCE.slotTimes, ...(stored?.slotTimes || {}) },
    channels: { ...DEFAULT_REMINDER_PREFERENCE.channels, ...(stored?.channels || {}) },
  };
}

const isPlaceholderEmail = (email = "") => !email || email.endsWith("@patient.rhms.local");

/** Where we can reach the patient, and which channels the clinic has set up. */
async function loadContact(patientRef, userId) {
  const [patient, user, devices] = await Promise.all([
    Patient.findById(patientRef, "phone email").lean(),
    User.findById(userId, "phone email").lean(),
    PushSubscription.countDocuments({ user: userId, activeStatus: true }),
  ]);
  const email = !isPlaceholderEmail(user?.email) ? user.email : patient?.email || "";
  return {
    phone: user?.phone || patient?.phone || "",
    email,
    pushDevices: devices,
    available: {
      push: pushProviderService.getStatus().configured,
      sms: smsProviderService.getStatus().configured,
      whatsapp: whatsappProviderService.getStatus().configured,
      email: emailProviderService.getStatus().configured,
    },
  };
}

function toView(preference, language, contact) {
  return {
    channels: preference.channels,
    contact,
    visitReminders: preference.visitReminders,
    doseReminders: preference.doseReminders,
    refillReminders: preference.refillReminders,
    expiryReminders: preference.expiryReminders,
    missedVisitReminders: preference.missedVisitReminders,
    healthCheckReminders: preference.healthCheckReminders !== false,
    appointmentMessages: preference.appointmentMessages !== false,
    recordUpdates: preference.recordUpdates !== false,
    greetings: preference.greetings !== false,
    yearlyCheckup: preference.yearlyCheckup !== false,
    announcements: preference.announcements !== false,
    smsFallback: preference.smsFallback !== false,
    slotTimes: preference.slotTimes,
    preferredLanguage: language || "en",
  };
}

export const patientReminderService = {
  async getSettings(patientRef, userId) {
    const [preference, notificationPreference, contact] = await Promise.all([
      load(patientRef),
      notificationPreferenceService.getForUser(userId),
      loadContact(patientRef, userId),
    ]);
    return toView(preference, notificationPreference.preferredLanguage, contact);
  },

  async updateSettings(patientRef, userId, body) {
    const input = settingsSchema.parse(body);
    const before = await load(patientRef);
    const { preferredLanguage, channels, ...reminderFields } = input;
    if (channels) reminderFields.channels = channels;

    const saved = await ReminderPreference.findOneAndUpdate(
      { patientRef },
      { $set: { ...reminderFields, updatedBy: userId } },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
    ).lean();
    if (preferredLanguage) {
      await notificationPreferenceService.updateForUser(userId, { preferredLanguage, languageChosenAt: new Date() });
    }
    const language = preferredLanguage || (await notificationPreferenceService.getForUser(userId)).preferredLanguage;

    // New dose times: move upcoming doses (and so their reminders).
    const timesChanged = ["morning", "afternoon", "night"].some((slot) => before.slotTimes[slot] !== saved.slotTimes[slot]);
    const rescheduledDoses = timesChanged ? await regenerateActiveDosesForPatient(patientRef) : 0;

    const view = toView(await load(patientRef), language, await loadContact(patientRef, userId));
    return { ...view, savedAt: saved.updatedAt, rescheduledDoses };
  },

  /**
   * Sends a test reminder right now on every channel the patient picked, so
   * they can check it reaches them. Returns what happened on each channel.
   */
  async sendTest(patientRef, userId) {
    const preference = await load(patientRef);
    const { preferredLanguage } = await notificationPreferenceService.getForUser(userId);
    const chosen = ["push", "sms", "whatsapp", "email"].filter((channel) => preference.channels[channel]);
    const notification = await notificationService.create({
      recipientUser: userId,
      recipientPatient: patientRef,
      category: "follow_up",
      title: translate(preferredLanguage, "reminder.test.title"),
      message: translate(preferredLanguage, "reminder.test.message"),
      channels: ["in_app", ...chosen],
      relatedEntityType: "reminder-test",
      actionUrl: "/settings",
      metadata: { reminderType: "test", channelSource: "reminder-settings" },
    });
    return {
      deliveries: (notification.deliveries || []).map(({ channel, status, failureReason }) => ({
        channel,
        status,
        failureReason: failureReason || "",
      })),
    };
  },

  /** Used by the reminder engine: has the patient turned this reminder type off? */
  async allows(patientRef, reminderType) {
    const key = TYPE_TO_SWITCH[reminderType];
    if (!key) return true;
    const preference = await ReminderPreference.findOne({ patientRef }, key).lean();
    return preference?.[key] !== false;
  },
};
