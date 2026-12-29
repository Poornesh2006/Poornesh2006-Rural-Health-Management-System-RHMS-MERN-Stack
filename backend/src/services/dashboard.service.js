import { patientRepository } from "../repositories/patient.repository.js";
import { auditLogRepository } from "../repositories/audit-log.repository.js";
import { visitRepository } from "../repositories/visit.repository.js";
import { Appointment } from "../models/appointment.model.js";
import { QueueEntry } from "../models/queue-entry.model.js";
import { DoctorSchedule } from "../models/doctor-schedule.model.js";
import { Prescription } from "../models/prescription.model.js";
import { MedicineBatch } from "../models/medicine-batch.model.js";
import { LabRequest } from "../models/lab-request.model.js";
import { LabResult } from "../models/lab-result.model.js";
import { Notification } from "../models/notification.model.js";
import { User } from "../models/user.model.js";
import { VaccinationRecord } from "../models/vaccination-record.model.js";
import { VaccineBatch } from "../models/vaccine-batch.model.js";
import { Patient } from "../models/patient.model.js";
import { NextVisit } from "../models/next-visit.model.js";
import { HealthReading } from "../models/health-reading.model.js";
import { Visit } from "../models/visit.model.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * "What needs attention": four figures worked out from the records.
 *  - patients with long-term conditions (diabetes, hypertension, …)
 *  - next-visit adherence over the last 30 days (completed vs missed)
 *  - home readings outside the safe range in the last 7 days
 *  - the village with the most visits this week, against last week
 */
