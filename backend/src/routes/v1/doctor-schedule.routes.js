import { Router } from "express";
import {
  getAvailableSlots,
  getDoctorDay,
  getDoctorProfile,
  getMyDoctorProfile,
  listBookableDoctors,
  updateDoctorProfile,
  updateMyDoctorProfile,
  upsertDoctorSchedule,
} from "../../controllers/doctor-schedule.controller.js";
import { blockUntilPasswordChanged, requireAuth, requireRoles, requireStaff } from "../../middlewares/auth.js";

export const doctorScheduleRouter = Router();

doctorScheduleRouter.get("/slots", requireAuth, requireStaff, getAvailableSlots);
// Booking screens (staff and patients): doctors who take bookings, and a day's slots.
// Only names, departments, profile details and free/booked times are returned — no patient data.
doctorScheduleRouter.get("/doctors", requireAuth, blockUntilPasswordChanged, listBookableDoctors);
doctorScheduleRouter.get("/day", requireAuth, blockUntilPasswordChanged, getDoctorDay);
doctorScheduleRouter.post("/", requireAuth, requireRoles("admin"), upsertDoctorSchedule);

// Doctor profiles (qualification, languages, experience).
doctorScheduleRouter.get("/profile/me", requireAuth, requireRoles("doctor"), getMyDoctorProfile);
doctorScheduleRouter.put("/profile/me", requireAuth, requireRoles("doctor"), updateMyDoctorProfile);
doctorScheduleRouter.get("/profile/:doctorId", requireAuth, requireRoles("admin"), getDoctorProfile);
doctorScheduleRouter.put("/profile/:doctorId", requireAuth, requireRoles("admin"), updateDoctorProfile);
