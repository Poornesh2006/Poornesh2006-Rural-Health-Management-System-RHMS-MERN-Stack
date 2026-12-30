import mongoose from "mongoose";
import { Appointment } from "../models/appointment.model.js";
import { Patient } from "../models/patient.model.js";
import { User } from "../models/user.model.js";
import { appointmentRepository } from "../repositories/appointment.repository.js";
import { patientRepository } from "../repositories/patient.repository.js";
import {
  checkInAppointmentSchema,
  createAppointmentSchema,
  followUpAppointmentSchema,
  listAppointmentsQuerySchema,
  rescheduleAppointmentSchema,
  updateAppointmentStatusSchema,
} from "../validators/appointment.validator.js";
import { doctorScheduleService } from "./doctor-schedule.service.js";
import { DateTime } from "luxon";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { generateAppointmentNumber } from "../utils/id-generator.js";
import { escapeRegex } from "../utils/security.js";
import { auditService } from "./audit.service.js";
import { notificationService } from "./notification.service.js";
import { socketService } from "./socket.service.js";
import { queueService } from "./queue.service.js";
import { formatClock, formatDay, patientMessageService } from "./patient-message.service.js";

/** Tells the patient (and family) that an appointment was booked, moved or cancelled. */
export function messageAboutAppointment(code, appointment) {
  return patientMessageService.sendSafely({
    patientRef: appointment.patientRef,
    code,
    category: "appointment",
    variables: (language) => ({
      doctor_name: appointment.doctorName || appointment.department,
      date: formatDay(new Date(appointment.appointmentDate).toISOString().slice(0, 10), language),
      time: formatClock(appointment.startTime, language),
    }),
    relatedEntityType: "appointment",
    relatedEntityId: appointment._id,
    dedupeKey: `${code}:${appointment._id}`,
  });
}

const slotKeyOf = (doctorId, date, startTime) => `${doctorId}|${String(date).slice(0, 10)}|${startTime}`;
const todayIso = () => DateTime.now().setZone(CLINIC_TIMEZONE).toISODate();
/** Statuses staff may still cancel (not once the consultation has started). */
const CANCELLABLE = ["scheduled", "confirmed", "checked_in", "waiting"];

function notFound() {
  const error = new Error("Appointment not found");
  error.statusCode = 404;
  return error;
}

/** Turns a duplicate slotKey (two bookings at once) into a friendly 409. */
function slotConflict(error) {
  if (error?.code === 11000 && String(error.message).includes("slotKey")) {
    const conflict = new Error("Sorry, that time was just booked. Please pick another.");
    conflict.statusCode = 409;
    conflict.errors = [{ field: "startTime", message: conflict.message }];
    return conflict;
  }
  return error;
}

