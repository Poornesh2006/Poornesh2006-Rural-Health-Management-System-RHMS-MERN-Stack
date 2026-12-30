import { Patient } from "../models/patient.model.js";
import { Visit } from "../models/visit.model.js";
import { Prescription } from "../models/prescription.model.js";
import { LabResult } from "../models/lab-result.model.js";
import { VaccinationRecord } from "../models/vaccination-record.model.js";
import { z } from "zod";
import { auditService } from "../services/audit.service.js";
import { toE164India } from "../services/channels/outbox.js";
import { apiResponse } from "../utils/api-response.js";

/**
 * Loads the patient this request is about: the signed-in patient, or, for a
 * family manager who switched member, the member that the patient-context
 * check already verified (see middlewares/patient-context.js). 404 if missing.
 */
export async function loadOwnPatient(request) {
  const patientRef = request.patientContext?.patientRef || request.user?.patientRef;
  const patient = patientRef ? await Patient.findOne({ _id: patientRef, deletedAt: null }).lean() : null;
  if (!patient) {
    const error = new Error("Your patient record could not be found. Please contact the clinic.");
    error.statusCode = 404;
    throw error;
  }
  return patient;
}

/** Fields a patient may see about themselves (no internal / audit fields). */
function toPatientView(patient) {
  return {
    patientId: patient.patientId,
    fullName: patient.fullName,
    firstName: patient.firstName,
    firstNameTa: patient.firstNameTa || "",
    gender: patient.gender,
    dateOfBirth: patient.dateOfBirth,
    age: patient.age,
    phone: patient.phone,
    email: patient.email,
    bloodGroup: patient.bloodGroup,
    address: patient.address,
    emergencyContact: patient.emergencyContact,
    emergencyContactName: patient.emergencyContactName || "",
    emergencyContactRelation: patient.emergencyContactRelation || "",
    qrCodeValue: patient.qrCodeValue, // the patient's own check-in card
    medicalFlags: patient.medicalFlags,
    vitals: patient.vitals,
  };
}

const contactSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address").optional().or(z.literal("")),
  emergencyContactName: z.string().trim().max(120).optional(),
  emergencyContactRelation: z.string().trim().max(40).optional(),
  emergencyContact: z.string().trim().refine((value) => !value || toE164India(value), "Enter a 10-digit mobile number").optional(),
});

/** Details patients keep up to date themselves; everything else is changed at the clinic. */
export async function updateOwnContact(patient, body, actor) {
  const input = contactSchema.parse(body || {});
  const updated = await Patient.findOneAndUpdate({ _id: patient._id }, { $set: { ...input, updatedBy: actor.sub } }, { returnDocument: "after" }).lean();
  await auditService.record({ actor, action: "patient_contact_updated", resourceType: "patient", resourceId: patient.patientId, metadata: { fields: Object.keys(input) } });
  return toPatientView(updated);
}

export async function getMyProfile(request, response, next) {
  try {
    const patient = await loadOwnPatient(request);
    response.json(apiResponse("Your profile", toPatientView(patient)));
  } catch (error) {
    next(error);
  }
}

/**
 * The patient's own health record, read-only: visits, prescriptions,
 * verified lab results and vaccinations. Only patient-facing fields are
 * returned (no staff notes, technician notes or internal ids).
 */
export async function getMyHealthRecord(request, response, next) {
  try {
    const patient = await loadOwnPatient(request);
    const { patientId } = patient;
    const [visits, prescriptions, labResults, vaccinations] = await Promise.all([
      Visit.find({ patientId, visitStatus: { $ne: "draft" } }).sort({ visitDate: -1 }).limit(100).lean(),
      Prescription.find({ patientId }).sort({ issuedAt: -1 }).limit(100).lean(),
      LabResult.find({ patientId, verifiedAt: { $ne: null } }).sort({ verifiedAt: -1 }).limit(100).lean(),
      VaccinationRecord.find({ patientId }).populate("vaccineRef", "vaccineName").sort({ administeredDate: -1 }).limit(100).lean(),
    ]);

    response.json(
      apiResponse("Your health record", {
        patient: toPatientView(patient),
        visits: visits.map((visit) => ({
          visitId: visit.visitId,
          visitDate: visit.visitDate,
          doctorName: visit.doctorName,
          complaint: visit.complaint,
          diagnosis: visit.diagnosis || visit.provisionalDiagnosis,
          advice: visit.advice,
          vitals: visit.vitals,
          followUpDate: visit.followUpDate,
          visitStatus: visit.visitStatus,
        })),
        prescriptions: prescriptions.map((prescription) => ({
          prescriptionNumber: prescription.prescriptionNumber,
          doctorName: prescription.doctorName,
          issuedAt: prescription.issuedAt,
          status: prescription.status,
          items: (prescription.items || []).map((item) => ({
            name: item.name,
            strength: item.strength,
            dose: item.dose,
            frequency: item.frequency,
            duration: item.duration,
            instructions: item.instructions,
          })),
        })),
        labResults: labResults.map((result) => ({
          testName: result.testName,
          updatedAt: result.verifiedAt || result.updatedAt,
          criticalFlag: result.criticalFlag,
          interpretation: result.interpretation,
          reviewNote: result.reviewNote,
          parameters: (result.parameters || []).map(({ name, value, unit, referenceRange, flag }) => ({ name, value, unit, referenceRange, flag })),
        })),
        vaccinations: vaccinations.map((record) => ({
          vaccineName: record.vaccineRef?.vaccineName || "Vaccine",
          doseNumber: record.doseNumber,
          administeredDate: record.administeredDate,
          nextDoseDate: record.nextDoseDate || null,
          certificateNumber: record.certificateNumber,
        })),
      }),
    );
  } catch (error) {
    next(error);
  }
}