async function clinicalSignals(now = new Date()) {
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const twoWeeksAgo = new Date(now.getTime() - 14 * DAY_MS);
  const monthAgo = new Date(now.getTime() - 30 * DAY_MS);

  const [longTerm, followUps, readings, villages] = await Promise.all([
    Patient.countDocuments({ deletedAt: null, status: { $ne: "deceased" }, "medicalFlags.chronicDiseases.0": { $exists: true } }),
    NextVisit.aggregate([{ $match: { scheduledAt: { $gte: monthAgo, $lte: now }, status: { $in: ["completed", "missed"] } } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
    HealthReading.aggregate([
      { $match: { takenAt: { $gte: weekAgo }, status: { $in: ["high", "low", "urgent"] } } },
      { $group: { _id: "$status", n: { $sum: 1 }, patients: { $addToSet: "$patientRef" } } },
    ]),
    Visit.aggregate([
      { $match: { visitDate: { $gte: twoWeeksAgo, $lte: now } } },
      { $lookup: { from: "patients", localField: "patientRef", foreignField: "_id", as: "patient", pipeline: [{ $project: { "address.village": 1 } }] } },
      { $group: { _id: { village: { $first: "$patient.address.village" }, thisWeek: { $gte: ["$visitDate", weekAgo] } }, n: { $sum: 1 } } },
    ]),
  ]);

  const byStatus = Object.fromEntries(followUps.map((item) => [item._id, item.n]));
  const due = (byStatus.completed || 0) + (byStatus.missed || 0);
  const outOfRange = readings.reduce((sum, item) => sum + item.n, 0);
  const urgent = readings.find((item) => item._id === "urgent")?.n || 0;
  const patientsFlagged = new Set(readings.flatMap((item) => item.patients.map(String))).size;

  const perVillage = new Map();
  for (const row of villages) {
    if (!row._id.village) continue;
    const entry = perVillage.get(row._id.village) || { thisWeek: 0, lastWeek: 0 };
    entry[row._id.thisWeek ? "thisWeek" : "lastWeek"] += row.n;
    perVillage.set(row._id.village, entry);
  }
  const [topVillage, topCounts] = [...perVillage.entries()].sort((a, b) => b[1].thisWeek - a[1].thisWeek)[0] || [null, null];

  return {
    longTermConditions: { patients: longTerm },
    followUpAdherence: { completed: byStatus.completed || 0, missed: byStatus.missed || 0, percent: due ? Math.round(((byStatus.completed || 0) / due) * 100) : null },
    outOfRangeReadings: { readings: outOfRange, urgent, patients: patientsFlagged },
    busiestVillage: topVillage ? { village: topVillage, thisWeek: topCounts.thisWeek, lastWeek: topCounts.lastWeek } : null,
  };
}

export const dashboardService = {
  async getSummary() {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const tomorrow = new Date(todayStart);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      totalPatients,
      todaysPatients,
      recentRegistrations,
      recentActivities,
      todaysVisits,
      todaysAppointments,
      waitingPatients,
      currentConsultations,
      completedConsultations,
      missedAppointments,
      emergencyCases,
      doctorAvailabilityCount,
      pendingPrescriptions,
      criticalLabResults,
      todaysVaccinations,
      lowMedicineBatches,
      lowVaccineBatches,
      doctors,
      recentNotifications,
      liveQueue,
      completedAppointments,
    ] = await Promise.all([
      patientRepository.countAll(),
      patientRepository.countToday(),
      patientRepository.recentRegistrations(4),
      auditLogRepository.recent(5),
      visitRepository.countToday(),
      Appointment.countDocuments({ appointmentDate: { $gte: todayStart, $lt: tomorrow }, isArchived: false }),
      QueueEntry.countDocuments({ queueDate: { $gte: todayStart, $lt: tomorrow }, status: { $in: ["waiting", "called", "skipped"] } }),
      QueueEntry.countDocuments({ queueDate: { $gte: todayStart, $lt: tomorrow }, status: "in_consultation" }),
      QueueEntry.countDocuments({ queueDate: { $gte: todayStart, $lt: tomorrow }, status: "completed" }),
      Appointment.countDocuments({ appointmentDate: { $gte: todayStart, $lt: tomorrow }, status: "missed", isArchived: false }),
      QueueEntry.countDocuments({ queueDate: { $gte: todayStart, $lt: tomorrow }, priority: "emergency", status: { $nin: ["cancelled", "completed", "no_show"] } }),
      DoctorSchedule.countDocuments({ activeStatus: true }),
      Prescription.countDocuments({ status: { $in: ["created", "pending_pharmacy", "partially_dispensed"] } }),
      LabResult.countDocuments({ criticalFlag: true, updatedAt: { $gte: todayStart, $lt: tomorrow } }),
      VaccinationRecord.countDocuments({ administeredDate: { $gte: todayStart, $lt: tomorrow } }),
      MedicineBatch.countDocuments({ status: "low_stock" }),
      VaccineBatch.countDocuments({ status: "low_stock" }),
      User.find({ role: "doctor", isActive: true }).select("fullName email primaryFacilityRef activeFacilityRef").sort({ createdAt: -1 }).limit(4).lean(),
      Notification.find().sort({ createdAt: -1 }).limit(4).lean(),
      QueueEntry.find({ queueDate: { $gte: todayStart, $lt: tomorrow }, status: { $in: ["waiting", "called", "in_consultation"] } }).sort({ priority: -1, position: 1 }).limit(6).lean(),
      Appointment.countDocuments({ appointmentDate: { $gte: todayStart, $lt: tomorrow }, status: "completed", isArchived: false }),
    ]);

    const signals = await clinicalSignals();

    return {
      clinicalSignals: signals,
      // The figures in the dashboard's top card.
      today: {
        appointments: todaysAppointments,
        seen: completedAppointments,
        waiting: waitingPatients,
        inConsultation: currentConsultations,
        pendingPrescriptions,
        lowStock: lowMedicineBatches + lowVaccineBatches,
      },
      metrics: [
        { label: "Total Patients", value: String(totalPatients), detail: "All active records", accent: "linear-gradient(135deg, #2E7D32 0%, #6bd388 100%)" },
        { label: "Today's Appointments", value: String(todaysAppointments), detail: `${todaysPatients} new registrations today`, accent: "linear-gradient(135deg, #00879a 0%, #6bd8e2 100%)" },
        { label: "Waiting Patients", value: String(waitingPatients), detail: `${currentConsultations} in consultation`, accent: "linear-gradient(135deg, #d89812 0%, #f7d27d 100%)" },
        { label: "Emergency Cases", value: String(emergencyCases), detail: `${missedAppointments} missed appointments`, accent: "linear-gradient(135deg, #c83f3f 0%, #f6a09e 100%)" },
      ],
      operations: {
        todaysVisits,
        completedConsultations,
        currentConsultations,
        doctorAvailabilityCount,
        recentRegistrations: recentRegistrations.length,
        pendingPrescriptions,
        criticalLabResults,
        todaysVaccinations,
        lowMedicineBatches,
        lowVaccineBatches,
      },
      recentActivities: recentActivities.map((activity) => ({
        time: new Date(activity.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
        title: activity.action.replaceAll("_", " "),
        note: `${activity.resourceType} ${activity.resourceId}`.trim(),
      })),
      recentRegistrations: recentRegistrations.map((patient) => ({
        token: patient.patientId.slice(-6),
        name: patient.fullName,
        reason: patient.address?.village || "Village pending",
        status: patient.status,
      })),
      doctorAvailability: doctors.map((doctor) => ({
        id: String(doctor._id),
        name: doctor.fullName,
        specialty: doctor.email,
        availability: doctor.activeFacilityRef || doctor.primaryFacilityRef ? "Assigned to active facility" : "Unassigned",
      })),
      recentNotifications: recentNotifications.map((item) => ({
        id: String(item._id),
        title: item.title,
        description: item.message,
        tone:
          item.priority === "critical"
            ? "danger"
            : item.priority === "high"
              ? "warning"
              : item.priority === "low"
                ? "neutral"
                : "info",
      })),
      liveQueue: liveQueue.map((item) => ({
        token: item.displayToken,
        name: item.patientName,
        reason: item.department,
        status: item.priority === "emergency" ? "Emergency" : item.priority === "normal" ? item.status.replaceAll("_", " ") : "Priority",
        estimatedWaitMinutes: item.estimatedWaitMinutes,
      })),
    };
  },
};
