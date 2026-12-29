import { Router } from "express";
import { ROLES } from "../../constants/roles.js";
import { requireAuth, requireRoles } from "../../middlewares/auth.js";
import { feedbackService } from "../../services/feedback.service.js";
import { handle } from "../../utils/handle.js";

/* What patients said about their visits: admins see all, doctors their own. */
export const feedbackRouter = Router();
feedbackRouter.get("/", requireAuth, requireRoles(ROLES.ADMIN, ROLES.DOCTOR), handle("Feedback", (request) => feedbackService.list(request.query, request.user)));
