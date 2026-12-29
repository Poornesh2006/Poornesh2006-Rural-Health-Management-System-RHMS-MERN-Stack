import mongoose from "mongoose";

/*
 * Message preview: SMS, WhatsApp, email and push messages that were not sent
 * because that channel has no provider key yet. Admins see exactly what a
 * patient would have received. Addresses are stored masked. Rows are removed
 * automatically 30 days after they were written.
 */
export const OUTBOX_RETENTION_SECONDS = 30 * 24 * 60 * 60;

const messageOutboxSchema = new mongoose.Schema(
  {
    channel: { type: String, enum: ["sms", "whatsapp", "email", "push"], required: true },
    provider: { type: String, default: "" },
    addressMasked: { type: String, default: "" },
    title: { type: String, default: "" },
    body: { type: String, default: "" },
  },
  { timestamps: true },
);

messageOutboxSchema.index({ createdAt: 1 }, { expireAfterSeconds: OUTBOX_RETENTION_SECONDS });

export const MessageOutbox = mongoose.model("MessageOutbox", messageOutboxSchema, "message_outbox");
