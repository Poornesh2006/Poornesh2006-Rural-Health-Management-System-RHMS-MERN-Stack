import mongoose from "mongoose";
import { softDeletePlugin } from "./plugins/soft-delete.js";

/*
 * The follow-up visit a doctor asks the patient to come back for.
 * A patient has at most one "scheduled" next visit at a time; changing it
 * updates the same record and bumps `version` so stale reminders are skipped.
 */
const nextVisitSchema = new mongoose.Schema(
  {
    patientRef: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true, index: true },
    patientId: { type: String, required: true, index: true },
    facilityRef: { type: mongoose.Schema.Types.ObjectId, ref: "Facility", default: null, index: true },
    doctorRef: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    doctorName: { type: String, default: "" },
    scheduledAt: { type: Date, required: true, index: true },
    reason: { type: String, default: "", trim: true },
    notes: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["scheduled", "completed", "missed", "cancelled"],
      default: "scheduled",
      index: true,
    },
    cancelReason: { type: String, default: "", trim: true },
    cancelledAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    missedAt: { type: Date, default: null },
    /** Earlier dates when the visit was moved, newest last. */
    rescheduleHistory: [{ from: Date, to: Date, changedAt: Date, changedByName: String, _id: false }],
    version: { type: Number, default: 1 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

nextVisitSchema.index({ patientRef: 1, status: 1, scheduledAt: -1 });

nextVisitSchema.plugin(softDeletePlugin);

export const NextVisit = mongoose.model("NextVisit", nextVisitSchema);
