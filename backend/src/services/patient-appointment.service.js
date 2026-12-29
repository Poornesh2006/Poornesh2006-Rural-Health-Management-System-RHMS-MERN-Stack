import mongoose from "mongoose";
import { DateTime } from "luxon";
import { z } from "zod";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { ROLES } from "../constants/roles.js";
import { Appointment } from "../models/appointment.model.js";
import { User } from "../models/user.model.js";
import { appointmentService, messageAboutAppointment } from "./appointment.service.js";
import { auditService } from "./audit.service.js";
import { notificationService } from "./notification.service.js";

/*
 * Patients booking and cancelling their own appointments from the app.
 * The patient always comes from the login (never the request body), and
 * the slot rules are the same as for staff (doctor's schedule, free time).
 */

/** At most this many upcoming appointments per patient, to stop slot hoarding. */
export const MAX_UPCOMING_PER_PATIENT = 3;
/** Patients can cancel up to this many minutes before the start time. */
const CANCEL_CUTOFF_MINUTES = 60;
const UPCOMING = ["scheduled", "confirmed"];
const ACTIVE = ["scheduled", "confirmed", "checked_in", "waiting", "called", "in_consultation"];

const clinicNow = () => DateTime.now().setZone(CLINIC_TIMEZONE);
const utcDay = (isoDate) => new Date(`${isoDate}T00:00:00.000Z`);
const isoOf = (date) => date.toISOString().slice(0, 10);
const startOf = (appointment) => DateTime.fromISO(`${isoOf(appointment.appointmentDate)}T${appointment.startTime}`, { zone: CLINIC_TIMEZONE });

function httpError(statusCode, message, field) {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (field) error.errors = [{ field, message }];
  return error;
}

const bookingSchema = z.object({
  doctorId: z.string({ required_error: "Choose a doctor" }).refine((value) => mongoose.isValidObjectId(value), "Choose a doctor"),
  date: z.string({ required_error: "Pick a date" }).regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  startTime: z.string({ required_error: "Pick a time" }).regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Pick a time"),
  reason: z
    .string({ required_error: "Tell the doctor briefly why you are coming" })
    .trim()
    .min(3, "Tell the doctor briefly why you are coming")
    .max(300, "Please keep the reason under 300 characters"),
});

function canCancel(appointment) {
  return UPCOMING.includes(appointment.status) && startOf(appointment) > clinicNow().plus({ minutes: CANCEL_CUTOFF_MINUTES });
}

function toView(appointment) {
  return {
    id: String(appointment._id),
    number: appointment.appointmentNumber,
    date: isoOf(appointment.appointmentDate),
    startTime: appointment.startTime,
    endTime: appointment.endTime,
    doctorName: appointment.doctorName,
    department: appointment.department,
    reason: appointment.reason,
    status: appointment.status,
    bookedOnline: appointment.bookingSource === "online",
    cancellationReason: appointment.cancellationReason || "",
    canCancel: canCancel(appointment),
  };
}

