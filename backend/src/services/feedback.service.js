import mongoose from "mongoose";
import { DateTime } from "luxon";
import { z } from "zod";
import { ROLES } from "../constants/roles.js";
import { Patient } from "../models/patient.model.js";
import { Visit } from "../models/visit.model.js";
import { VisitFeedback } from "../models/visit-feedback.model.js";

/* "How was your visit?" — patients answer once per visit, within 60 days. */
export const FEEDBACK_TOPICS = ["waiting_time", "staff", "explanation", "cleanliness"];
const OPEN_DAYS = 60;

const schema = z.object({
  visitRef: z.string().refine((value) => mongoose.isValidObjectId(value), "Choose a visit"),
  rating: z.coerce.number({ invalid_type_error: "Choose 1 to 5 stars" }).int().min(1, "Choose 1 to 5 stars").max(5, "Choose 1 to 5 stars"),
  topics: z.array(z.enum(FEEDBACK_TOPICS)).max(4).optional().default([]),
  comment: z.string().trim().max(1000, "Keep it under 1000 characters").optional().default(""),
});

const openVisits = (patientRef) => ({ patientRef, visitStatus: { $in: ["completed", "follow_up_due"] }, visitDate: { $gte: DateTime.now().minus({ days: OPEN_DAYS }).toJSDate() } });

export const feedbackService = {
  /** Visits still waiting for an answer, and what was answered before. */
  async forPatient(patientRef) {
    const [visits, given] = await Promise.all([
      Visit.find(openVisits(patientRef), "visitDate doctorName").sort({ visitDate: -1 }).limit(20).lean(),
      VisitFeedback.find({ patientRef }).sort({ visitDate: -1 }).limit(50).lean(),
    ]);
    const answered = new Set(given.map((row) => String(row.visitRef)));
    return {
      waiting: visits.filter((visit) => !answered.has(String(visit._id))).map((visit) => ({ visitRef: String(visit._id), visitDate: visit.visitDate, doctorName: visit.doctorName })),
      given: given.map((row) => ({ id: String(row._id), visitDate: row.visitDate, doctorName: row.doctorName, rating: row.rating, topics: row.topics, comment: row.comment })),
    };
  },

  async submit(patientRef, body, actor) {
    const input = schema.parse(body || {});
    const visit = await Visit.findOne({ _id: input.visitRef, ...openVisits(patientRef) }).lean();
    if (!visit) throw Object.assign(new Error("This visit can no longer be rated"), { statusCode: 404 });
    if (await VisitFeedback.exists({ visitRef: visit._id })) throw Object.assign(new Error("You already told us about this visit. Thank you!"), { statusCode: 409 });
    await VisitFeedback.create({ ...input, patientRef, doctorRef: visit.doctorRef, doctorName: visit.doctorName, visitDate: visit.visitDate, submittedBy: actor.sub });
    return this.forPatient(patientRef);
  },

  /** Staff view. Admins see everything; doctors see feedback about their own visits. */
  async list(query, actor) {
    const filter = actor.role === ROLES.DOCTOR ? { doctorRef: new mongoose.Types.ObjectId(actor.sub) } : {};
    const rating = Number(query.rating);
    const limit = 20;
    const page = Math.max(Number(query.page) || 1, 1);
    const shown = rating >= 1 && rating <= 5 ? { ...filter, rating } : filter;
    const [rows, total, spread, topics] = await Promise.all([
      VisitFeedback.find(shown).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      VisitFeedback.countDocuments(shown),
      VisitFeedback.aggregate([{ $match: filter }, { $group: { _id: "$rating", n: { $sum: 1 } } }]),
      VisitFeedback.aggregate([{ $match: filter }, { $unwind: "$topics" }, { $group: { _id: { topic: "$topics", good: { $gte: ["$rating", 4] } }, n: { $sum: 1 } } }]),
    ]);
    const patients = await Patient.find({ _id: { $in: rows.map((row) => row.patientRef) } }, "patientId fullName").setOptions({ withDeleted: true }).lean();
    const byId = new Map(patients.map((patient) => [String(patient._id), patient]));
    const answers = spread.reduce((sum, row) => sum + row.n, 0);
    return {
      average: answers ? Math.round((spread.reduce((sum, row) => sum + row._id * row.n, 0) / answers) * 10) / 10 : null,
      answers,
      spread: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: spread.find((row) => row._id === stars)?.n || 0 })),
      topics: FEEDBACK_TOPICS.map((topic) => ({ topic, good: topics.find((row) => row._id.topic === topic && row._id.good)?.n || 0, poor: topics.find((row) => row._id.topic === topic && !row._id.good)?.n || 0 })),
      items: rows.map((row) => ({
        id: String(row._id),
        patientId: byId.get(String(row.patientRef))?.patientId || "",
        patientName: byId.get(String(row.patientRef))?.fullName || "",
        doctorName: row.doctorName,
        visitDate: row.visitDate,
        rating: row.rating,
        topics: row.topics,
        comment: row.comment,
        createdAt: row.createdAt,
      })),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  },
};
