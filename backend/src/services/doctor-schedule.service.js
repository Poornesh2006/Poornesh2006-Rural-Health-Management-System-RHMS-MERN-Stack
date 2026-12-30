import mongoose from "mongoose";
import { doctorProfileService } from "./doctor-profile.service.js";
import { DateTime } from "luxon";
import { z } from "zod";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { Appointment } from "../models/appointment.model.js";
import { DoctorSchedule } from "../models/doctor-schedule.model.js";
import { doctorScheduleRepository } from "../repositories/doctor-schedule.repository.js";
import { createDoctorScheduleSchema, listAvailableSlotsSchema } from "../validators/doctor-schedule.validator.js";
import { minutesToTime, timeToMinutes } from "../utils/time.js";

/*
 * Doctor schedules and bookable time slots.
 *
 * Dates are clinic-local calendar days "YYYY-MM-DD". Appointments store that
 * day as UTC midnight (new Date("YYYY-MM-DD")), so a day is matched exactly
 * whatever time zone the server runs in.
 */

/** How far ahead patients and staff can book. */
export const MAX_BOOKING_DAYS_AHEAD = 90;
/** Appointment statuses that hold a slot. */
export const SLOT_HOLDING_STATUSES = ["scheduled", "confirmed", "checked_in", "waiting", "called", "in_consultation", "completed"];

const utcDay = (isoDate) => new Date(`${isoDate}T00:00:00.000Z`);
const clinicNow = () => DateTime.now().setZone(CLINIC_TIMEZONE);
const isoOf = (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10));

function httpError(statusCode, message, field) {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (field) error.errors = [{ field, message }];
  return error;
}

const dayQuerySchema = z.object({
  doctorId: z.string().refine((value) => mongoose.isValidObjectId(value), "Choose a doctor"),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date")
    .refine((value) => DateTime.fromISO(value).isValid, "Pick a valid date"),
});

/**
 * Every slot of a doctor's day with whether it can be booked, plus a plain
 * reason when the whole day is unavailable.
 */
async function buildDay(doctorId, date) {
  const schedule = await DoctorSchedule.findOne({ doctorRef: doctorId }).lean();
  const day = DateTime.fromISO(date, { zone: CLINIC_TIMEZONE });
  const now = clinicNow();
  const base = { date, doctorId, department: schedule?.department || "", room: schedule?.consultationRoom || "", slots: [] };

  if (!schedule || !schedule.activeStatus) return { ...base, closedCode: "noSchedule", closedReason: "This doctor has no booking schedule yet." };
  if (date < now.toISODate()) return { ...base, closedCode: "past", closedReason: "This date has passed." };
  if (date > now.plus({ days: MAX_BOOKING_DAYS_AHEAD }).toISODate()) {
    return { ...base, closedCode: "tooFar", closedReason: `Bookings open up to ${MAX_BOOKING_DAYS_AHEAD} days ahead.` };
  }
  const weekday = day.setLocale("en-US").toFormat("cccc");
  if (!schedule.workingDays.includes(weekday)) return { ...base, closedCode: "dayOff", weekday, closedReason: `The doctor doesn't see patients on ${weekday}s.` };
  const blocked = [...(schedule.leaveDates || []), ...(schedule.unavailableDates || [])].some((entry) => isoOf(entry) === date);
  if (blocked) return { ...base, closedCode: "leave", closedReason: "The doctor is on leave that day." };

  const booked = await Appointment.find(
    { doctorRef: doctorId, appointmentDate: utcDay(date), status: { $in: SLOT_HOLDING_STATUSES }, isArchived: false },
    "startTime",
  ).lean();
  const taken = new Set(booked.map((item) => item.startTime));
  const full = booked.length >= schedule.maximumAppointments;

  const slots = [];
  const end = timeToMinutes(schedule.shiftEnd);
  for (let minute = timeToMinutes(schedule.shiftStart); minute + schedule.slotDuration <= end; minute += schedule.slotDuration) {
    const startTime = minutesToTime(minute);
    const inBreak = (schedule.breakPeriods || []).some((period) => minute >= timeToMinutes(period.start) && minute < timeToMinutes(period.end));
    if (inBreak) continue;
    const startsAt = day.set({ hour: Math.floor(minute / 60), minute: minute % 60 });
    const past = startsAt <= now;
    const isTaken = taken.has(startTime);
    slots.push({
      startTime,
      endTime: minutesToTime(minute + schedule.slotDuration),
      available: !past && !isTaken && !full,
      state: past ? "past" : isTaken ? "booked" : full ? "full" : "free",
    });
  }

  const free = slots.filter((slot) => slot.available).length;
  return {
    ...base,
    slotMinutes: schedule.slotDuration,
    slots,
    free,
    closedCode: free ? "" : full ? "full" : slots.length ? "noneLeft" : "none",
    closedReason: free ? "" : full ? "Fully booked. Please try another day." : slots.length ? "No free times left on this day." : "No bookable times on this day.",
  };
}

