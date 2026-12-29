import mongoose from "mongoose";
import { DateTime } from "luxon";
import { z } from "zod";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { Appointment } from "../models/appointment.model.js";
import { Patient } from "../models/patient.model.js";
import { QueueEntry } from "../models/queue-entry.model.js";
import { User } from "../models/user.model.js";
import { DoctorSchedule } from "../models/doctor-schedule.model.js";
import { appointmentService } from "./appointment.service.js";
import { appointmentPriorityValues } from "../validators/appointment.validator.js";
import { billingService } from "./billing.service.js";
import { toE164India } from "./channels/outbox.js";

/*
 * The front desk: scan a patient's QR card (or type a patient ID / phone),
 * give them a token, register walk-ins, and see the day at a glance.
 */

function httpError(statusCode, message, field) {
  return Object.assign(new Error(message), { statusCode, ...(field ? { errors: [{ field, message }] } : {}) });
}

const todayRange = () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return { $gte: start, $lt: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
};
const clinicDay = () => new Date(`${DateTime.now().setZone(CLINIC_TIMEZONE).toISODate()}T00:00:00.000Z`);

const cardOf = (patient) => ({
  patientId: patient.patientId,
  fullName: patient.fullName,
  age: patient.age,
  gender: patient.gender,
  phone: patient.phone,
  village: patient.address?.village || "",
  allergies: patient.medicalFlags?.allergies || [],
});

/** Patients who match a scanned card, a patient ID or a phone number. */
async function findByCode(raw) {
  const code = String(raw || "").trim();
  if (!code) throw httpError(400, "Scan a card or type a patient ID or phone number", "code");
  if (code.startsWith("rhms-card:")) return Patient.find({ qrCodeValue: code }).limit(1).lean();
  const phone = toE164India(code);
  if (phone) return Patient.find({ phone: { $in: [phone, phone.slice(3), `+91 ${phone.slice(3)}`] } }).sort({ createdAt: 1 }).limit(10).lean();
  return Patient.find({ patientId: code.toUpperCase() }).limit(1).lean();
}

const walkInSchema = z.object({
  patientId: z.string().trim().min(5, "Choose a patient"),
  doctorId: z.string().trim().min(1, "Choose a doctor"),
  reason: z.string().trim().min(3, "Say why they came").max(200),
  priority: z.enum(appointmentPriorityValues).optional().default("normal"),
});

