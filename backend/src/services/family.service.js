import { randomUUID } from "crypto";
import mongoose from "mongoose";
import { z } from "zod";
import { FAMILY_RELATIONS, MAX_FAMILY_MEMBERS } from "../constants/family.js";
import { ROLES } from "../constants/roles.js";
import { FamilyLink } from "../models/family-link.model.js";
import { Patient } from "../models/patient.model.js";
import { User } from "../models/user.model.js";
import { calculateAge } from "../utils/health-metrics.js";
import { generatePatientId } from "../utils/id-generator.js";
import { auditService } from "./audit.service.js";
import { normalizePhone } from "./auth.service.js";
import { translate } from "../utils/i18n.js";
import { notificationPreferenceService } from "./notification-preference.service.js";
import { notificationService } from "./notification.service.js";

/** The language a person picked in Settings, for texts sent to them. */
const languageOf = async (userId) => (await notificationPreferenceService.getForUser(userId).catch(() => null))?.preferredLanguage || "en";

/*
 * Family accounts.
 *
 * Privacy rules (enforced here, not in the screens):
 *  - A manager sees a member only while an ACTIVE link exists.
 *  - "Add a new person" creates a new clinic record owned by that manager.
 *  - "Link an existing patient" needs the patient ID AND phone number, and
 *    stays PENDING until the member (in their own app) or clinic staff allow it.
 *  - The member, the manager or staff can end a link at any time.
 *  - Every change is written to the audit log.
 */

function httpError(statusCode, message, field) {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (field) error.errors = [{ field, message }];
  return error;
}

