import { Router } from "express";
import {
  createBackup,
  getClinicDetails,
  getSystemSettings,
  listBackups,
  requestRestore,
  updateSystemSettings,
} from "../../controllers/system.controller.js";
import { requireAuth, requireRoles, requireStaff } from "../../middlewares/auth.js";

export const systemRouter = Router();

// Clinic details: every signed-in person, patients included.
systemRouter.get("/clinic", requireAuth, getClinicDetails);

systemRouter.use(requireAuth, requireStaff);
systemRouter.get("/settings", getSystemSettings);
systemRouter.put("/settings", requireRoles("admin"), updateSystemSettings);
systemRouter.get("/backups", requireRoles("admin"), listBackups);
systemRouter.post("/backups", requireRoles("admin"), createBackup);
systemRouter.post("/backups/:backupId/restore-request", requireRoles("admin"), requestRestore);
