import mongoose from "mongoose";
import { MESSAGE_CHANNELS, MESSAGE_STATUSES } from "../constants/messages.js";

/*
 * Every email, SMS, WhatsApp and push message, and the queue they are sent
 * from: the worker claims rows with status "queued" whose time has come.
 * Kept in MongoDB so nothing is lost when the server restarts.
 */
const messageLogSchema = new mongoose.Schema(
  {
    channel: { type: String, enum: MESSAGE_CHANNELS, required: true },
    templateCode: { type: String, default: "" },
    category: { type: String, default: "system" },
    language: { type: String, default: "en" },

    recipientName: { type: String, default: "" },
    /** Phone number or email address the message goes to. */
    address: { type: String, default: "" },
    patientRef: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", default: null },
    userRef: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    subject: { type: String, default: "" },
    body: { type: String, default: "" },
    buttonLabel: { type: String, default: "" },
    buttonUrl: { type: String, default: "" },
    optOutUrl: { type: String, default: "" },
    /** Values used in the text; providers with registered templates need them one by one. */
    variables: { type: mongoose.Schema.Types.Mixed, default: {} },
    providerTemplateId: { type: String, default: "" },

    status: { type: String, enum: MESSAGE_STATUSES, default: "queued" },
    attempts: { type: Number, default: 0 },
    /** When the worker may next try; also used for scheduling and quiet hours. */
    nextAttemptAt: { type: Date, default: null },
    /** Pointless after this moment (e.g. a dose reminder). */
    expiresAt: { type: Date, default: null },
    lockedUntil: { type: Date, default: null },
    /** Sent day or night (sign-in codes only). */
    urgent: { type: Boolean, default: false },

    provider: { type: String, default: "" },
    providerMessageId: { type: String, default: "" },
    sentAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    failedAt: { type: Date, default: null },
    error: { type: String, default: "" },

    /** Number to try by SMS if this email fails. */
    fallbackPhone: { type: String, default: "" },
    fallbackOf: { type: mongoose.Schema.Types.ObjectId, ref: "MessageLog", default: null },
    resendOf: { type: mongoose.Schema.Types.ObjectId, ref: "MessageLog", default: null },
    notificationRef: { type: mongoose.Schema.Types.ObjectId, ref: "Notification", default: null },
    reminderRef: { type: mongoose.Schema.Types.ObjectId, ref: "Reminder", default: null },
    campaignRef: { type: mongoose.Schema.Types.ObjectId, ref: "MessageCampaign", default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    /** Stops the same message being queued twice. */
    dedupeKey: { type: String, default: undefined },
  },
  { timestamps: true },
);

messageLogSchema.index({ status: 1, nextAttemptAt: 1 });
messageLogSchema.index({ createdAt: -1 });
messageLogSchema.index({ channel: 1, status: 1, createdAt: -1 });
messageLogSchema.index({ patientRef: 1, createdAt: -1 });
messageLogSchema.index({ campaignRef: 1, status: 1 });
messageLogSchema.index({ providerMessageId: 1 });
messageLogSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

export const MessageLog = mongoose.model("MessageLog", messageLogSchema, "message_logs");
