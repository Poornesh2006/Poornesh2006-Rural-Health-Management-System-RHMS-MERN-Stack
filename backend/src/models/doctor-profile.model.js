import mongoose from "mongoose";
import { softDeletePlugin } from "./plugins/soft-delete.js";

/*
 * A doctor's professional details, one row per doctor account (users.role =
 * "doctor"). Working hours and slots stay on doctor_schedules.
 */
const doctorProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    registrationNumber: { type: String, trim: true, default: "" }, // medical council registration
    qualification: { type: String, trim: true, default: "" }, // e.g. "MBBS, MD (General Medicine)"
    specialization: { type: String, trim: true, default: "" },
    languages: { type: [String], default: [] }, // languages spoken with patients
    experienceYears: { type: Number, min: 0, max: 60, default: null },
    bio: { type: String, trim: true, maxlength: 600, default: "" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

doctorProfileSchema.plugin(softDeletePlugin);

export const DoctorProfile = mongoose.model("DoctorProfile", doctorProfileSchema, "doctor_profiles");
