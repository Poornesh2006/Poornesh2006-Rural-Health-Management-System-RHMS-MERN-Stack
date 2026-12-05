import { Router } from "express";
import { createVisit, listPatientVisits } from "../../controllers/visit.controller.js";
import { requireAuth, requireStaff } from "../../middlewares/auth.js";

export const visitRouter = Router();

visitRouter.use(requireAuth, requireStaff);
visitRouter.post("/", createVisit);
visitRouter.get("/patient/:patientId", listPatientVisits);