function ensureRoleAllowed(actor, allowedRoles) {
  if (!allowedRoles.includes(actor?.role)) {
    const error = new Error("Access denied");
    error.statusCode = 403;
    throw error;
  }
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const appointmentService = {
  /**
   * Appointments between two clinic days (at most 42 days), for the calendar.
   * Returns compact rows: who, when, which doctor, and the status.
   */
  async calendar(query) {
    const from = String(query.from || "");
    const to = String(query.to || "");
    if (!DAY.test(from) || !DAY.test(to)) throw Object.assign(new Error("Use dates like 2026-12-05"), { statusCode: 400 });
    const span = DateTime.fromISO(to).diff(DateTime.fromISO(from), "days").days;
    if (span < 0 || span > 42) throw Object.assign(new Error("Pick a range of up to six weeks"), { statusCode: 400 });

    const match = { appointmentDate: { $gte: new Date(`${from}T00:00:00.000Z`), $lte: new Date(`${to}T00:00:00.000Z`) }, isArchived: { $ne: true } };
    if (query.doctorId && mongoose.isValidObjectId(query.doctorId)) match.doctorRef = query.doctorId;
    const items = await Appointment.find(match)
      .sort({ appointmentDate: 1, startTime: 1 })
      .limit(1500)
      .select("appointmentNumber patientRef patientId doctorRef doctorName department appointmentDate startTime endTime status priority reason")
      .lean();
    const patients = await Patient.find({ _id: { $in: items.map((item) => item.patientRef) } }).setOptions({ withDeleted: true }).select("fullName").lean();
    const names = new Map(patients.map((patient) => [String(patient._id), patient.fullName]));
    return items.map((item) => ({
      id: String(item._id),
      number: item.appointmentNumber,
      patientId: item.patientId,
      patientName: names.get(String(item.patientRef)) || "",
      doctorId: item.doctorRef ? String(item.doctorRef) : "",
      doctorName: item.doctorName || "",
      department: item.department,
      date: item.appointmentDate.toISOString().slice(0, 10),
      startTime: item.startTime,
      endTime: item.endTime,
      status: item.status,
      priority: item.priority,
      reason: item.reason,
    }));
  },

  /** `allowPatient` is only passed by the patient-app booking service (own appointment). */
  async createAppointment(payload, actor, { allowPatient = false, messageCode = "appointment_booked" } = {}) {
    ensureRoleAllowed(actor, ["admin", "receptionist", "doctor", "nurse", "health_worker", ...(allowPatient ? ["patient"] : [])]);
    const parsedPayload = createAppointmentSchema.parse(payload);

    const [patient, doctor] = await Promise.all([
      patientRepository.findDocumentByPatientId(parsedPayload.patientId),
      parsedPayload.doctorId ? User.findById(parsedPayload.doctorId) : null,
    ]);

    if (!patient) {
      const error = new Error("Patient not found");
      error.statusCode = 404;
      throw error;
    }

    if (parsedPayload.doctorId && !doctor) {
      const error = new Error("Doctor not found");
      error.statusCode = 404;
      throw error;
    }

    const appointmentDate = parsedPayload.appointmentDate.slice(0, 10);
    let slot = null;
    if (doctor) {
      // Checks working day, leave, past times, capacity and that the time is still free.
      slot = await doctorScheduleService.assertBookable(String(doctor._id), appointmentDate, parsedPayload.startTime);
    } else if (appointmentDate < todayIso()) {
      const error = new Error("The appointment date can't be in the past");
      error.statusCode = 400;
      error.errors = [{ field: "appointmentDate", message: error.message }];
      throw error;
    }

    const appointment = await appointmentRepository.create({
      appointmentNumber: await generateAppointmentNumber(),
      patientRef: patient._id,
      patientId: patient.patientId,
      doctorRef: doctor?._id || null,
      doctorName: parsedPayload.doctorName || doctor?.fullName || "",
      department: slot?.department || parsedPayload.department,
      appointmentDate: new Date(`${appointmentDate}T00:00:00.000Z`),
      startTime: parsedPayload.startTime,
      endTime: slot?.endTime || parsedPayload.endTime,
      slotKey: doctor ? slotKeyOf(doctor._id, appointmentDate, parsedPayload.startTime) : undefined,
      appointmentType: parsedPayload.appointmentType,
      bookingSource: parsedPayload.bookingSource,
      reason: parsedPayload.reason,
      symptomsSummary: parsedPayload.symptomsSummary,
      priority: parsedPayload.priority,
      status: parsedPayload.bookingSource === "walk_in" ? "confirmed" : "scheduled",
      notes: parsedPayload.notes,
      createdBy: actor?.sub || null,
      updatedBy: actor?.sub || null,
    }).catch((error) => {
      throw slotConflict(error);
    });

    await auditService.record({
      actor,
      action: "appointment_created",
      resourceType: "appointment",
      resourceId: appointment.appointmentNumber,
    });

    await notificationService.create({
      titleKey: "staffAlert.appointmentCreated.title",
      messageKey: "staffAlert.appointmentCreated.message",
      vars: { number: appointment.appointmentNumber, patient: patient.fullName },
      audienceRole: "receptionist",
      audienceDoctorId: doctor?._id ? String(doctor._id) : "",
      audienceDepartment: appointment.department,
      entityType: "appointment",
      entityId: appointment.appointmentNumber,
    });

    socketService.emit("appointment:created", appointment, [
      "role:receptionist",
      `department:${appointment.department}`,
      ...(doctor?._id ? [`doctor:${doctor._id}`] : []),
    ]);

    // Walk-ins are already at the desk: no confirmation needed.
    if (parsedPayload.bookingSource !== "walk_in") await messageAboutAppointment(messageCode, appointment);

    return appointment;
  },

  /** Front desk: a patient without a booking gets a visit now and a token at once. */
  async createWalkIn({ patient, doctor, department, reason, priority }, actor) {
    ensureRoleAllowed(actor, ["admin", "receptionist", "doctor", "nurse", "health_worker"]);
    const now = DateTime.now().setZone(CLINIC_TIMEZONE);
    const appointment = await appointmentRepository.create({
      appointmentNumber: await generateAppointmentNumber(),
      patientRef: patient._id,
      patientId: patient.patientId,
      doctorRef: doctor._id,
      doctorName: doctor.fullName,
      department,
      appointmentDate: new Date(`${now.toISODate()}T00:00:00.000Z`),
      startTime: now.toFormat("HH:mm"),
      endTime: now.plus({ minutes: 15 }).toFormat("HH:mm"),
      appointmentType: "Walk-in",
      bookingSource: "walk_in",
      reason,
      priority,
      status: "confirmed",
      createdBy: actor?.sub || null,
      updatedBy: actor?.sub || null,
    });
    await auditService.record({ actor, action: "walk_in_registered", resourceType: "appointment", resourceId: appointment.appointmentNumber });
    const queueEntry = await queueService.generateTokenForAppointment(appointment, { queueType: priority === "emergency" ? "emergency" : "walk_in", priority }, actor);
    return { appointment, queueEntry };
  },

  /** An archived patient's future bookings are released for others. */
  async cancelUpcomingFor(patientRef, reason, actor) {
    const today = new Date(`${todayIso()}T00:00:00.000Z`);
    const result = await Appointment.updateMany(
      { patientRef, status: { $in: ["scheduled", "confirmed"] }, appointmentDate: { $gte: today } },
      { $set: { status: "cancelled", cancelledAt: new Date(), cancellationReason: reason, updatedBy: actor?.sub || null }, $unset: { slotKey: 1 } },
    );
    return result.modifiedCount;
  },

  async listAppointments(query) {
    const parsedQuery = listAppointmentsQuerySchema.parse(query);
    // Searching by patient name or phone: find those patients first.
    const patientRefs = parsedQuery.search
      ? (
          await Patient.find(
            { deletedAt: null, $or: [{ fullName: new RegExp(escapeRegex(parsedQuery.search), "i") }, { phone: new RegExp(escapeRegex(parsedQuery.search)) }] },
            "_id",
          )
            .limit(200)
            .lean()
        ).map((patient) => patient._id)
      : [];
    const result = await appointmentRepository.findAll({
      page: parsedQuery.page || 1,
      limit: parsedQuery.limit || 10,
      search: parsedQuery.search || "",
      doctorId: parsedQuery.doctorId,
      patientId: parsedQuery.patientId,
      department: parsedQuery.department,
      date: parsedQuery.date,
      from: parsedQuery.from || undefined,
      to: parsedQuery.to || undefined,
      status: parsedQuery.status || undefined,
      priority: parsedQuery.priority || undefined,
      patientRefs,
      sortBy: ["appointmentDate", "createdAt", "status"].includes(parsedQuery.sortBy) ? parsedQuery.sortBy : "appointmentDate",
      sortOrder: parsedQuery.sortOrder || "asc",
    });

    // Add patient names and phones for the list.
    const patients = await Patient.find({ _id: { $in: result.items.map((item) => item.patientRef) } }, "fullName phone", { withDeleted: true }).lean();
    const byId = new Map(patients.map((patient) => [String(patient._id), patient]));

    return {
      items: result.items.map((item) => ({
        ...item,
        patientName: byId.get(String(item.patientRef))?.fullName || "",
        patientPhone: byId.get(String(item.patientRef))?.phone || "",
      })),
      pagination: {
        page: parsedQuery.page || 1,
        limit: parsedQuery.limit || 10,
        total: result.total,
      },
    };
  },

  async getAppointmentById(id) {
    const appointment = await appointmentRepository.findById(id);

    if (!appointment) {
      const error = new Error("Appointment not found");
      error.statusCode = 404;
      throw error;
    }

    return appointment.toObject();
  },

  async confirmAppointment(id, actor) {
    const appointment = await appointmentRepository.findById(id);

    if (!appointment) {
      const error = new Error("Appointment not found");
      error.statusCode = 404;
      throw error;
    }

    appointment.status = "confirmed";
    appointment.updatedBy = actor?.sub || null;
    await appointment.save();
    socketService.emit("appointment:updated", appointment.toObject(), [`department:${appointment.department}`]);
    return appointment.toObject();
  },

  async checkInAppointment(id, payload, actor) {
    ensureRoleAllowed(actor, ["admin", "receptionist", "doctor"]);
    const parsedPayload = checkInAppointmentSchema.parse(payload || {});
    const appointment = await appointmentRepository.findById(id);

    if (!appointment) {
      const error = new Error("Appointment not found");
      error.statusCode = 404;
      throw error;
    }

    const queueEntry = await queueService.generateTokenForAppointment(appointment, parsedPayload, actor);

    appointment.status = "waiting";
    appointment.checkedInAt = new Date();
    appointment.queueEntryRef = queueEntry._id || queueEntry.id || queueEntry.queueEntryRef || null;
    appointment.updatedBy = actor?.sub || null;
    await appointment.save();

    await auditService.record({
      actor,
      action: "appointment_checked_in",
      resourceType: "appointment",
      resourceId: appointment.appointmentNumber,
    });

    socketService.emit("appointment:checked-in", appointment.toObject(), [`department:${appointment.department}`]);

    return {
      appointment: appointment.toObject(),
      queueEntry,
    };
  },

  async cancelAppointment(id, payload, actor) {
    const parsedPayload = updateAppointmentStatusSchema.parse({ status: "cancelled", reason: payload?.reason || "" });
    const appointment = await appointmentRepository.findById(id);

    if (!appointment) throw notFound();
    if (!CANCELLABLE.includes(appointment.status)) {
      const error = new Error(`A ${appointment.status.replaceAll("_", " ")} appointment can't be cancelled`);
      error.statusCode = 409;
      throw error;
    }

    appointment.slotKey = undefined; // frees the slot for someone else
    appointment.status = parsedPayload.status;
    appointment.cancelledAt = new Date();
    appointment.cancellationReason = parsedPayload.reason;
    appointment.updatedBy = actor?.sub || null;
    await appointment.save();

    await auditService.record({
      actor,
      action: "appointment_cancelled",
      resourceType: "appointment",
      resourceId: appointment.appointmentNumber,
      metadata: { reason: parsedPayload.reason },
    });
    await messageAboutAppointment("appointment_cancelled", appointment);

    return appointment.toObject();
  },

  async markMissed(id, payload, actor) {
    const appointment = await appointmentRepository.findById(id);

    if (!appointment) {
      const error = new Error("Appointment not found");
      error.statusCode = 404;
      throw error;
    }

    appointment.status = "missed";
    appointment.slotKey = undefined;
    appointment.missedAt = new Date();
    appointment.notes = payload?.reason || appointment.notes;
    appointment.updatedBy = actor?.sub || null;
    await appointment.save();

    await auditService.record({
      actor,
      action: "appointment_missed",
      resourceType: "appointment",
      resourceId: appointment.appointmentNumber,
      metadata: { reason: payload?.reason || "" },
    });

    return appointment.toObject();
  },

  async rescheduleAppointment(id, payload, actor) {
    const parsedPayload = rescheduleAppointmentSchema.parse(payload);
    const appointment = await appointmentRepository.findById(id);

    if (!appointment) {
      const error = new Error("Appointment not found");
      error.statusCode = 404;
      throw error;
    }

    // Free the old slot first (so moving to a nearby time works), and put it
    // back if the new booking fails, so a failed move changes nothing.
    const previous = { status: appointment.status, slotKey: appointment.slotKey };
    appointment.status = "rescheduled";
    appointment.slotKey = undefined;
    appointment.updatedBy = actor?.sub || null;
    await appointment.save();

    const replacement = await this.createAppointment(
      {
        patientId: appointment.patientId,
        doctorId: appointment.doctorRef ? String(appointment.doctorRef) : "",
        doctorName: appointment.doctorName,
        department: appointment.department,
        appointmentDate: parsedPayload.appointmentDate,
        startTime: parsedPayload.startTime,
        endTime: parsedPayload.endTime,
        appointmentType: appointment.appointmentType,
        bookingSource: appointment.bookingSource,
        reason: appointment.reason,
        symptomsSummary: appointment.symptomsSummary,
        priority: appointment.priority,
        notes: parsedPayload.reason || appointment.notes,
      },
      actor,
      { messageCode: "appointment_rescheduled" },
    ).catch(async (error) => {
      appointment.status = previous.status;
      appointment.slotKey = previous.slotKey;
      await appointment.save();
      throw error;
    });

    appointment.rescheduledTo = replacement._id;
    await appointment.save();

    return { previous: appointment.toObject(), next: replacement };
  },

  async createFollowUp(payload, actor) {
    const parsedPayload = followUpAppointmentSchema.parse(payload);
    return this.createAppointment(
      {
        ...parsedPayload,
        bookingSource: "follow_up",
      },
      actor,
    );
  },
};
