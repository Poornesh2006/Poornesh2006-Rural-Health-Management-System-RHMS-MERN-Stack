import { Router } from "express";
import { createVisit, listPatientVisits, listVisits } from "../../controllers/visit.controller.js";
import { ROLES } from "../../constants/roles.js";
import { requireAuth, requireRoles, requireStaff } from "../../middlewares/auth.js";

export const visitRouter = Router();

visitRouter.use(requireAuth, requireStaff);
visitRouter.get("/", listVisits);
visitRouter.post("/", requireRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.HEALTH_WORKER), createVisit);
visitRouter.get("/patient/:patientId", listPatientVisits);
