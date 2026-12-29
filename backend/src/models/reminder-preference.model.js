import mongoose from "mongoose";
import { DOSE_SLOTS } from "../constants/care-plan.js";

/*
 * A patient's own reminder choices: which kinds of reminders they want and
 * the times of day they take their medicines. Missing document = defaults.
 */
const reminderPreferenceSchema = new mongoose.Schema(
  {
    patientRef: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true, unique: true },
    visitReminders: { type: Boolean, default: true }, // day before + morning of
    doseReminders: { type: Boolean, default: true },
    refillReminders: { type: Boolean, default: true },
    expiryReminders: { type: Boolean, default: true },
    missedVisitReminders: { type: Boolean, default: true },
    healthCheckReminders: { type: Boolean, default: true }, // "time to check your BP"
    appointmentMessages: { type: Boolean, default: true }, // booked / moved / cancelled
    recordUpdates: { type: Boolean, default: true }, // new prescription, report or receipt; "how was your visit?"
    greetings: { type: Boolean, default: true }, // birthday wishes
    yearlyCheckup: { type: Boolean, default: true },
    announcements: { type: Boolean, default: true }, // clinic news written by an admin
    /** Extra ways to reach the patient. In-app (the bell) is always on. */
    channels: {
      push: { type: Boolean, default: true }, // only devices where they tapped "Turn on"
      sms: { type: Boolean, default: false },
      whatsapp: { type: Boolean, default: false },
      email: { type: Boolean, default: true }, // used only when an address is on file
    },
    /** Send an SMS when email can't reach them. Off = no SMS at all unless channels.sms is on. */
    smsFallback: { type: Boolean, default: true },
    /** Random code in the "stop messages" link of every email and SMS. */
    optOutToken: { type: String, default: undefined },
    slotTimes: {
      morning: { type: String, default: DOSE_SLOTS.morning },
      afternoon: { type: String, default: DOSE_SLOTS.afternoon },
      night: { type: String, default: DOSE_SLOTS.night },
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

reminderPreferenceSchema.index({ optOutToken: 1 }, { unique: true, sparse: true });

export const ReminderPreference = mongoose.model("ReminderPreference", reminderPreferenceSchema);

export const DEFAULT_REMINDER_PREFERENCE = {
  visitReminders: true,
  doseReminders: true,
  refillReminders: true,
  expiryReminders: true,
  missedVisitReminders: true,
  healthCheckReminders: true,
  appointmentMessages: true,
  recordUpdates: true,
  greetings: true,
  yearlyCheckup: true,
  announcements: true,
  channels: { push: true, sms: false, whatsapp: false, email: true },
  smsFallback: true,
  slotTimes: { ...DOSE_SLOTS },
};

/** Channels a reminder should go out on for this patient ("in_app" always first). */
export async function getReminderChannels(patientRef) {
  const preference = await ReminderPreference.findOne({ patientRef }, "channels").lean();
  const chosen = { ...DEFAULT_REMINDER_PREFERENCE.channels, ...(preference?.channels || {}) };
  return ["in_app", ...["push", "sms", "whatsapp", "email"].filter((channel) => chosen[channel])];
}

/** The patient's dose times, falling back to clinic defaults. */
export async function getSlotTimes(patientRef) {
  const preference = await ReminderPreference.findOne({ patientRef }, "slotTimes").lean();
  return { ...DOSE_SLOTS, ...(preference?.slotTimes || {}) };
}
