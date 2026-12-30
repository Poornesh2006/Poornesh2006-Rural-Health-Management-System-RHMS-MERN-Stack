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
import { requireAuth, requireRoles, requireStaff } from "../../middlewares/auth.js";

import { ROLES } from "../../constants/roles.js";

export const appointmentRouter = Router();

appointmentRouter.use(requireAuth, requireStaff);
appointmentRouter.get("/", listAppointments);
appointmentRouter.get("/calendar", getAppointmentCalendar);
const canBook = requireRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST, ROLES.NURSE, ROLES.HEALTH_WORKER);
appointmentRouter.post("/", createAppointment);
appointmentRouter.get("/:appointmentId", getAppointmentById);
appointmentRouter.post("/:appointmentId/confirm", canBook, confirmAppointment);
appointmentRouter.post("/:appointmentId/check-in", canBook, checkInAppointment);
appointmentRouter.post("/:appointmentId/cancel", canBook, cancelAppointment);
appointmentRouter.post("/:appointmentId/missed", canBook, markMissedAppointment);
appointmentRouter.post("/:appointmentId/reschedule", canBook, rescheduleAppointment);
