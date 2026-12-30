import { z } from "zod";
import { Patient } from "../models/patient.model.js";
import { Visit } from "../models/visit.model.js";
import { escapeRegex } from "../utils/security.js";
import { patientRepository } from "../repositories/patient.repository.js";
import { visitRepository } from "../repositories/visit.repository.js";
import { createVisitSchema } from "../validators/visit.validator.js";
import { calculateBmi } from "../utils/health-metrics.js";
import { generateVisitId } from "../utils/id-generator.js";

export const visitService = {
  async createVisit(payload, actor) {
    const parsedPayload = createVisitSchema.parse(payload);
    const patient = await patientRepository.findDocumentByPatientId(parsedPayload.patientId);

    if (!patient) {
      const error = new Error("Patient not found");
      error.statusCode = 404;
      throw error;
    }

    const heightCm = parsedPayload.vitals?.heightCm;
    const weightKg = parsedPayload.vitals?.weightKg;

    return visitRepository.create({
      ...parsedPayload,
      visitId: await generateVisitId(),
      patientRef: patient._id,
      createdBy: actor?.sub || null,
      vitals: {
        ...parsedPayload.vitals,
        bmi: calculateBmi(heightCm, weightKg),
      },
    });
  },

  async listPatientVisits(patientId) {
    return visitRepository.findByPatientId(patientId);
  },

  /**
   * Visit history across all patients, newest first. Search matches the
   * visit ID, diagnosis, complaint, or the patient's name / ID / phone.
   */
  async listVisits(query) {
    const filters = listVisitsSchema.parse(query);
    const match = {};
    if (filters.doctorId) match.doctorRef = filters.doctorId;
    if (filters.from || filters.to) {
      match.visitDate = {
        ...(filters.from ? { $gte: new Date(`${filters.from}T00:00:00.000+05:30`) } : {}),
        ...(filters.to ? { $lte: new Date(`${filters.to}T23:59:59.999+05:30`) } : {}),
      };
    }
    if (filters.search) {
      const pattern = new RegExp(escapeRegex(filters.search), "i");
      const patients = await Patient.find({ deletedAt: null, $or: [{ fullName: pattern }, { patientId: pattern }, { phone: pattern }] })
        .select("_id")
        .limit(200)
        .lean();
      match.$or = [{ visitId: pattern }, { diagnosis: pattern }, { provisionalDiagnosis: pattern }, { complaint: pattern }, { patientRef: { $in: patients.map((item) => item._id) } }];
    }

    const [items, total] = await Promise.all([
      Visit.find(match)
        .sort({ visitDate: -1 })
        .skip((filters.page - 1) * filters.limit)
        .limit(filters.limit)
        .select("visitId patientId patientRef doctorName complaint diagnosis provisionalDiagnosis vitals visitDate visitStatus followUpDate prescription")
        .lean(),
      Visit.countDocuments(match),
    ]);
    const patients = await Patient.find({ _id: { $in: items.map((item) => item.patientRef) } }).setOptions({ withDeleted: true }).select("fullName age gender address.village").lean();
    const byId = new Map(patients.map((patient) => [String(patient._id), patient]));

    return {
      items: items.map((item) => {
        const patient = byId.get(String(item.patientRef));
        return {
          id: String(item._id),
          visitId: item.visitId,
          patientId: item.patientId,
          patientName: patient?.fullName || "",
          age: patient?.age ?? null,
          gender: patient?.gender || "",
          village: patient?.address?.village || "",
          doctorName: item.doctorName || "",
          complaint: item.complaint || "",
          diagnosis: item.diagnosis || item.provisionalDiagnosis || "",
          bloodPressure: item.vitals?.bloodPressure || "",
          medicineCount: item.prescription?.length || 0,
          visitDate: item.visitDate,
          followUpDate: item.followUpDate || null,
          status: item.visitStatus,
        };
      }),
      pagination: { page: filters.page, limit: filters.limit, total, totalPages: Math.max(1, Math.ceil(total / filters.limit)) },
    };
  },
};

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-05");
const listVisitsSchema = z.object({
  search: z.string().trim().max(80).optional().default(""),
  doctorId: z.string().regex(/^[a-f0-9]{24}$/i).optional().or(z.literal("")).transform((value) => value || undefined),
  from: isoDay.optional().or(z.literal("")).transform((value) => value || undefined),
  to: isoDay.optional().or(z.literal("")).transform((value) => value || undefined),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
