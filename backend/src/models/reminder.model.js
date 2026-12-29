import mongoose from "mongoose";
import { REMINDER_TYPES } from "../constants/reminders.js";

/*
 * The reminder log / outbox. Each reminder that becomes due is written here
 * exactly once (unique `dedupeKey`), then delivered by the scheduler, which
 * claims it atomically so two server instances never send it twice.
 */
const reminderSchema = new mongoose.Schema(
  {
    type: { type: String, enum: Object.values(REMINDER_TYPES), required: true, index: true },
    dedupeKey: { type: String, required: true, unique: true },
    patientRef: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true, index: true },
    patientId: { type: String, default: "", index: true },
    patientName: { type: String, default: "" },
    /** Who receives it: "patient" (their app login) or a staff user (e.g. the doctor). */
    audience: { type: String, enum: ["patient", "staff"], default: "patient" },
    recipientUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    sourceType: { type: String, enum: ["next_visit", "appointment", "medication", "dose", "health_plan", "patient", "visit"], required: true },
    sourceRef: { type: mongoose.Schema.Types.ObjectId, required: true },
    /** Version of the visit/medicine when planned; a changed source makes this stale. */
    sourceVersion: { type: Number, default: 1 },
    /** Small snapshot used to write the message (names, times). */
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },

    dueAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ["pending", "processing", "sent", "skipped", "failed"],
      default: "pending",
      index: true,
    },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: null },
    lockedUntil: { type: Date, default: null },
    lastError: { type: String, default: "" },
    skipReason: { type: String, default: "" },
    channels: [{ type: String }],
    /** Result per channel, e.g. [{ channel: "sms", status: "sent" }]. */
    // recipient: "patient", or "family:<name>" for a family manager copy.
    deliveries: [{ channel: String, status: String, failureReason: String, recipient: { type: String, default: "patient" }, messageId: { type: String, default: "" }, _id: false }],
    notificationRef: { type: mongoose.Schema.Types.ObjectId, ref: "Notification", default: null },
    sentAt: { type: Date, default: null },
    /** True if created by an admin's test "time travel" run. */
    simulated: { type: Boolean, default: false },
  },
  { timestamps: true },
);

reminderSchema.index({ status: 1, nextAttemptAt: 1 });
reminderSchema.index({ createdAt: -1 });

export const Reminder = mongoose.model("Reminder", reminderSchema);
