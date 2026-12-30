import { Patient } from "../models/patient.model.js";
import { Referral } from "../models/referral.model.js";
import { generateAuditId } from "../utils/id-generator.js";
import { consentService } from "./consent.service.js";
import { pdfService } from "./pdf.service.js";

export const referralService = {
  async listReferrals(tenant) {
    return Referral.find({
      $or: [{ sourceFacility: tenant.facilityId }, { destinationFacility: tenant.facilityId }],
    })
      .populate({ path: "patient", options: { withDeleted: true } })
      .populate("sourceFacility destinationFacility consent")
      .sort({ createdAt: -1 })
      .lean();
  },

  async createReferral(payload, actor, tenant) {
    const patient = await Patient.findOne({ patientId: payload.patientId });
    if (!patient) {
      const error = new Error("Patient not found");
      error.statusCode = 404;
      throw error;
    }

    const problems = [
      !payload.destinationFacility && { field: "destinationFacility", message: "Choose the hospital" },
      String(payload.reason || "").trim().length < 3 && { field: "reason", message: "Write the reason" },
      !payload.consentId && payload.patientAgreed !== true && { field: "patientAgreed", message: "The patient must agree before the record is shared" },
    ].filter(Boolean);
    if (problems.length) {
      const error = new Error(problems[0].message);
      error.statusCode = 400;
      error.errors = problems;
      throw error;
    }

    // The patient agreed at the desk: keep a consent record for this referral.
    const consentId =
      payload.consentId ||
      (
        await consentService.createConsent(
          { patientId: payload.patientId, receivingFacility: payload.destinationFacility, consentType: "referral", purpose: payload.reason, method: "verbal" },
          actor,
          tenant,
        )
      )._id;

    await consentService.assertCrossFacilityAccess({
      patientId: payload.patientId,
      sourceFacility: tenant.facilityId,
      receivingFacility: payload.destinationFacility,
      consentType: "referral",
    });

    const referral = await Referral.create({
      referralNumber: await generateAuditId("REF"),
      patient: patient._id,
      sourceFacility: tenant.facilityId,
      sourceDoctor: actor.sub,
      destinationFacility: payload.destinationFacility,
      destinationDepartment: payload.destinationDepartment || "",
      destinationDoctor: payload.destinationDoctor || null,
      reason: payload.reason,
      urgency: payload.urgency || "routine",
      clinicalSummary: payload.clinicalSummary || "",
      selectedDocuments: payload.selectedDocuments || [],
      consent: consentId,
      status: payload.status || "sent",
      sentAt: new Date(),
      createdBy: actor.sub,
      updatedBy: actor.sub,
    });

    return referral.toObject();
  },

  async updateStatus(referralId, payload, actor) {
    const referral = await Referral.findById(referralId);
    if (!referral) {
      const error = new Error("Referral not found");
      error.statusCode = 404;
      throw error;
    }

    referral.status = payload.status;
    referral.updatedBy = actor.sub;
    if (payload.status === "accepted") referral.acceptedAt = new Date();
    if (payload.status === "scheduled") referral.scheduledAt = new Date();
    if (payload.status === "completed") {
      referral.completedAt = new Date();
      referral.outcomeSummary = payload.outcomeSummary || referral.outcomeSummary;
    }
    await referral.save();
    return referral.toObject();
  },

  async generatePdf(referralId) {
    const referral = await Referral.findById(referralId).populate("destinationFacility").lean();
    if (!referral) {
      const error = new Error("Referral not found");
      error.statusCode = 404;
      throw error;
    }

    const patient = await Patient.findById(referral.patient).setOptions({ withDeleted: true }).lean();
    return pdfService.referral(referral, patient);
  },
};
