import mongoose from "mongoose";

/*
 * One-time codes for sign-in, sign-up and password reset. Only a keyed hash
 * of the code is stored. Rows remove themselves an hour after they expire.
 */
const otpCodeSchema = new mongoose.Schema(
  {
    purpose: { type: String, enum: ["login", "reset", "signup"], required: true },
    /** Hash of the phone number, email or patient ID that was typed in. */
    identifierHash: { type: String, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    codeHash: { type: String, required: true },
    /** How it was sent: decides whether a phone number counts as proven. */
    channel: { type: String, enum: ["sms", "email"], default: "sms" },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

otpCodeSchema.index({ identifierHash: 1, purpose: 1, createdAt: -1 });
otpCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });

export const OtpCode = mongoose.model("OtpCode", otpCodeSchema, "otp_codes");
