import mongoose from "mongoose";
import { softDeletePlugin } from "./plugins/soft-delete.js";
import { DOSE_SLOT_KEYS, FOOD_TIMING, MEDICINE_FORMS } from "../constants/care-plan.js";

/*
 * One medicine the patient must take over a period (a "course").
 * Calendar dates are stored as clinic-local "YYYY-MM-DD" strings so a date
 * never shifts by a day because of time zones. The individual doses are
 * generated into MedicationDose.
 */
const medicationPlanSchema = new mongoose.Schema(
  {
    patientRef: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true, index: true },
    patientId: { type: String, required: true, index: true },
    facilityRef: { type: mongoose.Schema.Types.ObjectId, ref: "Facility", default: null, index: true },
    doctorRef: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    doctorName: { type: String, default: "" },
    visitRef: { type: mongoose.Schema.Types.ObjectId, ref: "Visit", default: null },

    name: { type: String, required: true, trim: true },
    strength: { type: String, default: "", trim: true },
    form: { type: String, enum: MEDICINE_FORMS, default: "tablet" },
    dose: { type: String, required: true, trim: true }, // e.g. "1 tablet", "5 ml"
    slots: [{ type: String, enum: DOSE_SLOT_KEYS }], // morning / afternoon / night
    foodTiming: { type: String, enum: FOOD_TIMING, default: "after_food" },
    instructions: { type: String, default: "", trim: true },

    startDate: { type: String, required: true }, // YYYY-MM-DD
    endDate: { type: String, required: true, index: true }, // YYYY-MM-DD (last day to take it)
    expiryDate: { type: String, default: "" }, // YYYY-MM-DD printed on the pack, optional

    status: { type: String, enum: ["active", "completed", "stopped"], default: "active", index: true },
    stopReason: { type: String, default: "", trim: true },
    stoppedAt: { type: Date, default: null },
    version: { type: Number, default: 1 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

medicationPlanSchema.index({ patientRef: 1, status: 1, endDate: -1 });

medicationPlanSchema.plugin(softDeletePlugin);

export const MedicationPlan = mongoose.model("MedicationPlan", medicationPlanSchema);
