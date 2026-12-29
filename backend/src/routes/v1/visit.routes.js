import { Router } from "express";
import { createVisit, listPatientVisits, listVisits } from "../../controllers/visit.controller.js";
import { requireAuth, requireStaff } from "../../middlewares/auth.js";

export const visitRouter = Router();

visitRouter.use(requireAuth, requireStaff);
visitRouter.get("/", listVisits);
visitRouter.post("/", createVisit);
visitRouter.get("/patient/:patientId", listPatientVisits);
