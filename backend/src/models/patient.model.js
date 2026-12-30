import mongoose from "mongoose";
import { DEFAULT_LANGUAGE, LANGUAGE_CODES } from "../constants/languages.js";
import { personNamePlugin } from "./plugins/person-name.js";
import { softDeletePlugin } from "./plugins/soft-delete.js";

const patientSchema = new mongoose.Schema(
  {
    patientId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    qrCodeValue: { type: String, required: true },
    photoUrl: { type: String, default: "" },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true, index: true },
    dateOfBirth: {
      type: Date,
    },
    age: { type: Number, default: null },
    gender: {
      type: String,
      enum: ["male", "female", "other"],
      required: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    aadhaarNumber: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    bloodGroup: {
      type: String,
      trim: true,
    },
    email: { type: String, trim: true, lowercase: true, default: "" },
    address: {
      village: { type: String, default: "", index: true },
      district: { type: String, default: "" },
      state: { type: String, default: "" },
      pinCode: { type: String, default: "" },
    },
    guardianName: { type: String, default: "" },
    /** Who to call in an emergency: phone, name and how they are related. */
    emergencyContact: { type: String, default: "" },
    emergencyContactName: { type: String, default: "", trim: true },
    emergencyContactRelation: { type: String, default: "", trim: true },
    /** Language for messages when the patient has no app login. */
    preferredLanguage: { type: String, enum: LANGUAGE_CODES, default: DEFAULT_LANGUAGE },
    occupation: { type: String, default: "" },
    insurance: { type: String, default: "" },
    disability: { type: String, default: "" },
    medicalFlags: {
      medicalHistory: [{ type: String }],
      allergies: [{ type: String }],
      chronicDiseases: [{ type: String }],
      currentMedications: [{ type: String }],
    },
    vitals: {
      heightCm: { type: Number, default: null },
      weightKg: { type: Number, default: null },
      bmi: { type: Number, default: null },
    },
    documents: [{ label: String, url: String, fileType: String }],
    organizationRef: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", default: null, index: true },
    facilityRef: { type: mongoose.Schema.Types.ObjectId, ref: "Facility", default: null, index: true },
    homeFacilityRef: { type: mongoose.Schema.Types.ObjectId, ref: "Facility", default: null, index: true },
    status: {
      type: String,
      default: "active",
      enum: ["active", "archived", "inactive"],
    },
    /** "family" = added by a family manager, "self" = signed up in the app; staff confirm details at the first visit. */
    registeredBy: { type: String, enum: ["clinic", "family", "self"], default: "clinic" },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    archivedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  },
);

// Archiving a patient = soft delete: hidden everywhere, nothing erased.
patientSchema.plugin(softDeletePlugin);
// firstName + lastName (initial or family name) -> fullName "R. Selvi"; the same in Tamil when known.
patientSchema.plugin(personNamePlugin);
patientSchema.index({ phone: 1, deletedAt: 1 });
patientSchema.index({ createdAt: -1, deletedAt: 1 });
patientSchema.index({ facilityRef: 1, createdAt: -1, deletedAt: 1 });
patientSchema.index({ fullName: "text", patientId: "text", phone: "text", aadhaarNumber: "text", "address.village": "text" });

export const Patient = mongoose.model("Patient", patientSchema);
