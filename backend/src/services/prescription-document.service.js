import { DoctorProfile } from "../models/doctor-profile.model.js";
import { Patient } from "../models/patient.model.js";
import { Prescription } from "../models/prescription.model.js";
import { Visit } from "../models/visit.model.js";
import { pdfService } from "./pdf.service.js";

/** A prescription as a PDF; the number must belong to this patient. */
export async function prescriptionPdf(patientId, prescriptionNumber) {
  const [patient, prescription] = await Promise.all([
    Patient.findOne({ patientId: String(patientId) }).lean(),
    Prescription.findOne({ patientId: String(patientId), prescriptionNumber: String(prescriptionNumber) }).lean(),
  ]);
  if (!patient || !prescription) throw Object.assign(new Error("Prescription not found"), { statusCode: 404 });
  const [visit, doctorProfile] = await Promise.all([
    Visit.findById(prescription.visitRef).lean(),
    prescription.doctorRef ? DoctorProfile.findOne({ user: prescription.doctorRef }).lean() : null,
  ]);
  return { buffer: await pdfService.prescription({ prescription, patient, visit, doctorProfile }), fileName: `${prescription.prescriptionNumber}.pdf` };
}