const notFound = () => httpError(404, "Family member not found");
const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const nameText = (label) =>
  z
    .string({ required_error: `Enter the ${label}` })
    .trim()
    .min(1, `Enter the ${label}`)
    .max(60, `Keep the ${label} under 60 characters`)
    // "*" so an empty name only reports "Enter the …", not this too.
    .regex(/^[\p{L}\p{M} .'-]*$/u, `Use letters only in the ${label}`);
const relation = z.enum(FAMILY_RELATIONS, { errorMap: () => ({ message: "Choose how they are related to you" }) });
const nickname = z.string().trim().max(30, "Keep the short name under 30 characters").optional().default("");
const listOfText = z.array(z.string().trim().min(1).max(60)).max(15).optional().default([]);

const newMemberSchema = z.object({
  firstName: nameText("first name"),
  lastName: nameText("last name or initial"),
  gender: z.enum(["male", "female", "other"], { errorMap: () => ({ message: "Choose a gender" }) }),
  dateOfBirth: z
    .string({ required_error: "Enter the date of birth" })
    .regex(isoDate, "Enter the date of birth")
    .refine((value) => new Date(`${value}T00:00:00Z`) <= new Date(), "Date of birth can't be in the future")
    .refine((value) => calculateAge(`${value}T00:00:00Z`) <= 120, "Check the year of birth"),
  relation,
  nickname,
  // Blank = use the manager's number (children, or elders without a phone).
  phone: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine((value) => !value || normalizePhone(value).length === 10, "Enter a 10-digit mobile number, or leave it blank"),
  village: z.string().trim().max(60).optional().default(""),
  chronicDiseases: listOfText,
  allergies: listOfText,
});

const linkSchema = z.object({
  patientId: z.string({ required_error: "Enter their patient ID" }).trim().min(5, "Enter their patient ID").max(40).toUpperCase(),
  phone: z
    .string({ required_error: "Enter their mobile number" })
    .trim()
    .refine((value) => normalizePhone(value).length === 10, "Enter the 10-digit mobile number on their clinic record"),
  relation,
  nickname,
});

const updateSchema = z.object({
  relation: relation.optional(),
  nickname: z.string().trim().max(30, "Keep the short name under 30 characters").optional(),
  notifyManager: z.boolean().optional(),
});

const labelOf = (link, patient) => link.nickname || patient?.firstName || patient?.fullName || "";

/** What the manager's app shows for one member. */
function memberView(link, patient, hasOwnLogin) {
  return {
    linkId: String(link._id),
    status: link.status,
    origin: link.origin,
    relation: link.relation,
    nickname: link.nickname,
    displayName: labelOf(link, patient),
    notifyManager: link.notifyManager,
    hasOwnLogin,
    patient: patient
      ? {
          patientId: patient.patientId,
          fullName: patient.fullName,
          gender: patient.gender,
          age: patient.dateOfBirth ? calculateAge(patient.dateOfBirth) : patient.age,
          registeredBy: patient.registeredBy || "clinic",
        }
      : null,
  };
}

async function loadLink(id, filter = {}) {
  if (!mongoose.isValidObjectId(id)) throw notFound();
  const link = await FamilyLink.findOne({ _id: id, ...filter });
  if (!link) throw notFound();
  return link;
}

async function countOpen(managerUser) {
  return FamilyLink.countDocuments({ managerUser, status: { $in: ["pending", "active"] } });
}

async function audit(actor, action, link, metadata = {}) {
  await auditService.record({
    actor,
    action,
    resourceType: "family_link",
    resourceId: String(link._id),
    metadata: { managerUser: String(link.managerUser), memberPatient: String(link.memberPatient), ...metadata },
  });
}

async function createPatientRecord(data) {
  // Patient IDs come from the clock; retry on the rare same-millisecond clash.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await Patient.create({ ...data, patientId: generatePatientId(), qrCodeValue: `rhms-card:${randomUUID()}` });
    } catch (error) {
      if (error?.code !== 11000 || attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  }
  return null;
}

export const familyService = {
  /** The manager's family: themself plus every member link that isn't finished. */
  async listForManager(user, managerPatient) {
    const links = await FamilyLink.find({ managerUser: user.sub, status: { $in: ["pending", "active"] } }).sort({ createdAt: 1 }).lean();
    const patients = await Patient.find({ _id: { $in: links.map((link) => link.memberPatient) }, deletedAt: null }).lean();
    const byId = new Map(patients.map((patient) => [String(patient._id), patient]));
    const logins = await User.find({ role: ROLES.PATIENT, isActive: true, patientRef: { $in: patients.map((p) => p._id) } }, "patientRef").lean();
    const withLogin = new Set(logins.map((login) => String(login.patientRef)));

    return {
      me: { patientId: managerPatient.patientId, fullName: managerPatient.fullName, firstName: managerPatient.firstName },
      members: links
        .filter((link) => byId.has(String(link.memberPatient)))
        .map((link) => memberView(link, byId.get(String(link.memberPatient)), withLogin.has(String(link.memberPatient)))),
      maxMembers: MAX_FAMILY_MEMBERS,
    };
  },

  /** People who can see MY record, and requests waiting for my answer. */
  async listManagersOfMe(patient) {
    const links = await FamilyLink.find({ memberPatient: patient._id, status: { $in: ["pending", "active"] } }).sort({ createdAt: 1 }).lean();
    const managers = await Patient.find({ _id: { $in: links.map((link) => link.managerPatient) } }, "fullName patientId").lean();
    const byId = new Map(managers.map((manager) => [String(manager._id), manager]));
    return links.map((link) => ({
      linkId: String(link._id),
      status: link.status,
      relation: link.relation,
      managerName: byId.get(String(link.managerPatient))?.fullName || "A family member",
      since: link.approvedAt || link.createdAt,
    }));
  },

  /** "Add a new person": registers them at the clinic and links them to this manager. */
  async addNewMember(user, managerPatient, body) {
    const input = newMemberSchema.parse(body || {});
    if ((await countOpen(user.sub)) >= MAX_FAMILY_MEMBERS) {
      throw httpError(409, `You can manage up to ${MAX_FAMILY_MEMBERS} family members.`);
    }

    const phone = normalizePhone(input.phone) || normalizePhone(managerPatient.phone);
    const dateOfBirth = new Date(`${input.dateOfBirth}T00:00:00.000Z`);

    // Probably already a clinic patient: linking keeps one record per person.
    const existing = await Patient.findOne({
      deletedAt: null,
      dateOfBirth,
      firstName: new RegExp(`^${input.firstName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
      phone: { $in: [phone, `+91${phone}`, `+91 ${phone}`] },
    }).lean();
    if (existing) {
      throw httpError(409, "This person seems to be registered at the clinic already. Use “Link an existing patient” with their patient ID.");
    }

    const fullName = `${input.firstName} ${input.lastName}`.trim();
    const patient = await createPatientRecord({
      firstName: input.firstName,
      lastName: input.lastName,
      fullName,
      gender: input.gender,
      dateOfBirth,
      age: calculateAge(dateOfBirth),
      phone,
      emergencyContact: normalizePhone(managerPatient.phone),
      address: { ...(managerPatient.address || {}), village: input.village || managerPatient.address?.village || "" },
      medicalFlags: { chronicDiseases: input.chronicDiseases, allergies: input.allergies, medicalHistory: [], currentMedications: [] },
      registeredBy: "family",
      createdBy: user.sub,
      updatedBy: user.sub,
      organizationRef: managerPatient.organizationRef || null,
      facilityRef: managerPatient.facilityRef || null,
      homeFacilityRef: managerPatient.homeFacilityRef || managerPatient.facilityRef || null,
    });

    const link = await FamilyLink.create({
      managerUser: user.sub,
      managerPatient: managerPatient._id,
      memberPatient: patient._id,
      relation: input.relation,
      nickname: input.nickname,
      origin: "created",
      status: "active",
      approvedBy: user.sub,
      approvedByRole: ROLES.PATIENT,
      approvedAt: new Date(),
    });
    await audit(user, "family_member_created", link, { patientId: patient.patientId });
    return memberView(link.toObject(), patient.toObject(), false);
  },

  /** "Link an existing patient": needs their patient ID and phone; waits for approval. */
  async requestLink(user, managerPatient, body) {
    const input = linkSchema.parse(body || {});
    if ((await countOpen(user.sub)) >= MAX_FAMILY_MEMBERS) {
      throw httpError(409, `You can manage up to ${MAX_FAMILY_MEMBERS} family members.`);
    }
    const phone = normalizePhone(input.phone);
    const member = await Patient.findOne({ patientId: input.patientId, deletedAt: null }).lean();
    // Same answer whether the ID or the phone was wrong: don't reveal which records exist.
    if (!member || normalizePhone(member.phone) !== phone) {
      throw httpError(404, "No clinic patient matches that patient ID and mobile number. Check both, or ask the clinic.");
    }
    if (String(member._id) === String(managerPatient._id)) throw httpError(400, "That's your own record.", "patientId");
    const open = await FamilyLink.findOne({ managerUser: user.sub, memberPatient: member._id, status: { $in: ["pending", "active"] } }).lean();
    if (open) throw httpError(409, open.status === "active" ? "This person is already in your family." : "You have already asked to link this person.");

    const link = await FamilyLink.create({
      managerUser: user.sub,
      managerPatient: managerPatient._id,
      memberPatient: member._id,
      relation: input.relation,
      nickname: input.nickname,
      origin: "linked",
      status: "pending",
    });
    await audit(user, "family_link_requested", link, { patientId: member.patientId });

    // If they use the app, ask them there. Staff can also approve on the profile.
    const memberLogin = await User.findOne({ role: ROLES.PATIENT, patientRef: member._id, isActive: true }, "_id").lean();
    if (memberLogin) {
      const lang = await languageOf(memberLogin._id);
      await notificationService
        .create({
          recipientUser: memberLogin._id,
          recipientPatient: member._id,
          category: "system",
          title: translate(lang, "family.requestTitle"),
          message: translate(lang, "family.requestMessage", { manager: managerPatient.fullName }),
          actionUrl: "/family",
          relatedEntityType: "family_link",
          relatedEntityId: String(link._id),
        })
        .catch(() => {});
    }
    return { ...memberView(link.toObject(), member, Boolean(memberLogin)), needsApprovalFrom: memberLogin ? "member" : "clinic" };
  },

  /** The member answers a request in their own app. */
  async respond(user, memberPatient, linkId, decision) {
    if (!["allow", "decline"].includes(decision)) throw httpError(400, "Choose allow or decline");
    const link = await loadLink(linkId, { memberPatient: memberPatient._id, status: "pending" });
    link.status = decision === "allow" ? "active" : "declined";
    if (decision === "allow") Object.assign(link, { approvedBy: user.sub, approvedByRole: ROLES.PATIENT, approvedAt: new Date() });
    else Object.assign(link, { endedBy: user.sub, endedAt: new Date() });
    await link.save();
    await audit(user, decision === "allow" ? "family_link_approved" : "family_link_declined", link, { by: "member" });
    const lang = await languageOf(link.managerUser);
    const outcome = decision === "allow" ? "allowed" : "declined";
    await notificationService
      .create({
        recipientUser: link.managerUser,
        category: "system",
        title: translate(lang, `family.${outcome}Title`),
        message: translate(lang, `family.${outcome}Message`, { member: memberPatient.fullName }),
        actionUrl: "/family",
      })
      .catch(() => {});
    return { linkId: String(link._id), status: link.status };
  },

  /** Manager edits the short name, relation or "send me their reminders". */
  async update(user, linkId, body) {
    const input = updateSchema.parse(body || {});
    const link = await loadLink(linkId, { managerUser: user.sub, status: { $in: ["pending", "active"] } });
    Object.assign(link, Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined)));
    await link.save();
    await audit(user, "family_link_updated", link, input);
    return { linkId: String(link._id), relation: link.relation, nickname: link.nickname, notifyManager: link.notifyManager };
  },

  /** Ends a link. The manager can end their own links; a member can end links on them. */
  async remove(user, patient, linkId) {
    if (!mongoose.isValidObjectId(linkId)) throw notFound();
    const link = await FamilyLink.findOne({
      _id: linkId,
      status: { $in: ["pending", "active"] },
      $or: [{ managerUser: user.sub }, { memberPatient: patient._id }],
    });
    if (!link) throw notFound();
    const by = String(link.managerUser) === user.sub ? "manager" : "member";
    Object.assign(link, { status: "removed", endedBy: user.sub, endedAt: new Date() });
    await link.save();
    await audit(user, "family_link_removed", link, { by });
    return { linkId: String(link._id), status: link.status };
  },

  // -------------------------------------------------------------------------
  // Used by the /me patient-context check and by reminders
  // -------------------------------------------------------------------------

  /** The member patient if this user actively manages them, else null. */
  async findManagedPatient(managerUserId, patientId) {
    const patient = await Patient.findOne({ patientId: String(patientId), deletedAt: null }).lean();
    if (!patient) return null;
    const link = await FamilyLink.findOne({ managerUser: managerUserId, memberPatient: patient._id, status: "active" }).lean();
    return link ? { patient, link } : null;
  },

  /** The patient ID of the signed-in user's own record. */
  async findOwnPatientId(patientRef) {
    const patient = await Patient.findById(patientRef, "patientId").lean();
    return patient?.patientId || "";
  },

  /** Managers who should also get this patient's reminders. */
  async managersToNotify(patientRef) {
    const links = await FamilyLink.find({ memberPatient: patientRef, status: "active", notifyManager: true }).lean();
    if (!links.length) return [];
    const [users, member] = await Promise.all([
      User.find({ _id: { $in: links.map((link) => link.managerUser) }, role: ROLES.PATIENT, isActive: true }, "_id patientRef").lean(),
      Patient.findById(patientRef, "firstName fullName").lean(),
    ]);
    const byId = new Map(users.map((user) => [String(user._id), user]));
    return links
      .filter((link) => byId.has(String(link.managerUser)))
      .map((link) => ({ user: byId.get(String(link.managerUser)), name: labelOf(link, member) }));
  },

  // -------------------------------------------------------------------------
  // Clinic staff (patient profile → Family access)
  // -------------------------------------------------------------------------

  async listForStaff(patientId) {
    const patient = await Patient.findOne({ patientId, deletedAt: null }, "_id").lean();
    if (!patient) throw httpError(404, "Patient not found");
    const links = await FamilyLink.find({
      status: { $in: ["pending", "active"] },
      $or: [{ memberPatient: patient._id }, { managerPatient: patient._id }],
    })
      .sort({ createdAt: -1 })
      .lean();
    const people = await Patient.find(
      { _id: { $in: links.flatMap((link) => [link.memberPatient, link.managerPatient]) } },
      "patientId fullName registeredBy",
    ).lean();
    const byId = new Map(people.map((person) => [String(person._id), person]));
    const brief = (id) => {
      const person = byId.get(String(id));
      return person ? { patientId: person.patientId, fullName: person.fullName, registeredBy: person.registeredBy || "clinic" } : null;
    };
    return links.map((link) => ({
      linkId: String(link._id),
      status: link.status,
      origin: link.origin,
      relation: link.relation,
      // "manages" = this patient looks after someone; "managedBy" = someone looks after this patient.
      direction: String(link.managerPatient) === String(patient._id) ? "manages" : "managedBy",
      manager: brief(link.managerPatient),
      member: brief(link.memberPatient),
      createdAt: link.createdAt,
      approvedAt: link.approvedAt,
    }));
  },

  async staffDecide(patientId, linkId, actor, decision) {
    if (!["approve", "remove"].includes(decision)) throw httpError(400, "Unknown action");
    const patient = await Patient.findOne({ patientId, deletedAt: null }, "_id").lean();
    if (!patient) throw httpError(404, "Patient not found");
    const link = await loadLink(linkId, {
      status: decision === "approve" ? "pending" : { $in: ["pending", "active"] },
      $or: [{ memberPatient: patient._id }, { managerPatient: patient._id }],
    });
    if (decision === "approve") {
      Object.assign(link, { status: "active", approvedBy: actor.sub, approvedByRole: actor.role, approvedAt: new Date() });
    } else {
      Object.assign(link, { status: "removed", endedBy: actor.sub, endedAt: new Date() });
    }
    await link.save();
    await audit(actor, decision === "approve" ? "family_link_approved" : "family_link_removed", link, { by: "staff" });
    if (decision === "approve") {
      const lang = await languageOf(link.managerUser);
      await notificationService
        .create({
          recipientUser: link.managerUser,
          category: "system",
          title: translate(lang, "family.allowedTitle"),
          message: translate(lang, "family.clinicApprovedMessage"),
          actionUrl: "/family",
        })
        .catch(() => {});
    }
    return { linkId: String(link._id), status: link.status };
  },
};
