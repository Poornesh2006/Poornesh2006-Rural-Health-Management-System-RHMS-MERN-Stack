import { MedicationPlan } from "../models/medication-plan.model.js";
import { patientRepository } from "../repositories/patient.repository.js";
import { laboratoryRepository } from "../repositories/laboratory.repository.js";
import { pharmacyRepository } from "../repositories/pharmacy.repository.js";
import { vaccinationRepository } from "../repositories/vaccination.repository.js";
import { Visit } from "../models/visit.model.js";
import { createPatientSchema, updatePatientSchema } from "../validators/patient.validator.js";
import { calculateAge, calculateBmi } from "../utils/health-metrics.js";
import { generatePatientId } from "../utils/id-generator.js";
import { randomUUID } from "crypto";
import { NextVisit } from "../models/next-visit.model.js";
import { Patient } from "../models/patient.model.js";
import { User } from "../models/user.model.js";
import { escapeRegex } from "../utils/security.js";
import { appointmentService } from "./appointment.service.js";
import { normalizePhone } from "./auth.service.js";
import { tenantService } from "./tenant.service.js";
import { timelineService } from "./timeline.service.js";

const notFound = () => Object.assign(new Error("Patient not found"), { statusCode: 404 });

/** The patient signs in with this phone number, so the login follows the record. */
async function syncLogin(before, patient) {
  const user = await User.findOne({ role: "patient", patientRef: patient._id });
  if (!user) return;
  const phone = normalizePhone(patient.phone);
  if (phone && phone !== normalizePhone(before.phone) && phone !== user.phone) {
    if (await User.exists({ role: "patient", phone, _id: { $ne: user._id } })) {
      throw Object.assign(new Error("Another patient already signs in with this number"), { statusCode: 409, errors: [{ field: "phone", message: "Another patient already signs in with this number" }] });
    }
    user.phone = phone;
  }
  user.fullName = patient.fullName;
  await user.save();
}

