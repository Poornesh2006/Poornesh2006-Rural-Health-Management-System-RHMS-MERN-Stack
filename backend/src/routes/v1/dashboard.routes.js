import { Router } from "express";
import { getDashboardSummary, getDoctorDashboard } from "../../controllers/dashboard.controller.js";
import { requireAuth, requireRoles, requireStaff } from "../../middlewares/auth.js";
import { ROLES } from "../../constants/roles.js";

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth, requireStaff);
dashboardRouter.get("/summary", getDashboardSummary);
// ?scope=mine|all  &doctorId=<user id> (admins)
dashboardRouter.get("/doctor", requireRoles(ROLES.ADMIN, ROLES.DOCTOR), getDoctorDashboard);
