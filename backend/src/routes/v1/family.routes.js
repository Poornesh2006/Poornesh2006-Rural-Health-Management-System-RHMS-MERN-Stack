import { Router } from "express";
import { ROLES } from "../../constants/roles.js";
import {
  addFamilyMember,
  getMyFamily,
  removeFamilyLink,
  requestFamilyLink,
  respondToFamilyLink,
  updateFamilyLink,
} from "../../controllers/family.controller.js";
import { blockUntilPasswordChanged, requireAuth, requireRoles } from "../../middlewares/auth.js";
import { createRateLimiter } from "../../middlewares/rate-limit.js";

/* Family accounts for patient-app users. Staff actions live on /patients/:id/family. */
export const familyRouter = Router();

// Linking needs an ID + phone pair: limit guessing.
const rateLimitLinking = createRateLimiter({
  name: "family-link",
  limit: 10,
  windowMs: 60 * 60 * 1000,
  message: "Too many attempts. Please try again later or ask the clinic to link your family member.",
});
const rateLimitAdding = createRateLimiter({
  name: "family-add",
  limit: 10,
  windowMs: 24 * 60 * 60 * 1000,
  message: "You've added many family members today. Please try again tomorrow or ask the clinic.",
});

familyRouter.use(requireAuth, requireRoles(ROLES.PATIENT), blockUntilPasswordChanged);
familyRouter.get("/", getMyFamily);
familyRouter.post("/members", rateLimitAdding, addFamilyMember);
familyRouter.post("/links", rateLimitLinking, requestFamilyLink);
familyRouter.post("/links/:linkId/respond", respondToFamilyLink);
familyRouter.patch("/links/:linkId", updateFamilyLink);
familyRouter.delete("/links/:linkId", removeFamilyLink);
