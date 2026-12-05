import mongoose from "mongoose";
import { DOSE_SLOT_KEYS } from "../constants/care-plan.js";

/*
 * A single dose: "Metformin, morning, 10 Dec at 08:00".
 * Generated from a MedicationPlan; regenerated (future, untaken doses only)
 * when the doctor edits or stops the plan. Past doses are kept as history.
 */
const medicationDoseSchema = new mongoose.Schema(
  {
    medicationRef: { type: mongoose.Schema.Types.ObjectId, ref: "MedicationPlan", required: true },
    patientRef: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
    date: { type: String, required: true }, // clinic-local YYYY-MM-DD
    slot: { type: String, enum: DOSE_SLOT_KEYS, required: true },
    scheduledFor: { type: Date, required: true },
    status: {
      type: String,
      enum: ["pending", "taken", "missed", "skipped", "cancelled"],
      default: "pending",
    },
    takenAt: { type: Date, default: null },
    /** Set once when the dose reminder is queued (the scheduler's claim). */
    remindedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// One dose per medicine per moment; also the lookup used when regenerating.
medicationDoseSchema.index({ medicationRef: 1, scheduledFor: 1 }, { unique: true });
// "What does this patient take today?" and the reminder scheduler (Part 1B).
medicationDoseSchema.index({ patientRef: 1, date: 1 });
medicationDoseSchema.index({ status: 1, scheduledFor: 1 });

export const MedicationDose = mongoose.model("MedicationDose", medicationDoseSchema);
