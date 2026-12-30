import mongoose from "mongoose";
import { softDeletePlugin } from "./plugins/soft-delete.js";

export const REPORT_CATEGORIES = ["lab_result", "scan", "xray", "ecg", "discharge_summary", "referral_letter", "other"];

/*
 * An uploaded report (lab result, scan, ...). The file itself lives in
 * MongoDB GridFS (bucket "patientReports") so it survives server restarts
 * on hosts with temporary disks; this document holds its details.
 */
const patientReportSchema = new mongoose.Schema(
  {
    patientRef: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true, index: true },
    patientId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: REPORT_CATEGORIES, default: "other", index: true },
    /** Date of the test / scan, clinic-local "YYYY-MM-DD". */
    reportDate: { type: String, required: true },
    notes: { type: String, default: "", trim: true, maxlength: 1000 },

    fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
    fileName: { type: String, required: true },
    mimeType: { type: String, enum: ["application/pdf", "image/jpeg", "image/png"], required: true },
    size: { type: Number, required: true },

    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    uploadedByName: { type: String, default: "" },
    uploadedByRole: { type: String, default: "" },
  },
  { timestamps: true },
);

patientReportSchema.index({ patientRef: 1, reportDate: -1 });

patientReportSchema.plugin(softDeletePlugin);

export const PatientReport = mongoose.model("PatientReport", patientReportSchema);
