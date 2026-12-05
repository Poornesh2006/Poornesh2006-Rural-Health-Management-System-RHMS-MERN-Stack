import mongoose from "mongoose";
import { HEALTH_METRICS, SUGAR_CONTEXTS, TRACKING_FREQUENCIES } from "../constants/health.js";

/*
 * What the doctor asked the patient to check at home, e.g.
 *   BP   - daily at 08:00 and 20:00
 *   Sugar (fasting) - weekly on Monday at 07:30
 * The reminder engine sends a "time to check" reminder at each time.
 * One plan per patient; `version` goes up on every change so reminders
 * planned for an older plan are skipped.
 */
const trackingItemSchema = new mongoose.Schema(
  {
    metric: { type: String, enum: HEALTH_METRICS, required: true },
    frequency: { type: String, enum: TRACKING_FREQUENCIES, default: "daily" },
    /** Weekly only: 1 = Monday ... 7 = Sunday (ISO weekday). */
    weekday: { type: Number, min: 1, max: 7, default: null },
    /** Clinic-local times "HH:mm". */
    times: [{ type: String }],
    context: { type: String, enum: [...SUGAR_CONTEXTS, null], default: null },
  },
  { _id: false },
);

const healthTrackingPlanSchema = new mongoose.Schema(
  {
    patientRef: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true, unique: true },
    patientId: { type: String, required: true, index: true },
    items: { type: [trackingItemSchema], default: [] },
    /** Doctor's note to the patient, shown as written. */
    note: { type: String, default: "", trim: true, maxlength: 300 },
    status: { type: String, enum: ["active", "stopped"], default: "active", index: true },
    version: { type: Number, default: 1 },
    setBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    setByName: { type: String, default: "" },
  },
  { timestamps: true },
);

export const HealthTrackingPlan = mongoose.model("HealthTrackingPlan", healthTrackingPlanSchema);