export const doctorScheduleService = {
  async upsertSchedule(payload) {
    const parsedPayload = createDoctorScheduleSchema.parse(payload);

    return doctorScheduleRepository.upsertByDoctor(parsedPayload.doctorId, {
      doctorRef: parsedPayload.doctorId,
      ...parsedPayload,
      unavailableDates: parsedPayload.unavailableDates.map((value) => new Date(value)),
      leaveDates: parsedPayload.leaveDates.map((value) => new Date(value)),
    });
  },

  /** A doctor's day for the booking screen: all slots with their state. */
  async getDay(query) {
    const { doctorId, date } = dayQuerySchema.parse(query);
    return buildDay(doctorId, date);
  },

  /** Free slots only (used by older screens and when booking). */
  async getAvailableSlots(query) {
    const parsedQuery = listAvailableSlotsSchema.parse(query);
    if (!mongoose.isValidObjectId(parsedQuery.doctorId)) return [];
    const day = await buildDay(parsedQuery.doctorId, parsedQuery.date.slice(0, 10));
    return day.slots.filter((slot) => slot.available).map(({ startTime, endTime }) => ({ startTime, endTime }));
  },

  /** Doctors who can be booked (have an active schedule). Safe for patients to see. */
  async listBookableDoctors() {
    const schedules = await DoctorSchedule.find({ activeStatus: true })
      .populate({ path: "doctorRef", select: "fullName fullNameTa firstName gender avatarUrl isActive", match: { isActive: true } })
      .lean();
    const active = schedules.filter((schedule) => schedule.doctorRef);
    const profiles = await doctorProfileService.mapFor(active.map((schedule) => schedule.doctorRef._id));
    return active
      .map((schedule) => ({
        profile: profiles.get(String(schedule.doctorRef._id)) || null,
        id: String(schedule.doctorRef._id),
        name: schedule.doctorRef.fullName,
        nameTa: schedule.doctorRef.fullNameTa || "",
        gender: schedule.doctorRef.gender || "",
        avatarUrl: schedule.doctorRef.avatarUrl || "",
        department: schedule.department,
        room: schedule.consultationRoom,
        workingDays: schedule.workingDays,
        hours: `${schedule.shiftStart}–${schedule.shiftEnd}`,
        breaks: (schedule.breakPeriods || []).map(({ start, end }) => ({ start, end })),
        slotMinutes: schedule.slotDuration,
      }))
      .sort((a, b) => a.department.localeCompare(b.department) || a.name.localeCompare(b.name));
  },

  /** Throws a clear error unless this exact slot can be booked now. */
  async assertBookable(doctorId, date, startTime) {
    const day = await this.getDay({ doctorId, date });
    if (day.closedReason && !day.free) throw httpError(409, day.closedReason, "appointmentDate");
    const slot = day.slots.find((item) => item.startTime === startTime);
    if (!slot) throw httpError(400, "Pick one of the listed times", "startTime");
    if (!slot.available) {
      throw httpError(409, slot.state === "past" ? "That time has already passed" : "Sorry, that time was just booked. Please pick another.", "startTime");
    }
    return { ...slot, department: day.department };
  },
};
