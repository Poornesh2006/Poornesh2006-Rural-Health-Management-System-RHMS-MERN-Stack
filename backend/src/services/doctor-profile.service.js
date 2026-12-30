import mongoose from "mongoose";
import { z } from "zod";
import { DoctorProfile } from "../models/doctor-profile.model.js";
import { User } from "../models/user.model.js";
import { auditService } from "./audit.service.js";

const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

const profileSchema = z
  .object({
    registrationNumber: z.string().trim().max(40).optional(),
    qualification: z.string().trim().max(120).optional(),
    specialization: z.string().trim().max(80).optional(),
    languages: z.array(z.string().trim().min(1).max(30)).max(8).optional(),
    experienceYears: z.coerce.number().int().min(0).max(60).nullable().optional(),
    bio: z.string().trim().max(600).optional(),
  })
  .strict();

const toView = (doc) => ({
  registrationNumber: doc?.registrationNumber || "",
  qualification: doc?.qualification || "",
  specialization: doc?.specialization || "",
  languages: doc?.languages || [],
  experienceYears: doc?.experienceYears ?? null,
  bio: doc?.bio || "",
});

async function findDoctor(doctorId) {
  if (!mongoose.isValidObjectId(doctorId)) throw httpError(404, "Doctor not found");
  const doctor = await User.findOne({ _id: doctorId, role: "doctor" }).select("fullName").lean();
  if (!doctor) throw httpError(404, "Doctor not found");
  return doctor;
}

export const doctorProfileService = {
  async get(doctorId) {
    await findDoctor(doctorId);
    return toView(await DoctorProfile.findOne({ user: doctorId }).lean());
  },

  /** Saves the fields sent (a doctor for themself, or an admin). */
  async update(doctorId, body, actor) {
    const doctor = await findDoctor(doctorId);
    const changes = profileSchema.parse(body || {});
    const doc = await DoctorProfile.findOneAndUpdate(
      { user: doctorId },
      { $set: { ...changes, updatedBy: actor.sub } },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
    ).lean();
    await auditService.record({
      actor,
      action: "doctor_profile_updated",
      resourceType: "doctor_profile",
      resourceId: String(doc._id),
      metadata: { doctor: doctor.fullName, fields: Object.keys(changes) },
    });
    return toView(doc);
  },

  /** { doctorUserId: view } for a list of doctors (used by the doctor list). */
  async mapFor(doctorIds) {
    const rows = await DoctorProfile.find({ user: { $in: doctorIds } }).lean();
    return new Map(rows.map((row) => [String(row.user), toView(row)]));
  },
};
