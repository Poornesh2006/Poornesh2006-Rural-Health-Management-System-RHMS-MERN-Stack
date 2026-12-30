import { Router } from "express";
import { tenantContextMiddleware } from "../middlewares/tenant-context.js";
import { appReleaseRouter } from "./v1/app-release.routes.js";
import { appointmentRouter } from "./v1/appointment.routes.js";
import { analyticsRouter } from "./v1/analytics.routes.js";
import { authRouter } from "./v1/auth.routes.js";
import { consultationRouter } from "./v1/consultation.routes.js";
import { dashboardRouter } from "./v1/dashboard.routes.js";
import { doctorScheduleRouter } from "./v1/doctor-schedule.routes.js";
import { laboratoryRouter } from "./v1/laboratory.routes.js";
import { meRouter } from "./v1/me.routes.js";
import { familyRouter } from "./v1/family.routes.js";
import { reminderRouter } from "./v1/reminder.routes.js";
import { notificationRouter } from "./v1/notification.routes.js";
import { operationsRouter } from "./v1/operations.routes.js";
import { patientRouter } from "./v1/patient.routes.js";
import { pharmacyRouter } from "./v1/pharmacy.routes.js";
import { platformRouter } from "./v1/platform.routes.js";
import { queueRouter } from "./v1/queue.routes.js";
import { reportRouter } from "./v1/report.routes.js";
import { systemRouter } from "./v1/system.routes.js";
import { billingRouter } from "./v1/billing.routes.js";
import { feedbackRouter } from "./v1/feedback.routes.js";
import { messageRouter } from "./v1/message.routes.js";
import { nameRouter } from "./v1/name.routes.js";
import { jobsRouter, publicRouter, webhookRouter } from "./v1/public.routes.js";
import { userRouter } from "./v1/user.routes.js";
import { vaccinationRouter } from "./v1/vaccination.routes.js";
import { visitRouter } from "./v1/visit.routes.js";

/*
 * API v1. Access rules:
 *  - /auth          public login/refresh + signed-in account endpoints
 *  - /me            patient app (signed-in patient, own records only)
 *  - /notifications any signed-in user, own notifications only
 *  - /names         any signed-in user: Tamil spellings of names they can see
 *  - /public        clinic details, doctors, app downloads, message choices by private link
 *  - /webhooks, /jobs  called by other services, protected by a secret
 *  - everything else: clinic staff only (requireStaff), plus per-route role checks
 */
export const apiRouter = Router();

// Resolves the active organisation/facility for every request (request.tenant).
apiRouter.use(tenantContextMiddleware);

apiRouter.use("/public", publicRouter);
apiRouter.use("/webhooks", webhookRouter);
apiRouter.use("/jobs", jobsRouter);
apiRouter.use("/billing", billingRouter);
apiRouter.use("/feedback", feedbackRouter);
apiRouter.use("/messages", messageRouter);
apiRouter.use("/names", nameRouter);
apiRouter.use("/app-releases", appReleaseRouter);
apiRouter.use("/appointments", appointmentRouter);
apiRouter.use("/analytics", analyticsRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/consultations", consultationRouter);
apiRouter.use("/dashboard", dashboardRouter);
apiRouter.use("/doctor-schedules", doctorScheduleRouter);
apiRouter.use("/laboratory", laboratoryRouter);
apiRouter.use("/me", meRouter);
apiRouter.use("/family", familyRouter);
apiRouter.use("/reminders", reminderRouter);
apiRouter.use("/notifications", notificationRouter);
apiRouter.use("/operations", operationsRouter);
apiRouter.use("/patients", patientRouter);
apiRouter.use("/pharmacy", pharmacyRouter);
apiRouter.use("/platform", platformRouter);
apiRouter.use("/queue", queueRouter);
apiRouter.use("/reports", reportRouter);
apiRouter.use("/system", systemRouter);
apiRouter.use("/users", userRouter);
apiRouter.use("/vaccination", vaccinationRouter);
apiRouter.use("/visits", visitRouter);
