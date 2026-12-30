import mongoose from "mongoose";
import { softDeletePlugin } from "./plugins/soft-delete.js";
import { HEALTH_METRICS, READING_STATUSES, SUGAR_CONTEXTS } from "../constants/health.js";

/*
 * One home or clinic health reading (BP, sugar, weight, temperature, pulse).
 * BP keeps two numbers (systolic/diastolic); every other kind keeps `value`.
 * `status` is worked out by the server from constants/health.js when saved,
 * so the doctor's list can show out-of-range readings first.
 */
const healthReadingSchema = new mongoose.Schema(
  {
    patientRef: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
    patientId: { type: String, required: true, index: true },
    metric: { type: String, enum: HEALTH_METRICS, required: true },

    systolic: { type: Number, default: null },
    diastolic: { type: Number, default: null },
    value: { type: Number, default: null },
    /** Sugar only: before food, after a meal, or any time. */
    context: { type: String, enum: [...SUGAR_CONTEXTS, null], default: null },
    unit: { type: String, required: true },

    takenAt: { type: Date, required: true },
    note: { type: String, default: "", trim: true, maxlength: 300 },
    status: { type: String, enum: READING_STATUSES, default: "normal" },

    enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    enteredByName: { type: String, default: "" },
    /** "patient", "family" (a family manager) or "staff" (taken at the clinic). */
    source: { type: String, enum: ["patient", "family", "staff"], default: "patient" },
  },
  { timestamps: true },
);

healthReadingSchema.index({ patientRef: 1, metric: 1, takenAt: -1 });
healthReadingSchema.index({ patientRef: 1, takenAt: -1 });

healthReadingSchema.plugin(softDeletePlugin);

export const HealthReading = mongoose.model("HealthReading", healthReadingSchema);
