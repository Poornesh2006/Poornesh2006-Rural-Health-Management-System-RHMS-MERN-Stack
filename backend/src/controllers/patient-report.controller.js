import { loadOwnPatient } from "./me.controller.js";
import { patientReportService } from "../services/patient-report.service.js";
import { apiResponse } from "../utils/api-response.js";

const handle = (message, run, status = 200) => async (request, response, next) => {
  try {
    response.status(status).json(apiResponse(message, await run(request)));
  } catch (error) {
    next(error);
  }
};

// Staff (patient record pages)
export const listPatientReports = handle("Reports", (request) =>
  patientReportService.listForStaff(request.params.patientId, request.user, request.query),
);
export const uploadPatientReport = handle(
  "Report uploaded",
  (request) => patientReportService.upload(request.params.patientId, request.user, request.body, request.file),
  201,
);
export const deletePatientReport = handle("Report deleted", (request) =>
  patientReportService.remove(request.params.patientId, request.params.reportId, request.user),
);
export async function getPatientReportFile(request, response, next) {
  try {
    const report = await patientReportService.openForStaff(request.params.patientId, request.params.reportId);
    patientReportService.stream(report, response, { download: request.query.download === "1" });
  } catch (error) {
    next(error);
  }
}

// Patient app (own reports only; the patient comes from the login, never the URL)
export const listMyReports = handle("Your reports", async (request) => {
  const patient = await loadOwnPatient(request);
  return patientReportService.list(patient._id, request.user, request.query);
});
export async function getMyReportFile(request, response, next) {
  try {
    const patient = await loadOwnPatient(request);
    const report = await patientReportService.openForPatient(patient._id, request.params.reportId);
    patientReportService.stream(report, response, { download: request.query.download === "1" });
  } catch (error) {
    next(error);
  }
}
