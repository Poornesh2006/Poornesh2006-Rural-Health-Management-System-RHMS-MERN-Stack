import { Router } from "express";
import { blockUntilPasswordChanged, requireAuth, requireRoles } from "../../middlewares/auth.js";
import { ROLES } from "../../constants/roles.js";
import { createRateLimiter } from "../../middlewares/rate-limit.js";
import { resolvePatientContext } from "../../middlewares/patient-context.js";
import { getMyReportFile, listMyReports } from "../../controllers/patient-report.controller.js";
import { bookMyAppointment, cancelMyAppointment, listMyAppointments } from "../../controllers/patient-appointment.controller.js";
import { getMyHealthRecord, getMyProfile, loadOwnPatient, updateOwnContact } from "../../controllers/me.controller.js";
import { billingService } from "../../services/billing.service.js";
import { feedbackService } from "../../services/feedback.service.js";
import { prescriptionPdf } from "../../services/prescription-document.service.js";
import { queueService } from "../../services/queue.service.js";
import { timelineService } from "../../services/timeline.service.js";
import { handle, handlePdf } from "../../utils/handle.js";
import { requestLanguage } from "../../utils/i18n.js";
import { addMyReading, getMyHealth, removeMyReading } from "../../controllers/health-tracking.controller.js";
import {
  getMyAdherence,
  getMyCarePlan,
  getMyDoses,
  getMyReminderSettings,
  markMyDoseTaken,
  sendMyTestReminder,
  undoMyDoseTaken,
  updateMyReminderSettings,
} from "../../controllers/care-plan.controller.js";

/*
 * Patient app API. Every handler reads the patient from the signed-in account
 * (request.user.patientRef) — never from a URL or body — so a patient can only
 * ever see their own records. A family manager may send X-Patient-Id to act
 * for a family member: resolvePatientContext allows that only with an ACTIVE
 * family link (403 otherwise).
 */
export const meRouter = Router();

// Stops scripted slot grabbing from one account.
const rateLimitBooking = createRateLimiter({
  name: "patient-booking",
  limit: 10,
  windowMs: 60 * 60 * 1000,
  message: "Too many booking attempts. Please try again later or call the clinic.",
});

// A real SMS/WhatsApp provider costs money per message: limit test sends.
const rateLimitTestReminder = createRateLimiter({
  name: "test-reminder",
  limit: 5,
  windowMs: 60 * 60 * 1000,
  message: "You can check your reminders 5 times an hour. Please try again later.",
});

meRouter.use(requireAuth, requireRoles(ROLES.PATIENT), blockUntilPasswordChanged, resolvePatientContext);
meRouter.get("/profile", getMyProfile);
meRouter.get("/health-record", getMyHealthRecord);
meRouter.get("/timeline", handle("Your timeline", async (request) => timelineService.forPatient(await loadOwnPatient(request))));
meRouter.get("/prescriptions/:number/pdf", handlePdf(async (request) => prescriptionPdf((await loadOwnPatient(request)).patientId, request.params.number, requestLanguage(request))));
meRouter.get("/bills", handle("Your bills", async (request) => billingService.listForPatient((await loadOwnPatient(request))._id, requestLanguage(request))));
meRouter.get("/bills/:id/pdf", handlePdf(async (request) => billingService.pdf(request.params.id, (await loadOwnPatient(request))._id)));
meRouter.get("/feedback", handle("Your feedback", async (request) => feedbackService.forPatient((await loadOwnPatient(request))._id)));
meRouter.post("/feedback", handle("Thank you", async (request) => feedbackService.submit((await loadOwnPatient(request))._id, request.body, request.user), 201));
meRouter.get("/queue", handle("Your token today", async (request) => queueService.myToken((await loadOwnPatient(request))._id)));
meRouter.put("/contact", handle("Saved", async (request) => updateOwnContact(await loadOwnPatient(request), request.body, request.user)));
meRouter.get("/reports", listMyReports);
meRouter.get("/appointments", listMyAppointments);
meRouter.post("/appointments", rateLimitBooking, bookMyAppointment);
meRouter.post("/appointments/:appointmentId/cancel", cancelMyAppointment);
meRouter.get("/reports/:reportId/file", getMyReportFile);
meRouter.get("/care-plan", getMyCarePlan);
meRouter.get("/doses", getMyDoses); // ?date=YYYY-MM-DD
meRouter.post("/doses/:doseId/taken", markMyDoseTaken);
meRouter.post("/doses/:doseId/undo", undoMyDoseTaken);
meRouter.get("/adherence", getMyAdherence); // ?days=7
meRouter.get("/reminder-settings", getMyReminderSettings);
meRouter.put("/reminder-settings", updateMyReminderSettings);
meRouter.post("/test-reminder", rateLimitTestReminder, sendMyTestReminder);

// Health tracking (BP, sugar, weight, temperature, pulse).
meRouter.get("/health", getMyHealth); // ?range=week|month|3months
meRouter.post("/health/readings", addMyReading);
meRouter.delete("/health/readings/:readingId", removeMyReading);
