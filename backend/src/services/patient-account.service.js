import crypto from "crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Patient } from "../models/patient.model.js";
import { User } from "../models/user.model.js";
import { ROLES } from "../constants/roles.js";
import { copyName } from "../utils/person-name.js";
import { auditService } from "./audit.service.js";
import { normalizePhone } from "./auth.service.js";
import { messageWelcome } from "./record-message.service.js";

/*
 * Patient app accounts.
 * Staff (admin / doctor / receptionist) create the login from the patient's
 * record. The patient receives a one-time temporary password and must change
 * it at first sign-in. Patients sign in with phone number or Patient ID.
 */

// No 0/O/1/I/L so it can be read out or written down without confusion.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** e.g. "K7QM-4TZP" — meets the password policy (uppercase + digit, 9 chars). */
function generateTemporaryPassword() {
  const pick = () => ALPHABET[crypto.randomInt(ALPHABET.length)];
  let value;
  do {
    value = `${Array.from({ length: 4 }, pick).join("")}-${Array.from({ length: 4 }, pick).join("")}`;
  } while (!/[0-9]/.test(value) || !/[A-Z]/.test(value));
  return value;
}

const createAccountSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").optional().or(z.literal("")),
});

function notFound(message) {
  const error = new Error(message);
  error.statusCode = 404;
  return error;
}

async function loadPatient(patientId) {
  const patient = await Patient.findOne({ patientId, deletedAt: null }).lean();
  if (!patient) throw notFound("Patient not found");
  return patient;
}

function toStatus(user, patient) {
  if (!user) {
    return { exists: false, loginPhone: normalizePhone(patient.phone), patientId: patient.patientId };
  }
  return {
    exists: true,
    isActive: user.isActive,
    mustChangePassword: Boolean(user.mustChangePassword),
    lastLoginAt: user.lastLoginAt || null,
    loginPhone: user.phone,
    patientId: patient.patientId,
    email: user.email?.endsWith("@patient.rhms.local") ? "" : user.email,
    createdAt: user.createdAt,
  };
}

export const patientAccountService = {
  async getStatus(patientId) {
    const patient = await loadPatient(patientId);
    const user = await User.findOne({ role: ROLES.PATIENT, patientRef: patient._id }).lean();
    return toStatus(user, patient);
  },

  async createAccount(patientId, payload, actor) {
    const { email } = createAccountSchema.parse(payload || {});
    const patient = await loadPatient(patientId);

    const existing = await User.findOne({ role: ROLES.PATIENT, patientRef: patient._id }).lean();
    if (existing) {
      const error = new Error("This patient already has an app login. Use “Reset password” instead.");
      error.statusCode = 409;
      throw error;
    }

    const phone = normalizePhone(patient.phone);
    if (!phone) {
      const error = new Error("Add a valid 10-digit mobile number to the patient's record first.");
      error.statusCode = 400;
      throw error;
    }

    const temporaryPassword = generateTemporaryPassword();
    const loginEmail = (email || patient.email || "").toLowerCase() || `${patient.patientId.toLowerCase()}@patient.rhms.local`;

    const user = await User.create({
      ...copyName({}, patient),
      email: loginEmail,
      phone,
      passwordHash: await bcrypt.hash(temporaryPassword, 12),
      role: ROLES.PATIENT,
      patientRef: patient._id,
      organizationRef: patient.organizationRef || null,
      primaryFacilityRef: patient.facilityRef || null,
      mustChangePassword: true,
      isActive: true,
    });

    await auditService.record({
      actor,
      action: "patient_account_created",
      resourceType: "patient",
      resourceId: patient.patientId,
    });

    await messageWelcome(patient);

    // The temporary password is returned ONCE so staff can hand it over; it is never stored in plain text.
    return { ...toStatus(user.toObject(), patient), temporaryPassword };
  },

  async resetPassword(patientId, actor) {
    const patient = await loadPatient(patientId);
    const user = await User.findOne({ role: ROLES.PATIENT, patientRef: patient._id });
    if (!user) throw notFound("This patient has no app login yet");

    const temporaryPassword = generateTemporaryPassword();
    user.passwordHash = await bcrypt.hash(temporaryPassword, 12);
    user.mustChangePassword = true;
    // Sign the patient out everywhere.
    user.refreshTokens = [];
    user.activeSessions = (user.activeSessions || []).map((session) => ({ ...session, revokedAt: session.revokedAt || new Date() }));
    await user.save();

    await auditService.record({ actor, action: "patient_account_password_reset", resourceType: "patient", resourceId: patient.patientId });
    return { ...toStatus(user.toObject(), patient), temporaryPassword };
  },

  async setActive(patientId, isActive, actor) {
    const patient = await loadPatient(patientId);
    const user = await User.findOne({ role: ROLES.PATIENT, patientRef: patient._id });
    if (!user) throw notFound("This patient has no app login yet");

    user.isActive = isActive;
    if (!isActive) {
      user.refreshTokens = [];
    }
    await user.save();

    await auditService.record({
      actor,
      action: isActive ? "patient_account_enabled" : "patient_account_disabled",
      resourceType: "patient",
      resourceId: patient.patientId,
    });
    return toStatus(user.toObject(), patient);
  },
};
