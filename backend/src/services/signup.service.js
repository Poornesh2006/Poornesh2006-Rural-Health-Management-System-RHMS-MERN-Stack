import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { ROLES } from "../constants/roles.js";
import { Facility } from "../models/facility.model.js";
import { NotificationPreference } from "../models/notification-preference.model.js";
import { Patient } from "../models/patient.model.js";
import { User } from "../models/user.model.js";
import { calculateAge } from "../utils/health-metrics.js";
import { generatePatientId } from "../utils/id-generator.js";
import { escapeRegex } from "../utils/security.js";
import { signupSchema } from "../validators/auth.validator.js";
import { auditService } from "./audit.service.js";
import { normalizePhone } from "./auth.service.js";
import { otpService } from "./otp.service.js";
import { messageWelcome } from "./record-message.service.js";

/*
 * Patients creating their own account. The phone number (or email) is proven
 * with a code first. If the clinic already has a record with the same name,
 * date of birth and phone, that record is used, but only when the code went
 * to that phone; otherwise anyone could claim someone else's record.
 */

function httpError(statusCode, message, field) {
  return Object.assign(new Error(message), { statusCode, ...(field ? { errors: [{ field, message }] } : {}) });
}

export const signupService = {
  async signUp(body) {
    const input = signupSchema.parse(body || {});
    const phone = normalizePhone(input.phone);
    if (!/^[6-9]\d{9}$/.test(phone)) throw httpError(400, "Enter a 10-digit mobile number", "phone");
    const dateOfBirth = new Date(`${input.dateOfBirth}T00:00:00.000Z`);
    const age = calculateAge(dateOfBirth);
    if (Number.isNaN(+dateOfBirth) || dateOfBirth > new Date() || age > 120) throw httpError(400, "Check your date of birth", "dateOfBirth");
    if (age < 18) throw httpError(400, "Children are added by a parent: create your own account first, then add them under Family.", "dateOfBirth");

    const { channel } = await otpService.verify({ purpose: "signup", identifier: phone, code: input.code });

    if (await User.exists({ role: ROLES.PATIENT, phone })) throw httpError(409, "This mobile number already has an account. Sign in instead.", "phone");
    if (input.email && (await User.exists({ email: input.email }))) throw httpError(409, "This email address already has an account. Sign in instead.", "email");

    const known = await Patient.findOne({
      phone: { $in: [phone, `+91${phone}`, `+91 ${phone}`] },
      dateOfBirth,
      firstName: new RegExp(`^${escapeRegex(input.firstName)}$`, "i"),
    });
    const claimed = known && channel === "sms" && !(await User.exists({ patientRef: known._id })) ? known : null;

    let patient = claimed;
    if (!patient) {
      const facility = await Facility.findOne({ activeStatus: { $ne: false } }).sort({ createdAt: 1 }).lean();
      const userId = new User()._id; // the record is created by its own user
      patient = await Patient.create({
        patientId: await generatePatientId(),
        qrCodeValue: `rhms-card:${randomUUID()}`,
        firstName: input.firstName,
        lastName: input.lastName,
        fullName: `${input.firstName} ${input.lastName}`.trim(),
        gender: input.gender,
        dateOfBirth,
        age,
        phone,
        email: input.email || "",
        address: { village: input.village },
        preferredLanguage: input.language,
        registeredBy: "self",
        createdBy: userId,
        updatedBy: userId,
        organizationRef: facility?.organization || null,
        facilityRef: facility?._id || null,
        homeFacilityRef: facility?._id || null,
      });
    } else if (input.email && !patient.email) {
      patient.email = input.email;
      await patient.save();
    }

    const user = await User.create({
      ...(claimed ? {} : { _id: patient.createdBy }),
      fullName: patient.fullName,
      email: input.email || `${patient.patientId.toLowerCase()}@patient.rhms.local`,
      phone,
      passwordHash: await bcrypt.hash(input.password, 12),
      role: ROLES.PATIENT,
      patientRef: patient._id,
      organizationRef: patient.organizationRef || null,
      primaryFacilityRef: patient.facilityRef || null,
    });
    await NotificationPreference.create({ user: user._id, patient: patient._id, preferredLanguage: input.language, languageChosenAt: new Date() });
    await auditService.record({ actor: { sub: String(user._id), role: ROLES.PATIENT }, action: claimed ? "patient_signed_up_existing_record" : "patient_signed_up", resourceType: "patient", resourceId: patient.patientId });
    await messageWelcome(patient);
    return user;
  },
};
