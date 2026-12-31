import { Router } from "express";
import {
  createBackup,
  downloadBackup,
  getClinicDetails,
  getSystemSettings,
  listBackups,
  requestRestore,
  updateSystemSettings,
} from "../../controllers/system.controller.js";
import { getClinicSettings, updateClinicDetails } from "../../services/clinic-info.service.js";
import { handle } from "../../utils/handle.js";
import { requireAuth, requireRoles, requireStaff } from "../../middlewares/auth.js";

export const systemRouter = Router();

// Clinic details: every signed-in person, patients included.
systemRouter.get("/clinic", requireAuth, getClinicDetails);

systemRouter.use(requireAuth, requireStaff);
systemRouter.get("/clinic-settings", requireRoles("admin"), handle("Clinic settings", getClinicSettings));
systemRouter.put("/clinic", requireRoles("admin"), handle("Clinic details saved", (request) => updateClinicDetails(request.body, request.user)));
systemRouter.get("/settings", getSystemSettings);
systemRouter.put("/settings", requireRoles("admin"), updateSystemSettings);
systemRouter.get("/backups", requireRoles("admin"), listBackups);
systemRouter.post("/backups", requireRoles("admin"), createBackup);
systemRouter.get("/backups/:backupId/file", requireRoles("admin"), downloadBackup);
systemRouter.post("/backups/:backupId/restore-request", requireRoles("admin"), requestRestore);
