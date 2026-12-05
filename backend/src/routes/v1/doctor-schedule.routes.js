import { Router } from "express";
import { getAvailableSlots, getDoctorDay, listBookableDoctors, upsertDoctorSchedule } from "../../controllers/doctor-schedule.controller.js";
import { blockUntilPasswordChanged, requireAuth, requireRoles, requireStaff } from "../../middlewares/auth.js";

export const doctorScheduleRouter = Router();

doctorScheduleRouter.get("/slots", requireAuth, requireStaff, getAvailableSlots);
// Booking screens (staff and patients): doctors who take bookings, and a day's slots.
// Only names, departments and free/booked times are returned — no patient data.
doctorScheduleRouter.get("/doctors", requireAuth, blockUntilPasswordChanged, listBookableDoctors);
doctorScheduleRouter.get("/day", requireAuth, blockUntilPasswordChanged, getDoctorDay);
doctorScheduleRouter.post("/", requireAuth, requireRoles("admin"), upsertDoctorSchedule);
