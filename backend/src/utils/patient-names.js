import { Patient } from "../models/patient.model.js";

/** Adds `patientName` to rows that only carry a `patientId`, in one query. */
export async function withPatientNames(rows) {
  const ids = [...new Set(rows.map((row) => row.patientId).filter(Boolean))];
  if (!ids.length) return rows;
  const patients = await Patient.find({ patientId: { $in: ids } }).select("patientId fullName").lean();
  const names = new Map(patients.map((patient) => [patient.patientId, patient.fullName]));
  return rows.map((row) => ({ ...row, patientName: names.get(row.patientId) || "" }));
}
