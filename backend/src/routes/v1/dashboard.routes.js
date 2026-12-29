import { Router } from "express";
import { getDashboardSummary, getDoctorDashboard } from "../../controllers/dashboard.controller.js";
import { requireAuth, requireRoles, requireStaff } from "../../middlewares/auth.js";
import { clinicInsightsService } from "../../services/clinic-insights.service.js";
import { receptionService } from "../../services/reception.service.js";
import { handle } from "../../utils/handle.js";
import { ROLES } from "../../constants/roles.js";

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth, requireStaff);
dashboardRouter.get("/summary", getDashboardSummary);
dashboardRouter.get("/reception", requireRoles(ROLES.ADMIN, ROLES.RECEPTIONIST), handle("Front desk", () => receptionService.dashboard()));
dashboardRouter.get("/clinic", requireRoles(ROLES.ADMIN), handle("Clinic overview", (request) => clinicInsightsService.get(request.query))); // ?days=7|30|90
// ?scope=mine|all  &doctorId=<user id> (admins)
dashboardRouter.get("/doctor", requireRoles(ROLES.ADMIN, ROLES.DOCTOR), getDoctorDashboard);
