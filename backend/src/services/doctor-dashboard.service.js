import mongoose from "mongoose";
import { DateTime } from "luxon";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { ROLES } from "../constants/roles.js";
import { DOSE_MISSED_AFTER_MINUTES } from "../constants/reminders.js";
import { Appointment } from "../models/appointment.model.js";
import { MedicationDose } from "../models/medication-dose.model.js";
import { MedicationPlan } from "../models/medication-plan.model.js";
import { NextVisit } from "../models/next-visit.model.js";
import { Patient } from "../models/patient.model.js";
import { User } from "../models/user.model.js";
import { computeAdherence } from "./care-plan.service.js";

/*
 * The doctor's day on one screen:
 *   - today's appointments
 *   - follow-up visits in the next 7 days
 *   - missed visits / appointments (last 30 days) not yet rebooked
 *   - patients who missed medicine doses (last 3 days)
 *
 * Scope: "mine" (default; for an admin, the chosen doctor) or "all" (whole clinic).
 * Appointment dates are stored as UTC midnight of the clinic-local date.
 */

const FOLLOW_UP_DAYS = 7;
const MISSED_LOOKBACK_DAYS = 30;
const MISSED_DOSE_LOOKBACK_DAYS = 3;
const ACTIVE_APPOINTMENT = ["scheduled", "confirmed", "checked_in", "waiting", "called", "in_consultation"];

const utcDay = (isoDate) => new Date(`${isoDate}T00:00:00.000Z`);

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/** Works out whose dashboard this is. Doctors default to themselves; admins pick a doctor. */
async function resolveScope(user, query) {
  const scope = query.scope === "all" ? "all" : "mine";
  if (scope === "all") return { scope, doctor: null };

  let doctorId = user.role === ROLES.DOCTOR ? user.sub : null;
  if (query.doctorId) {
    if (!mongoose.isValidObjectId(query.doctorId)) throw httpError(400, "Unknown doctor");
    doctorId = query.doctorId;
  }
  if (!doctorId) return { scope: "all", doctor: null }; // an admin who picked no doctor sees the clinic

  const doctor = await User.findOne({ _id: doctorId, role: ROLES.DOCTOR }, "fullName").lean();
  if (!doctor) throw httpError(404, "Doctor not found");
  return { scope, doctor: { id: String(doctor._id), name: doctor.fullName } };
}

async function patientsById(refs) {
  const ids = [...new Set(refs.filter(Boolean).map(String))];
  const patients = await Patient.find({ _id: { $in: ids } }, "patientId fullName phone age gender address.village", { withDeleted: true }).lean();
  return new Map(patients.map((patient) => [String(patient._id), patient]));
}

const patientView = (patient, fallback = {}) => ({
  id: patient?.patientId || fallback.patientId || "",
  name: patient?.fullName || fallback.name || "Unknown patient",
  phone: patient?.phone || "",
  age: patient?.age ?? null,
  gender: patient?.gender || "",
  village: patient?.address?.village || "",
});

