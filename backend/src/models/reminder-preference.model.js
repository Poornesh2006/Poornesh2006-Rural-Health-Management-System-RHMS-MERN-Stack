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
    /** Extra ways to reach the patient. In-app (the bell) is always on. */
    channels: {
      push: { type: Boolean, default: true }, // only devices where they tapped "Turn on"
      sms: { type: Boolean, default: false },
      whatsapp: { type: Boolean, default: false },
      email: { type: Boolean, default: false },
    },
    slotTimes: {
      morning: { type: String, default: DOSE_SLOTS.morning },
      afternoon: { type: String, default: DOSE_SLOTS.afternoon },
      night: { type: String, default: DOSE_SLOTS.night },
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

export const ReminderPreference = mongoose.model("ReminderPreference", reminderPreferenceSchema);

export const DEFAULT_REMINDER_PREFERENCE = {
  visitReminders: true,
  doseReminders: true,
  refillReminders: true,
  expiryReminders: true,
  missedVisitReminders: true,
  healthCheckReminders: true,
  channels: { push: true, sms: false, whatsapp: false, email: false },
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
