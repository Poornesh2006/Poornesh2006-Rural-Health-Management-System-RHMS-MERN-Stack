import mongoose from "mongoose";

const notificationTemplateSchema = new mongoose.Schema(
  {
    templateCode: { type: String, required: true },
    category: { type: String, required: true },
    channel: { type: String, enum: ["in_app", "email", "sms", "push", "whatsapp"], required: true },
    language: { type: String, enum: ["en", "ta"], default: "en" },
    subject: { type: String, default: "" },
    body: { type: String, required: true },
    /** Text on the button in emails; empty = no button. */
    buttonLabel: { type: String, default: "" },
    /** ID of the same text registered with the SMS / WhatsApp provider (DLT rules in India). */
    providerTemplateId: { type: String, default: "" },
    variables: [{ type: String }],
    activeStatus: { type: Boolean, default: true },
    version: { type: Number, default: 1 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

notificationTemplateSchema.index(
  { templateCode: 1, channel: 1, language: 1 },
  { unique: true },
);

export const NotificationTemplate = mongoose.model("NotificationTemplate", notificationTemplateSchema);
