import mongoose from "mongoose";

/*
 * Phone numbers and email addresses the clinic must never message (wrong
 * numbers, people who asked us to stop, numbers that are not real). Checked
 * by the message queue just before anything is handed to a provider.
 */
const contactBlockSchema = new mongoose.Schema(
  {
    /** "+919876543210" or a lower-case email address. */
    address: { type: String, required: true, trim: true, lowercase: true },
    reason: { type: String, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

contactBlockSchema.index({ address: 1 }, { unique: true });

export const ContactBlock = mongoose.model("ContactBlock", contactBlockSchema, "contact_blocks");
