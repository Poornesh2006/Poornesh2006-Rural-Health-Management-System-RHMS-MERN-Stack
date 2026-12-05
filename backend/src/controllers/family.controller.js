import { Patient } from "../models/patient.model.js";
import { familyService } from "../services/family.service.js";
import { apiResponse } from "../utils/api-response.js";

/*
 * Family routes always act as the signed-in person themself (the
 * X-Patient-Id switch is ignored here), so a manager can't use a member's
 * context to add or remove links.
 */
async function loadSelf(request) {
  const patient = request.user?.patientRef ? await Patient.findOne({ _id: request.user.patientRef, deletedAt: null }).lean() : null;
  if (!patient) {
    const error = new Error("Your patient record could not be found. Please contact the clinic.");
    error.statusCode = 404;
    throw error;
  }
  return patient;
}

const handle = (message, run, status = 200) => async (request, response, next) => {
  try {
    const self = await loadSelf(request);
    response.status(status).json(apiResponse(message, await run(self, request)));
  } catch (error) {
    next(error);
  }
};

export const getMyFamily = handle("Your family", async (self, request) => ({
  ...(await familyService.listForManager(request.user, self)),
  managedBy: await familyService.listManagersOfMe(self),
}));
export const addFamilyMember = handle("Family member added", (self, request) => familyService.addNewMember(request.user, self, request.body), 201);
export const requestFamilyLink = handle("Request sent", (self, request) => familyService.requestLink(request.user, self, request.body), 201);
export const respondToFamilyLink = handle("Thanks, your answer is saved", (self, request) =>
  familyService.respond(request.user, self, request.params.linkId, request.body?.decision),
);
export const updateFamilyLink = handle("Saved", (_self, request) => familyService.update(request.user, request.params.linkId, request.body));
export const removeFamilyLink = handle("Family link removed", (self, request) => familyService.remove(request.user, self, request.params.linkId));

// Staff: patient profile → Family access
export async function listPatientFamily(request, response, next) {
  try {
    response.json(apiResponse("Family links", await familyService.listForStaff(request.params.patientId)));
  } catch (error) {
    next(error);
  }
}

export async function decidePatientFamilyLink(request, response, next) {
  try {
    const decision = request.path.endsWith("/approve") ? "approve" : "remove";
    const result = await familyService.staffDecide(request.params.patientId, request.params.linkId, request.user, decision);
    response.json(apiResponse(decision === "approve" ? "Family link approved" : "Family link removed", result));
  } catch (error) {
    next(error);
  }
}
