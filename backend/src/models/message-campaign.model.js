import mongoose from "mongoose";

/*
 * A message an admin writes to one patient, a group or everyone, now or at a
 * chosen time. The worker sends it out; each person's copy is a MessageLog row.
 */
const messageCampaignSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    /** Tamil wording; when empty, Tamil readers get the English text. */
    titleTa: { type: String, default: "", trim: true },
    messageTa: { type: String, default: "", trim: true },
    channels: [{ type: String, enum: ["in_app", "email", "sms", "whatsapp"] }],
    audience: {
      type: { type: String, enum: ["patient", "condition", "village", "everyone"], required: true },
      /** Patient ID, condition or village name; empty for everyone. */
      value: { type: String, default: "" },
    },
    scheduledFor: { type: Date, required: true },
    status: { type: String, enum: ["scheduled", "sending", "sent", "cancelled"], default: "scheduled" },
    lockedUntil: { type: Date, default: null },
    recipientCount: { type: Number, default: 0 },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true },
);

messageCampaignSchema.index({ status: 1, scheduledFor: 1 });
messageCampaignSchema.index({ createdAt: -1 });

export const MessageCampaign = mongoose.model("MessageCampaign", messageCampaignSchema, "message_campaigns");
