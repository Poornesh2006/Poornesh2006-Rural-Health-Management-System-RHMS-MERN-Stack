import { Patient } from "../models/patient.model.js";
import { tenantService } from "../services/tenant.service.js";
import { escapeRegex } from "../utils/security.js";

/** Age groups for the patient list filter: [min, max] years. */
export const AGE_GROUPS = { child: [0, 17], adult: [18, 59], senior: [60, 150] };

/** Matches an age group by the stored age, or by date of birth when age is empty. */
function ageGroupQuery(group) {
  const [min, max] = AGE_GROUPS[group];
  const now = new Date();
  const bornAfter = new Date(now.getFullYear() - max - 1, now.getMonth(), now.getDate() + 1);
  const bornBefore = new Date(now.getFullYear() - min, now.getMonth(), now.getDate());
  return {
    $or: [
      { age: { $gte: min, $lte: max } },
      { age: null, dateOfBirth: { $gte: bornAfter, $lte: bornBefore } },
    ],
  };
}

export const patientRepository = {
  async findAll({
    search = "",
    status,
    gender,
    village,
    bloodGroup,
    ageGroup,
    patientRefsIn,
    patientRefsNotIn,
    page = 1,
    limit = 10,
    sortBy = "createdAt",
    sortOrder = "desc",
    tenant,
  }) {
    const query = tenantService.scopeQuery({ deletedAt: null }, tenant);
    const and = [];

    if (status) {
      query.status = status;
    }

    if (gender) {
      query.gender = gender;
    }

    if (village) {
      query["address.village"] = new RegExp(escapeRegex(village), "i");
    }

    if (bloodGroup) {
      query.bloodGroup = bloodGroup;
    }

    if (search) {
      const pattern = new RegExp(escapeRegex(search.trim()), "i");
      and.push({
        $or: [{ fullName: pattern }, { firstName: pattern }, { lastName: pattern }, { fullNameTa: pattern }, { patientId: pattern }, { phone: pattern }, { aadhaarNumber: pattern }, { "address.village": pattern }],
      });
    }

    if (AGE_GROUPS[ageGroup]) and.push(ageGroupQuery(ageGroup));
    if (patientRefsIn) and.push({ _id: { $in: patientRefsIn } });
    if (patientRefsNotIn) and.push({ _id: { $nin: patientRefsNotIn } });
    if (and.length) query.$and = and;

    const skip = (page - 1) * limit;
    const sort = { [sortBy]: sortOrder === "asc" ? 1 : -1 };
    const [items, total] = await Promise.all([
      Patient.find(query).sort(sort).skip(skip).limit(limit).lean(),
      Patient.countDocuments(query),
    ]);

    return { items, total };
  },

  async create(payload) {
    const patient = await Patient.create(payload);
    return patient.toObject();
  },

  async findByPatientId(patientId, tenant) {
    return Patient.findOne(tenantService.scopeQuery({ patientId, deletedAt: null }, tenant)).lean();
  },

  async findDocumentByPatientId(patientId, tenant) {
    return Patient.findOne(tenantService.scopeQuery({ patientId, deletedAt: null }, tenant));
  },

  /** Hides the patient everywhere; the record itself is kept. */
  async softDelete(patientId, userId, tenant) {
    return Patient.softDeleteOne(tenantService.scopeQuery({ patientId }, tenant), userId);
  },

  async countAll() {
    return Patient.countDocuments({ deletedAt: null });
  },

  async countToday() {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return Patient.countDocuments({ createdAt: { $gte: start }, deletedAt: null });
  },

  async recentRegistrations(limit = 5) {
    return Patient.find({ deletedAt: null }).sort({ createdAt: -1 }).limit(limit).lean();
  },
};