export const patientService = {
  async listPatients(query, tenant) {
    const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 10));
    // "Has active medicines" = has a running medicine course in their care plan.
    const activeRefs =
      query.hasActiveMedicines === "true" || query.hasActiveMedicines === "false"
        ? await MedicationPlan.distinct("patientRef", { status: "active" })
        : null;
    const result = await patientRepository.findAll({
      ageGroup: query.ageGroup,
      patientRefsIn: query.hasActiveMedicines === "true" ? activeRefs : undefined,
      patientRefsNotIn: query.hasActiveMedicines === "false" ? activeRefs : undefined,
      search: query.search || "",
      status: query.status,
      gender: query.gender,
      village: query.village,
      bloodGroup: query.bloodGroup,
      page,
      limit,
      tenant,
      sortBy: ["createdAt", "fullName", "updatedAt", "patientId"].includes(query.sortBy) ? query.sortBy : "createdAt",
      sortOrder: query.sortOrder === "asc" ? "asc" : "desc",
    });

    const onMedicines = new Set(
      (await MedicationPlan.distinct("patientRef", { status: "active", patientRef: { $in: result.items.map((item) => item._id) } })).map(String),
    );

    return {
      items: result.items.map((item) => ({ ...item, hasActiveMedicines: onMedicines.has(String(item._id)) })),
      pagination: {
        page,
        limit,
        total: result.total,
      },
    };
  },

  async createPatient(payload, actor, tenant) {
    const parsedPayload = createPatientSchema.parse(payload);
    const patientId = await generatePatientId();
    const fullName = `${parsedPayload.firstName} ${parsedPayload.lastName}`.trim();
    const heightCm = parsedPayload.vitals?.heightCm;
    const weightKg = parsedPayload.vitals?.weightKg;

    return patientRepository.create({
      ...parsedPayload,
      patientId,
      // This value is intentionally opaque: it has no patient identifier or clinical data.
      qrCodeValue: `rhms-card:${randomUUID()}`,
      fullName,
      age: calculateAge(parsedPayload.dateOfBirth),
      vitals: {
        ...parsedPayload.vitals,
        bmi: calculateBmi(heightCm, weightKg),
      },
      createdBy: actor?.sub || null,
      updatedBy: actor?.sub || null,
      organizationRef: tenant?.organizationId || null,
      facilityRef: tenant?.facilityId || null,
      homeFacilityRef: tenant?.facilityId || null,
    });
  },

  async getPatientById(patientId, tenant) {
    const patient = await patientRepository.findByPatientId(patientId, tenant);

    if (!patient) {
      const error = new Error("Patient not found");
      error.statusCode = 404;
      throw error;
    }

    return patient;
  },

  async updatePatient(patientId, payload, actor, tenant) {
    const parsedPayload = updatePatientSchema.parse(payload);
    const patient = await patientRepository.findDocumentByPatientId(patientId, tenant);

    if (!patient) {
      const error = new Error("Patient not found");
      error.statusCode = 404;
      throw error;
    }

    const before = { phone: patient.phone };
    const hadDateOfBirth = Boolean(patient.dateOfBirth);
    // Merge with what is recorded, so sending only a height keeps the weight.
    const vitals = { ...patient.toObject().vitals, ...parsedPayload.vitals };
    Object.assign(patient, parsedPayload);

    if (parsedPayload.firstName || parsedPayload.lastName) {
      patient.fullName = `${parsedPayload.firstName || patient.firstName} ${parsedPayload.lastName || patient.lastName}`.trim();
    }

    if (parsedPayload.dateOfBirth) {
      patient.age = calculateAge(parsedPayload.dateOfBirth);
    } else if (parsedPayload.dateOfBirth === "" && hadDateOfBirth) {
      patient.age = null;
    }

    patient.vitals = { ...vitals, bmi: calculateBmi(vitals.heightCm, vitals.weightKg) };
    patient.updatedBy = actor?.sub || null;
    await syncLogin(before, patient);
    await patient.save();
    return patient.toObject();
  },

  async archivePatient(patientId, actor, tenant) {
    const patient = await patientRepository.findByPatientId(patientId, tenant);
    if (!patient) throw notFound();
    const result = await patientRepository.softDelete(patientId, actor?.sub, tenant);

    if (!result.modifiedCount) {
      const error = new Error("Patient not found");
      error.statusCode = 404;
      throw error;
    }

    // Free their bookings, stop reminders and close the app login.
    const reason = "Patient record archived";
    await appointmentService.cancelUpcomingFor(patient._id, reason, actor);
    await NextVisit.updateMany({ patientRef: patient._id, status: "scheduled" }, { $set: { status: "cancelled" } });
    await User.updateOne({ role: "patient", patientRef: patient._id }, { $set: { isActive: false, refreshTokens: [], activeSessions: [] } });
    return { patientId };
  },

  /** Archived patients, newest first (admins). */
  async listArchived(query, tenant) {
    const text = String(query.search || "").trim();
    const search = text ? { $or: [{ fullName: new RegExp(escapeRegex(text), "i") }, { patientId: new RegExp(escapeRegex(text), "i") }] } : {};
    const rows = await Patient.find(tenantService.scopeQuery({ deletedAt: { $ne: null }, ...search }, tenant)).setOptions({ withDeleted: true }).sort({ deletedAt: -1 }).limit(100).lean();
    return rows.map((row) => ({ patientId: row.patientId, fullName: row.fullName, phone: row.phone, village: row.address?.village || "", archivedAt: row.deletedAt }));
  },

  /** Brings a record back. The app login stays off until staff turn it on again. */
  async restorePatient(patientId, actor, tenant) {
    const result = await Patient.updateOne(tenantService.scopeQuery({ patientId: String(patientId), deletedAt: { $ne: null } }, tenant), { $set: { deletedAt: null, deletedBy: null } }, { withDeleted: true });
    if (!result.modifiedCount) throw notFound();
    return { patientId };
  },

  async getTimeline(patientId, tenant) {
    return timelineService.forPatient(await this.getPatientById(patientId, tenant), { forStaff: true });
  },

  async getClinicalProfile(patientId, tenant) {
    const patient = await this.getPatientById(patientId, tenant);
    const [visits, prescriptions, labResults, vaccinations] = await Promise.all([
      Visit.find({ patientId }).sort({ visitDate: -1 }).lean(),
      pharmacyRepository.listPatientPrescriptions(patientId),
      laboratoryRepository.listPatientResults(patientId),
      vaccinationRepository.listPatientVaccinations(patientId),
    ]);

    const timeline = [
      ...visits.map((visit) => ({
        date: visit.visitDate,
        type: "visit",
        title: visit.diagnosis || "Clinical visit",
        note: visit.complaint || visit.notes || "Visit completed",
      })),
      ...prescriptions.map((prescription) => ({
        date: prescription.issuedAt,
        type: "prescription",
        title: `Prescription ${prescription.prescriptionNumber}`,
        note: `Status: ${prescription.status}`,
      })),
      ...labResults.map((result) => ({
        date: result.updatedAt,
        type: "lab_result",
        title: `Lab result ${result.testName}`,
        note: result.criticalFlag ? "Critical result flagged" : "Lab result available",
      })),
      ...vaccinations.map((record) => ({
        date: record.administeredDate,
        type: "vaccination",
        title: `${record.vaccineRef?.vaccineName || "Vaccination"} dose ${record.doseNumber}`,
        note: `Certificate ${record.certificateNumber}`,
      })),
    ].sort((left, right) => new Date(right.date) - new Date(left.date));

    return {
      patient,
      visits,
      prescriptions,
      labResults,
      vaccinations,
      timeline,
    };
  },
};
