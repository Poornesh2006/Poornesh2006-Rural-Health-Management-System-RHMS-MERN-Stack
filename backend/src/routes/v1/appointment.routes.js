import { Router } from "express";
import {
  cancelAppointment,
  checkInAppointment,
  confirmAppointment,
  createAppointment,
  getAppointmentById,
  listAppointments,
  getAppointmentCalendar,
  markMissedAppointment,
  rescheduleAppointment,
} from "../../controllers/appointment.controller.js";
import { requireAuth, requireStaff } from "../../middlewares/auth.js";

export const appointmentRouter = Router();

appointmentRouter.use(requireAuth, requireStaff);
appointmentRouter.get("/", listAppointments);
appointmentRouter.get("/calendar", getAppointmentCalendar);
appointmentRouter.post("/", createAppointment);
appointmentRouter.get("/:appointmentId", getAppointmentById);
appointmentRouter.post("/:appointmentId/confirm", confirmAppointment);
appointmentRouter.post("/:appointmentId/check-in", checkInAppointment);
appointmentRouter.post("/:appointmentId/cancel", cancelAppointment);
appointmentRouter.post("/:appointmentId/missed", markMissedAppointment);
appointmentRouter.post("/:appointmentId/reschedule", rescheduleAppointment);
