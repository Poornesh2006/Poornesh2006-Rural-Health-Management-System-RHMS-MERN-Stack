import { DateTime } from "luxon";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { Appointment } from "../models/appointment.model.js";
import { Invoice } from "../models/invoice.model.js";
import { Patient } from "../models/patient.model.js";
import { QueueEntry } from "../models/queue-entry.model.js";
import { Visit } from "../models/visit.model.js";
import { VisitFeedback } from "../models/visit-feedback.model.js";

/* The admin's clinic overview: visits, income, no-shows, diagnoses, doctors and ratings for a period. */

const PERIODS = [7, 30, 90];
const dayOf = (field) => ({ $dateToString: { date: field, format: "%Y-%m-%d", timezone: CLINIC_TIMEZONE } });
const change = (now, before) => (before ? Math.round(((now - before) / before) * 100) : null);

export const clinicInsightsService = {
  async get(query = {}) {
    const days = PERIODS.includes(Number(query.days)) ? Number(query.days) : 30;
    const now = DateTime.now().setZone(CLINIC_TIMEZONE);
    const from = now.startOf("day").minus({ days: days - 1 });
    const before = from.minus({ days });
    const range = { $gte: from.toJSDate(), $lte: now.toJSDate() };
    const earlier = { $gte: before.toJSDate(), $lt: from.toJSDate() };
    const live = { deletedAt: null, visitStatus: { $nin: ["draft", "cancelled"] } };
    const paid = (period) => [
      { $match: { "payments.paidAt": period, deletedAt: null } },
      { $unwind: "$payments" },
      { $match: { "payments.paidAt": period } },
    ];

    const [visitDays, visitsBefore, newPatients, newBefore, incomeDays, incomeBefore, methods, outcomes, diagnoses, doctors, ratings, waits, hours, villages] = await Promise.all([
      Visit.aggregate([{ $match: { ...live, visitDate: range } }, { $group: { _id: dayOf("$visitDate"), n: { $sum: 1 } } }]),
      Visit.countDocuments({ ...live, visitDate: earlier }),
      Patient.countDocuments({ createdAt: range }),
      Patient.countDocuments({ createdAt: earlier }),
      Invoice.aggregate([...paid(range), { $group: { _id: dayOf("$payments.paidAt"), n: { $sum: "$payments.amountPaise" } } }]),
      Invoice.aggregate([...paid(earlier), { $group: { _id: null, n: { $sum: "$payments.amountPaise" } } }]),
      Invoice.aggregate([...paid(range), { $group: { _id: "$payments.method", n: { $sum: "$payments.amountPaise" } } }, { $sort: { n: -1 } }]),
      Appointment.aggregate([{ $match: { appointmentDate: range, status: { $in: ["completed", "missed", "cancelled"] } } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
      Visit.aggregate([{ $match: { ...live, visitDate: range, diagnosis: { $nin: ["", null] } } }, { $group: { _id: "$diagnosis", n: { $sum: 1 } } }, { $sort: { n: -1, _id: 1 } }, { $limit: 8 }]),
      Visit.aggregate([{ $match: { ...live, visitDate: range, doctorName: { $ne: "" } } }, { $group: { _id: { ref: "$doctorRef", name: "$doctorName" }, visits: { $sum: 1 }, patients: { $addToSet: "$patientRef" } } }, { $sort: { visits: -1 } }, { $limit: 10 }]),
      VisitFeedback.aggregate([{ $match: { visitDate: range } }, { $group: { _id: "$doctorRef", average: { $avg: "$rating" }, n: { $sum: 1 } } }]),
      QueueEntry.aggregate([{ $match: { queueDate: range, checkedInAt: { $ne: null }, consultationStartedAt: { $ne: null } } }, { $group: { _id: null, minutes: { $avg: { $divide: [{ $subtract: ["$consultationStartedAt", "$checkedInAt"] }, 60000] } } } }]),
      Visit.aggregate([{ $match: { ...live, visitDate: range } }, { $group: { _id: { $hour: { date: "$visitDate", timezone: CLINIC_TIMEZONE } }, n: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      Visit.aggregate([
        { $match: { ...live, visitDate: range } },
        { $lookup: { from: "patients", localField: "patientRef", foreignField: "_id", as: "patient", pipeline: [{ $project: { "address.village": 1 } }] } },
        { $group: { _id: { $first: "$patient.address.village" }, n: { $sum: 1 } } },
        { $match: { _id: { $nin: ["", null] } } },
        { $sort: { n: -1 } },
        { $limit: 6 },
      ]),
    ]);

    const total = (rows) => rows.reduce((sum, row) => sum + row.n, 0);
    const count = (status) => outcomes.find((row) => row._id === status)?.n || 0;
    const kept = count("completed") + count("missed");
    const answers = ratings.reduce((sum, row) => sum + row.n, 0);
    const calendar = Array.from({ length: days }, (_, index) => from.plus({ days: index }).toISODate());
    const valueOn = (rows, day) => rows.find((row) => row._id === day)?.n || 0;
    const visits = total(visitDays);
    const income = total(incomeDays);

    return {
      days,
      figures: {
        visits: { value: visits, change: change(visits, visitsBefore) },
        newPatients: { value: newPatients, change: change(newPatients, newBefore) },
        income: { value: income / 100, change: change(income, incomeBefore[0]?.n || 0) },
        noShowPercent: kept ? Math.round((count("missed") / kept) * 100) : null,
        averageWait: waits[0] ? Math.round(waits[0].minutes) : null,
        rating: answers ? Math.round((ratings.reduce((sum, row) => sum + row.average * row.n, 0) / answers) * 10) / 10 : null,
        ratingAnswers: answers,
      },
      daily: calendar.map((day) => ({ day, visits: valueOn(visitDays, day), income: valueOn(incomeDays, day) / 100 })),
      hours: hours.map((row) => ({ hour: row._id, visits: row.n })),
      methods: methods.map((row) => ({ method: row._id, amount: row.n / 100 })),
      diagnoses: diagnoses.map((row) => ({ name: row._id, count: row.n })),
      villages: villages.map((row) => ({ name: row._id, count: row.n })),
      doctors: doctors.map((row) => {
        const rating = ratings.find((item) => String(item._id) === String(row._id.ref));
        return { name: row._id.name, visits: row.visits, patients: row.patients.length, rating: rating ? Math.round(rating.average * 10) / 10 : null };
      }),
    };
  },
};
