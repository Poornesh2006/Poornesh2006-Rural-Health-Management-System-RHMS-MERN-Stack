import mongoose from "mongoose";

/*
 * Request counters for rate limits (sign-in, password reset, booking).
 * Kept in the database so limits survive restarts and are shared by every
 * server. Each row is one key in one time window and is removed
 * automatically when the window ends.
 */
const rateLimitHitSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    windowStart: { type: Date, required: true },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

rateLimitHitSchema.index({ key: 1, windowStart: 1 }, { unique: true });
rateLimitHitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimitHit = mongoose.model("RateLimitHit", rateLimitHitSchema, "rate_limit_hits");
