import { QueueEntry } from "../models/queue-entry.model.js";

/** Emergencies first, then people who shouldn't wait long, then by token. */
const PRIORITY_RANK = { emergency: 0, pregnant: 1, senior_citizen: 1, disability: 1, child: 1, normal: 2 };
const byUrgency = (a, b) => (PRIORITY_RANK[a.priority] ?? 2) - (PRIORITY_RANK[b.priority] ?? 2) || a.tokenNumber - b.tokenNumber;

export const queueRepository = {
  async create(payload, options = {}) {
    const entries = await QueueEntry.create([payload], options);
    return entries[0].toObject();
  },

  async findById(id) {
    return QueueEntry.findById(id);
  },

  async findActiveForPatient(patientId, department, queueDate) {
    const start = new Date(queueDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    return QueueEntry.findOne({
      patientId,
      department,
      queueDate: { $gte: start, $lt: end },
      status: { $in: ["waiting", "called", "in_consultation", "skipped"] },
    });
  },

  async findAll(filters = {}) {
    const { doctorId, department, status, date } = filters;
    const query = {};

    if (doctorId) query.doctorRef = doctorId;
    if (department) query.department = department;
    if (status) query.status = status;
    if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      query.queueDate = { $gte: start, $lt: end };
    }

    return (await QueueEntry.find(query).lean()).sort(byUrgency);
  },

  async findNextToken({ doctorId, department, date }) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const waiting = await QueueEntry.find({
      queueDate: { $gte: start, $lt: end },
      ...(doctorId ? { doctorRef: doctorId } : {}),
      ...(department ? { department } : {}),
      status: { $in: ["waiting", "skipped"] },
    });
    // People who were skipped once come after everyone still waiting.
    return waiting.sort((a, b) => Number(a.status === "skipped") - Number(b.status === "skipped") || byUrgency(a, b))[0] || null;
  },

  async findLastTokenForDate(queueDate, prefix) {
    const start = new Date(queueDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    return QueueEntry.findOne({
      queueDate: { $gte: start, $lt: end },
      displayToken: new RegExp(`^${prefix}`),
    }).sort({ tokenNumber: -1 });
  },
};