export const patientAppointmentService = {
  async list(patient) {
    const today = utcDay(clinicNow().toISODate());
    const [upcoming, past] = await Promise.all([
      Appointment.find({ patientRef: patient._id, isArchived: false, appointmentDate: { $gte: today }, status: { $in: ACTIVE } })
        .sort({ appointmentDate: 1, startTime: 1 })
        .limit(20)
        .lean(),
      Appointment.find({
        patientRef: patient._id,
        isArchived: false,
        $or: [{ appointmentDate: { $lt: today } }, { status: { $nin: ACTIVE } }],
      })
        .sort({ appointmentDate: -1, startTime: -1 })
        .limit(30)
        .lean(),
    ]);
    return { upcoming: upcoming.map(toView), past: past.map(toView), maxUpcoming: MAX_UPCOMING_PER_PATIENT };
  },

  async book(patient, user, body) {
    const input = bookingSchema.parse(body || {});

    const upcoming = await Appointment.find(
      { patientRef: patient._id, isArchived: false, status: { $in: UPCOMING }, appointmentDate: { $gte: utcDay(clinicNow().toISODate()) } },
      "appointmentDate",
    ).lean();
    if (upcoming.length >= MAX_UPCOMING_PER_PATIENT) {
      throw httpError(409, `You already have ${MAX_UPCOMING_PER_PATIENT} upcoming appointments. Cancel one to book another.`);
    }
    if (upcoming.some((item) => isoOf(item.appointmentDate) === input.date)) {
      throw httpError(409, "You already have an appointment that day.", "date");
    }

    const doctor = await User.findOne({ _id: input.doctorId, role: ROLES.DOCTOR, isActive: true }, "fullName").lean();
    if (!doctor) throw httpError(404, "That doctor is not available for booking", "doctorId");

    // Same path as staff booking: checks the schedule and the slot, and guards double booking.
    const appointment = await appointmentService.createAppointment(
      {
        patientId: patient.patientId,
        doctorId: String(doctor._id),
        doctorName: doctor.fullName,
        department: "General OP", // replaced by the doctor's schedule department below
        appointmentDate: input.date,
        startTime: input.startTime,
        endTime: input.startTime,
        appointmentType: "general_consultation",
        bookingSource: "online",
        reason: input.reason,
        priority: "normal",
      },
      { ...user, role: ROLES.PATIENT },
      { allowPatient: true },
    );

    // Let the doctor know a patient booked from the app.
    await notificationService
      .create({
        recipientUser: doctor._id,
        category: "appointment",
        titleKey: "staffAlert.patientBooked.title",
        messageKey: "staffAlert.patientBooked.message",
        vars: { patient: patient.fullName, time: appointment.startTime, date: DateTime.fromISO(input.date).toFormat("dd LLL"), reason: input.reason },
        relatedEntityType: "appointment",
        relatedEntityId: String(appointment._id),
        actionUrl: `/patients/${patient.patientId}`,
      })
      .catch(() => {});

    return toView(appointment);
  },

  async cancel(patient, user, appointmentId, body) {
    if (!mongoose.isValidObjectId(appointmentId)) throw httpError(404, "Appointment not found");
    const appointment = await Appointment.findOne({ _id: appointmentId, patientRef: patient._id, isArchived: false });
    if (!appointment) throw httpError(404, "Appointment not found");
    if (!UPCOMING.includes(appointment.status)) throw httpError(409, "This appointment can no longer be cancelled");
    if (!canCancel(appointment)) {
      throw httpError(409, `Appointments can be cancelled up to ${CANCEL_CUTOFF_MINUTES} minutes before. Please call the clinic.`);
    }
    const reason = String(body?.reason || "").trim().slice(0, 300);

    appointment.status = "cancelled";
    appointment.slotKey = undefined;
    appointment.cancelledAt = new Date();
    appointment.cancellationReason = reason || "Cancelled by the patient in the app";
    appointment.updatedBy = user.sub;
    await appointment.save();

    await auditService.record({
      actor: user,
      action: "appointment_cancelled_by_patient",
      resourceType: "appointment",
      resourceId: appointment.appointmentNumber,
      metadata: { reason },
    });
    if (appointment.doctorRef) {
      await notificationService
        .create({
          recipientUser: appointment.doctorRef,
          category: "appointment",
          titleKey: "staffAlert.patientCancelled.title",
          messageKey: "staffAlert.patientCancelled.message",
          vars: { patient: patient.fullName, time: appointment.startTime, date: DateTime.fromJSDate(appointment.appointmentDate, { zone: "utc" }).toFormat("dd LLL") },
          relatedEntityType: "appointment",
          relatedEntityId: String(appointment._id),
        })
        .catch(() => {});
    }
    await messageAboutAppointment("appointment_cancelled", appointment);
    return toView(appointment.toObject());
  },
};
