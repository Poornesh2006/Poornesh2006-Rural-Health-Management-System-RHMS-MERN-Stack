import { Appointment } from "../models/appointment.model.js";
import { HealthReading } from "../models/health-reading.model.js";
import { LabResult } from "../models/lab-result.model.js";
import { MedicationPlan } from "../models/medication-plan.model.js";
import { PatientReport } from "../models/patient-report.model.js";
import { Prescription } from "../models/prescription.model.js";
import { VaccinationRecord } from "../models/vaccination-record.model.js";
import { Visit } from "../models/visit.model.js";

/*
 * Everything that happened to one patient, newest first. Each event has a
 * type and plain values; the app builds the sentence in the reader's
 * language. Patients see verified lab results only.
 */
const PER_TYPE = 200;

const appointmentTime = (item) => new Date(`${new Date(item.appointmentDate).toISOString().slice(0, 10)}T${item.startTime || "00:00"}:00+05:30`);

export const timelineService = {
  async forPatient(patient, { forStaff = false } = {}) {
    const byId = { patientId: patient.patientId };
    const byRef = { patientRef: patient._id };
    const [visits, prescriptions, labs, vaccines, appointments, reports, courses, readings] = await Promise.all([
      Visit.find({ ...byId, visitStatus: { $nin: ["draft", "cancelled"] } }).sort({ visitDate: -1 }).limit(PER_TYPE).lean(),
      Prescription.find({ ...byId, status: { $ne: "cancelled" } }).sort({ issuedAt: -1 }).limit(PER_TYPE).lean(),
      LabResult.find({ ...byId, ...(forStaff ? {} : { verifiedAt: { $ne: null } }) }).sort({ updatedAt: -1 }).limit(PER_TYPE).lean(),
      VaccinationRecord.find(byId).populate("vaccineRef", "vaccineName").sort({ administeredDate: -1 }).limit(PER_TYPE).lean(),
      Appointment.find({ ...byId, status: { $in: ["missed", "scheduled", "confirmed"] }, isArchived: { $ne: true } }).sort({ appointmentDate: -1 }).limit(PER_TYPE).lean(),
      PatientReport.find({ ...byRef, deletedAt: null }).sort({ reportDate: -1 }).limit(PER_TYPE).lean(),
      MedicationPlan.find(byRef).sort({ startDate: -1 }).limit(PER_TYPE).lean(),
      HealthReading.find({ ...byRef, status: { $in: ["high", "low", "urgent"] } }).sort({ takenAt: -1 }).limit(PER_TYPE).lean(),
    ]);

    const events = [
      ...visits.map((item) => ({ type: "visit", at: item.visitDate, id: item.visitId, title: item.diagnosis || item.provisionalDiagnosis || item.complaint, detail: item.advice || "", person: item.doctorName })),
      ...prescriptions.map((item) => ({ type: "prescription", at: item.issuedAt, id: item.prescriptionNumber, title: item.items.map((medicine) => [medicine.name, medicine.strength].filter(Boolean).join(" ")).join(", "), person: item.doctorName })),
      ...labs.map((item) => ({ type: "lab", at: item.verifiedAt || item.updatedAt, id: String(item._id), title: item.testName, detail: item.interpretation || "", flag: item.criticalFlag ? "critical" : "" })),
      ...vaccines.map((item) => ({ type: "vaccine", at: item.administeredDate, id: item.certificateNumber, title: item.vaccineRef?.vaccineName || "", number: item.doseNumber })),
      ...appointments.map((item) => ({ type: item.status === "missed" ? "missed" : "upcoming", at: appointmentTime(item), id: item.appointmentNumber, title: item.reason || item.department, person: item.doctorName })),
      ...reports.map((item) => ({ type: "report", at: item.reportDate, id: String(item._id), title: item.title })),
      ...courses.map((item) => ({ type: "course", at: item.startDate, id: String(item._id), title: [item.name, item.strength].filter(Boolean).join(" "), until: item.endDate })),
      ...readings.map((item) => ({ type: "reading", at: item.takenAt, id: String(item._id), metric: item.metric, status: item.status })),
      { type: "registered", at: patient.createdAt, id: patient.patientId, title: "" },
    ];
    return events.filter((event) => event.at).sort((a, b) => new Date(b.at) - new Date(a.at));
  },
};