export const receptionService = {
  /** Who this card belongs to, and what they have today. */
  async lookup(code) {
    const patients = await findByCode(code);
    if (!patients.length) throw httpError(404, "No patient matches this card or number", "code");
    const refs = patients.map((patient) => patient._id);
    const [appointments, entries] = await Promise.all([
      Appointment.find({ patientRef: { $in: refs }, appointmentDate: clinicDay(), status: { $in: ["scheduled", "confirmed"] }, isArchived: { $ne: true } }).sort({ startTime: 1 }).lean(),
      QueueEntry.find({ patientRef: { $in: refs }, queueDate: todayRange(), status: { $in: ["waiting", "called", "in_consultation", "skipped"] } }).lean(),
    ]);
    return patients.map((patient) => {
      const mine = (item) => String(item.patientRef) === String(patient._id);
      return {
        patient: cardOf(patient),
        appointments: appointments.filter(mine).map((item) => ({ id: String(item._id), startTime: item.startTime, doctorName: item.doctorName, department: item.department, reason: item.reason })),
        tokens: entries.filter(mine).map((item) => ({ token: item.displayToken, status: item.status, doctorName: item.doctorName, department: item.department })),
      };
    });
  },

  /** Doctors a walk-in can see today, with how many people are waiting. */
  async doctorsToday() {
    const weekday = DateTime.now().setZone(CLINIC_TIMEZONE).setLocale("en").toFormat("cccc").toLowerCase();
    const schedules = await DoctorSchedule.find({ activeStatus: true }).lean();
    const [doctors, waiting] = await Promise.all([
      User.find({ _id: { $in: schedules.map((item) => item.doctorRef) }, isActive: true }, "fullName").lean(),
      QueueEntry.aggregate([{ $match: { queueDate: todayRange(), status: { $in: ["waiting", "called", "skipped"] } } }, { $group: { _id: "$doctorRef", n: { $sum: 1 } } }]),
    ]);
    const worksToday = (schedule) => (schedule.workingDays || []).some((day) => String(day).toLowerCase().startsWith(weekday.slice(0, 3)));
    return doctors
      .map((doctor) => {
        const schedule = schedules.find((item) => String(item.doctorRef) === String(doctor._id));
        return {
          id: String(doctor._id),
          name: doctor.fullName,
          department: schedule.department,
          room: schedule.consultationRoom,
          worksToday: worksToday(schedule),
          waiting: waiting.find((row) => String(row._id) === String(doctor._id))?.n || 0,
        };
      })
      .sort((a, b) => Number(b.worksToday) - Number(a.worksToday) || a.name.localeCompare(b.name));
  },

  /** Someone without an appointment: adds them to the doctor's queue. */
  async walkIn(body, actor) {
    const input = walkInSchema.parse(body || {});
    const patient = await Patient.findOne({ patientId: input.patientId }).lean();
    if (!patient) throw httpError(404, "Patient not found", "patientId");
    const doctor = mongoose.isValidObjectId(input.doctorId) ? await User.findOne({ _id: input.doctorId, role: "doctor", isActive: true }).lean() : null;
    if (!doctor) throw httpError(404, "Doctor not found", "doctorId");
    const schedule = await DoctorSchedule.findOne({ doctorRef: doctor._id }).lean();
    const waiting = await QueueEntry.exists({ patientRef: patient._id, queueDate: todayRange(), status: { $in: ["waiting", "called", "in_consultation", "skipped"] } });
    if (waiting) throw httpError(409, "This patient already has a token for today", "patientId");
    return appointmentService.createWalkIn({ patient, doctor, department: schedule?.department || "General OP", reason: input.reason, priority: input.priority }, actor);
  },

  /** The reception dashboard. */
  async dashboard() {
    const [appointments, queue, bills, summary, doctors, newToday] = await Promise.all([
      Appointment.find({ appointmentDate: clinicDay(), isArchived: { $ne: true }, status: { $nin: ["cancelled", "rescheduled"] } }).sort({ startTime: 1 }).lean(),
      QueueEntry.find({ queueDate: todayRange() }).sort({ checkedInAt: 1 }).lean(),
      billingService.list({ status: "due", limit: 6 }),
      billingService.summary(),
      this.doctorsToday(),
      Patient.countDocuments({ createdAt: todayRange() }),
    ]);
    const patients = await Patient.find({ _id: { $in: appointments.map((item) => item.patientRef) } }, "fullName phone").setOptions({ withDeleted: true }).lean();
    const byId = new Map(patients.map((patient) => [String(patient._id), patient]));
    const active = queue.filter((item) => ["waiting", "called", "in_consultation", "skipped"].includes(item.status));
    const waits = queue.filter((item) => item.checkedInAt && item.consultationStartedAt).map((item) => (item.consultationStartedAt - item.checkedInAt) / 60000);
    return {
      figures: {
        appointments: appointments.length,
        toArrive: appointments.filter((item) => ["scheduled", "confirmed"].includes(item.status)).length,
        waiting: active.filter((item) => item.status !== "in_consultation").length,
        averageWait: waits.length ? Math.round(waits.reduce((sum, value) => sum + value, 0) / waits.length) : null,
        newPatients: newToday,
      },
      arrivals: appointments
        .filter((item) => ["scheduled", "confirmed"].includes(item.status))
        .slice(0, 12)
        .map((item) => ({ id: String(item._id), startTime: item.startTime, patientId: item.patientId, patientName: byId.get(String(item.patientRef))?.fullName || "", phone: byId.get(String(item.patientRef))?.phone || "", doctorName: item.doctorName })),
      queue: active.map((item) => ({ id: String(item._id), token: item.displayToken, patientName: item.patientName, patientId: item.patientId, doctorName: item.doctorName, status: item.status, priority: item.priority, checkedInAt: item.checkedInAt })),
      doctors,
      billing: { ...summary, due: summary.due, bills: bills.items },
    };
  },
};