export const doctorDashboardService = {
  async get(user, query = {}) {
    const { scope, doctor } = await resolveScope(user, query);
    const byDoctor = doctor ? { doctorRef: new mongoose.Types.ObjectId(doctor.id) } : {};

    const now = DateTime.now().setZone(CLINIC_TIMEZONE);
    const today = now.toISODate();
    const todayStart = utcDay(today);
    const tomorrowStart = utcDay(now.plus({ days: 1 }).toISODate());
    const missedSince = now.minus({ days: MISSED_LOOKBACK_DAYS });

    const [todays, followUps, missedVisits, missedAppointments, missedDoses, doctors] = await Promise.all([
      Appointment.find({ ...byDoctor, appointmentDate: { $gte: todayStart, $lt: tomorrowStart }, isArchived: false })
        .sort({ startTime: 1 })
        .limit(100)
        .lean(),
      NextVisit.find({
        ...byDoctor,
        status: "scheduled",
        scheduledAt: { $gte: now.startOf("day").toJSDate(), $lt: now.plus({ days: FOLLOW_UP_DAYS }).endOf("day").toJSDate() },
      })
        .sort({ scheduledAt: 1 })
        .limit(100)
        .lean(),
      NextVisit.find({ ...byDoctor, status: "missed", scheduledAt: { $gte: missedSince.toJSDate() } }).sort({ scheduledAt: -1 }).limit(100).lean(),
      Appointment.find({
        ...byDoctor,
        status: "missed",
        isArchived: false,
        rescheduledTo: null,
        appointmentDate: { $gte: utcDay(missedSince.toISODate()), $lt: tomorrowStart },
      })
        .sort({ appointmentDate: -1 })
        .limit(100)
        .lean(),
      this.missedDoses(byDoctor, now),
      user.role === ROLES.ADMIN || user.role === ROLES.DOCTOR
        ? User.find({ role: ROLES.DOCTOR, isActive: true }, "fullName").sort({ fullName: 1 }).lean()
        : [],
    ]);

    // A missed patient who already has a new visit or appointment booked is handled.
    const missedPatientRefs = [...missedVisits, ...missedAppointments].map((item) => item.patientRef);
    const [rebookedVisits, rebookedAppointments] = await Promise.all([
      NextVisit.distinct("patientRef", { patientRef: { $in: missedPatientRefs }, status: "scheduled" }),
      Appointment.distinct("patientRef", {
        patientRef: { $in: missedPatientRefs },
        status: { $in: ACTIVE_APPOINTMENT },
        appointmentDate: { $gte: todayStart },
        isArchived: false,
      }),
    ]);
    const rebooked = new Set([...rebookedVisits, ...rebookedAppointments].map(String));

    const patients = await patientsById([
      ...todays.map((item) => item.patientRef),
      ...followUps.map((item) => item.patientRef),
      ...missedPatientRefs,
      ...missedDoses.map((item) => item.patientRef),
    ]);
    const patientOf = (item, name) => patientView(patients.get(String(item.patientRef)), { patientId: item.patientId, name });

    const missed = [
      ...missedVisits.map((visit) => ({
        key: `visit-${visit._id}`,
        kind: "follow_up",
        at: visit.scheduledAt,
        reason: visit.reason,
        doctorName: visit.doctorName,
        patientRef: String(visit.patientRef),
        patient: patientOf(visit),
      })),
      ...missedAppointments.map((appointment) => ({
        key: `appointment-${appointment._id}`,
        kind: "appointment",
        at: DateTime.fromISO(`${appointment.appointmentDate.toISOString().slice(0, 10)}T${appointment.startTime}`, { zone: CLINIC_TIMEZONE }).toJSDate(),
        reason: appointment.reason,
        doctorName: appointment.doctorName,
        patientRef: String(appointment.patientRef),
        patient: patientOf(appointment),
      })),
    ]
      .filter((item) => !rebooked.has(item.patientRef))
      .sort((a, b) => b.at - a.at)
      // one row per patient: the most recent miss
      .filter((item, index, list) => list.findIndex((other) => other.patientRef === item.patientRef) === index)
      .map(({ patientRef, ...item }) => item);

    const appointments = todays.map((appointment) => ({
      id: String(appointment._id),
      number: appointment.appointmentNumber,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      status: appointment.status,
      priority: appointment.priority,
      reason: appointment.reason,
      department: appointment.department,
      doctorName: appointment.doctorName,
      patient: patientOf(appointment),
    }));

    const doseRows = await Promise.all(
      missedDoses.map(async (row) => ({
        patient: patientOf(row),
        missedCount: row.missedCount,
        lastMissedAt: row.lastMissedAt,
        medicines: row.medicines,
        adherence: await computeAdherence(row.patientRef, 7),
      })),
    );

    return {
      generatedAt: new Date(),
      timezone: CLINIC_TIMEZONE,
      today,
      scope,
      doctor,
      doctors: doctors.map((item) => ({ id: String(item._id), name: item.fullName })),
      stats: {
        todayTotal: appointments.length,
        todayRemaining: appointments.filter((item) => ACTIVE_APPOINTMENT.includes(item.status)).length,
        todayDone: appointments.filter((item) => item.status === "completed").length,
        followUps: followUps.length,
        missed: missed.length,
        missedDosePatients: doseRows.length,
      },
      appointments,
      followUps: followUps.map((visit) => ({
        id: String(visit._id),
        scheduledAt: visit.scheduledAt,
        reason: visit.reason,
        doctorName: visit.doctorName,
        patient: patientOf(visit),
      })),
      missed,
      missedDoses: doseRows,
    };
  },

  /** Patients with doses marked missed in the last few days, worst first. */
  async missedDoses(byDoctor, now) {
    const since = now.minus({ days: MISSED_DOSE_LOOKBACK_DAYS }).startOf("day").toJSDate();
    let planFilter = {};
    if (byDoctor.doctorRef) {
      const planIds = await MedicationPlan.distinct("_id", { doctorRef: byDoctor.doctorRef });
      planFilter = { medicationRef: { $in: planIds } };
    }
    const rows = await MedicationDose.aggregate([
      {
        $match: {
          ...planFilter,
          scheduledFor: { $gte: since, $lte: now.toJSDate() },
          // "missed", or still not taken well after its time (same rule as the reminder engine)
          $or: [
            { status: "missed" },
            { status: "pending", scheduledFor: { $lt: now.minus({ minutes: DOSE_MISSED_AFTER_MINUTES }).toJSDate() } },
          ],
        },
      },
      { $group: { _id: "$patientRef", missedCount: { $sum: 1 }, lastMissedAt: { $max: "$scheduledFor" }, medicationRefs: { $addToSet: "$medicationRef" } } },
      { $sort: { missedCount: -1, lastMissedAt: -1 } },
      { $limit: 50 },
    ]);
    const plans = await MedicationPlan.find({ _id: { $in: rows.flatMap((row) => row.medicationRefs) } }, "name strength patientId").lean();
    const planById = new Map(plans.map((plan) => [String(plan._id), plan]));
    return rows.map((row) => {
      const rowPlans = row.medicationRefs.map((ref) => planById.get(String(ref))).filter(Boolean);
      return {
        patientRef: row._id,
        patientId: rowPlans[0]?.patientId || "",
        missedCount: row.missedCount,
        lastMissedAt: row.lastMissedAt,
        medicines: rowPlans.map((plan) => [plan.name, plan.strength].filter(Boolean).join(" ")),
      };
    });
  },
};
