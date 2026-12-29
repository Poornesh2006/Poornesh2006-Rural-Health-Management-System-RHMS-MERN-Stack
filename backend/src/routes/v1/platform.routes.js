import { Router } from "express";
import {
  createConsent,
  createOutreachCamp,
  createReferral,
  detectDuplicates,
  downloadReferralPdf,
  exportFhirBundle,
  generateAiSummary,
  getAiGovernance,
  getIntegrationStatus,
  listConsents,
  listDevices,
  listOutreachCamps,
  listPlatformContext,
  listReferrals,
  registerDevice,
  revokeConsent,
  revokeDevice,
  reviewAiOutput,
  switchFacility,
  updateReferralStatus,
} from "../../controllers/platform.controller.js";
import { ROLES } from "../../constants/roles.js";
import { requireAuth, requireRoles, requireStaff } from "../../middlewares/auth.js";

const clinicians = requireRoles(ROLES.ADMIN, ROLES.DOCTOR);
const outreachTeam = requireRoles(ROLES.ADMIN, ROLES.HEALTH_WORKER);
const adminOnly = requireRoles(ROLES.ADMIN);

export const platformRouter = Router();

platformRouter.use(requireAuth, requireStaff);
platformRouter.get("/context", listPlatformContext);
platformRouter.post("/switch-facility", switchFacility);
platformRouter.get("/consents", clinicians, listConsents);
platformRouter.post("/consents", clinicians, createConsent);
platformRouter.post("/consents/:consentId/revoke", clinicians, revokeConsent);
platformRouter.get("/referrals", clinicians, listReferrals);
platformRouter.post("/referrals", clinicians, createReferral);
platformRouter.post("/referrals/:referralId/status", clinicians, updateReferralStatus);
platformRouter.get("/referrals/:referralId/pdf", clinicians, downloadReferralPdf);
platformRouter.get("/fhir/export", clinicians, exportFhirBundle);
platformRouter.get("/integrations", getIntegrationStatus);
platformRouter.post("/ai/visit-summary", clinicians, generateAiSummary);
platformRouter.get("/ai/duplicates", clinicians, detectDuplicates);
platformRouter.post("/ai/reviews/:auditId", clinicians, reviewAiOutput);
platformRouter.get("/ai/governance", clinicians, getAiGovernance);
platformRouter.get("/devices", adminOnly, listDevices);
platformRouter.post("/devices", adminOnly, registerDevice);
platformRouter.post("/devices/:deviceId/revoke", adminOnly, revokeDevice);
platformRouter.get("/outreach-camps", outreachTeam, listOutreachCamps);
platformRouter.post("/outreach-camps", outreachTeam, createOutreachCamp);
