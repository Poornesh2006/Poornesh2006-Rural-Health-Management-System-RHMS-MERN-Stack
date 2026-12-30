import { Router } from "express";
import {
  archivePatient,
  createPatient,
  duplicatePatientCheck,
  getPatientClinicalProfile,
  getPatientById,
  listPatients,
  updatePatient,
} from "../../controllers/patient.controller.js";
import {
  createPatientAccount,
  getPatientAccount,
  resetPatientAccountPassword,
  setPatientAccountActive,
} from "../../controllers/patient-account.controller.js";
import {
  addMedication,
  cancelNextVisit,
  getCarePlan,
  setNextVisit,
  stopMedication,
  updateMedication,
} from "../../controllers/care-plan.controller.js";
import {
  deletePatientReport,
  getPatientReportFile,
  listPatientReports,
  uploadPatientReport,
} from "../../controllers/patient-report.controller.js";
import {
  addPatientReading,
  getPatientHealth,
  removePatientReading,
  setHealthPlan,
  stopHealthPlan,
} from "../../controllers/health-tracking.controller.js";
import { reportUpload } from "../../middlewares/report-upload.js";
import { requireAuth, requireRoles, requireStaff } from "../../middlewares/auth.js";
import { decidePatientFamilyLink, listPatientFamily } from "../../controllers/family.controller.js";
import { PATIENT_ACCOUNT_MANAGERS, REPORT_UPLOADERS, ROLES } from "../../constants/roles.js";
import { auditService } from "../../services/audit.service.js";
import { patientService } from "../../services/patient.service.js";
import { prescriptionPdf } from "../../services/prescription-document.service.js";
import { handle, handlePdf } from "../../utils/handle.js";
import { requestLanguage } from "../../utils/i18n.js";
import { CARE_PLAN_EDITORS } from "../../constants/care-plan.js";

export const patientRouter = Router();

patientRouter.use(requireAuth, requireStaff);
patientRouter.get("/", listPatients);
patientRouter.post("/duplicate-check", duplicatePatientCheck);
patientRouter.post("/", createPatient);
patientRouter.get("/archived", requireRoles(ROLES.ADMIN), handle("Archived patients", (request) => patientService.listArchived(request.query, request.tenant)));
patientRouter.post(
  "/:patientId/restore",
  requireRoles(ROLES.ADMIN),
  handle("Patient restored", async (request) => {
    const result = await patientService.restorePatient(request.params.patientId, request.user, request.tenant);
    await auditService.record({ actor: request.user, action: "patient_restored", resourceType: "patient", resourceId: result.patientId, ipAddress: request.ip });
    return result;
  }),
);
patientRouter.get("/:patientId/timeline", handle("Timeline", (request) => patientService.getTimeline(request.params.patientId, request.tenant)));
patientRouter.get(
  "/:patientId/prescriptions/:number/pdf",
  handlePdf(async (request) => {
    await patientService.getPatientById(request.params.patientId, request.tenant); // checks facility access
    return prescriptionPdf(request.params.patientId, request.params.number, requestLanguage(request));
  }),
);
patientRouter.patch("/:patientId", updatePatient);
patientRouter.post("/:patientId/archive", requireRoles(ROLES.ADMIN), archivePatient);
patientRouter.get("/:patientId/clinical-profile", getPatientClinicalProfile);

// Uploaded reports (files in GridFS). Any staff can view; uploaders can add.
patientRouter.get("/:patientId/reports", listPatientReports);
patientRouter.post("/:patientId/reports", requireRoles(...REPORT_UPLOADERS), reportUpload, uploadPatientReport);
patientRouter.get("/:patientId/reports/:reportId/file", getPatientReportFile);
patientRouter.delete("/:patientId/reports/:reportId", requireRoles(...REPORT_UPLOADERS), deletePatientReport);
// Health tracking: any staff can view and add a clinic reading; doctors set the home plan.
patientRouter.get("/:patientId/health", getPatientHealth);
patientRouter.post("/:patientId/health/readings", addPatientReading);
patientRouter.delete("/:patientId/health/readings/:readingId", removePatientReading);
patientRouter.put("/:patientId/health/plan", requireRoles(...CARE_PLAN_EDITORS), setHealthPlan);
patientRouter.post("/:patientId/health/plan/stop", requireRoles(...CARE_PLAN_EDITORS), stopHealthPlan);
patientRouter.get("/:patientId", getPatientById);

// Family access (who looks after this patient / whom they look after).
const canManageFamily = requireRoles(...PATIENT_ACCOUNT_MANAGERS);
patientRouter.get("/:patientId/family", listPatientFamily);
patientRouter.post("/:patientId/family/:linkId/approve", canManageFamily, decidePatientFamilyLink);
patientRouter.post("/:patientId/family/:linkId/remove", canManageFamily, decidePatientFamilyLink);

// Patient app login (create / reset temporary password / disable / enable).
const canManageAccounts = requireRoles(...PATIENT_ACCOUNT_MANAGERS);
patientRouter.get("/:patientId/account", getPatientAccount);
patientRouter.post("/:patientId/account", canManageAccounts, createPatientAccount);
patientRouter.post("/:patientId/account/reset-password", canManageAccounts, resetPatientAccountPassword);
patientRouter.post("/:patientId/account/disable", canManageAccounts, setPatientAccountActive);
patientRouter.post("/:patientId/account/enable", canManageAccounts, setPatientAccountActive);

// Care plan: next visit + medicine courses. All staff can read; doctors/admins write.
const canEditCarePlan = requireRoles(...CARE_PLAN_EDITORS);
patientRouter.get("/:patientId/care-plan", getCarePlan);
patientRouter.put("/:patientId/care-plan/next-visit", canEditCarePlan, setNextVisit);
patientRouter.post("/:patientId/care-plan/next-visit/cancel", canEditCarePlan, cancelNextVisit);
patientRouter.post("/:patientId/care-plan/medications", canEditCarePlan, addMedication);
patientRouter.put("/:patientId/care-plan/medications/:medicationId", canEditCarePlan, updateMedication);
patientRouter.post("/:patientId/care-plan/medications/:medicationId/stop", canEditCarePlan, stopMedication);
